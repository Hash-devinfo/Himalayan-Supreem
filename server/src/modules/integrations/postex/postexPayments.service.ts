import mongoose, { isValidObjectId } from 'mongoose';
import { PAYMENT_LOOKBACK_DAYS, PAYMENT_SYNC_MAX } from '../../../constants/postexTracking.js';
import Order, { type OrderDocument } from '../../../models/Order.js';
import { isPostexConfigured, postexMode, postexRequest, yes } from '../../../providers/couriers/postex/postexClient.js';
import AppError from '../../../utils/AppError.js';
import { recordAudit, type ActorContext } from '../../audit/audit.service.js';
import { automaticActor } from './postexTracking.service.js';

// Phase 20D: has PostEx paid the COD for a delivered parcel?
// When PostEx says "settled", the order is marked "paid by the courier" (the same as the
// manual "mark remitted" button), so the COD reports show what PostEx still owes.
const PAYMENT_PATHS = {
  live: '/services/integration/api/order/v1/payment-status',
  uat: '/services/integration/api/order/v1/paymentstatus', // spelled without the dash in the PostEx guide for UAT
} as const;

const DAY_MS = 24 * 60 * 60 * 1000;
const PAUSE_BETWEEN_CALLS_MS = 300;
const COD_COLLECTED = ['delivered', 'refund_pending', 'refunded'];

type PaymentDist = {
  orderRefNumber?: string;
  trackingNumber?: string;
  settle?: boolean | string;
  settlementDate?: string;
  upfrontPaymentDate?: string;
  cprNumber_1?: string;
  reservePaymentDate?: string;
  cprNumber_2?: string;
};

// PostEx dates look like "2026-11-27T01:28:21.000+0500"
export function postexDate(value: string | undefined | null): Date | undefined {
  if (!value) return undefined;
  const date = new Date(String(value).trim().replace(/([+-]\d{2})(\d{2})$/, '$1:$2'));
  return Number.isNaN(date.getTime()) ? undefined : date;
}

async function findOrderOrThrow(idOrNumber: string): Promise<OrderDocument> {
  const filter = isValidObjectId(idOrNumber) ? { _id: idOrNumber } : { orderNumber: idOrNumber.trim().toUpperCase() };
  const order = await Order.findOne(filter);
  if (!order) throw new AppError('Order not found', 404);
  return order;
}

async function checkPayment(order: OrderDocument, actor: ActorContext): Promise<{ orderNumber: string; settled: boolean; remitted: boolean; error?: string }> {
  const trackingNumber = order.fulfillment.trackingNumber;
  if (order.fulfillment.courier !== 'postex' || !trackingNumber) throw new AppError('This order was not sent with PostEx', 409);
  const now = new Date();
  const path = postexMode() === 'uat' ? PAYMENT_PATHS.uat : PAYMENT_PATHS.live;

  let dist: PaymentDist | undefined;
  try {
    const result = await postexRequest<PaymentDist>({
      method: 'GET',
      path: `${path}/${encodeURIComponent(trackingNumber)}`,
      action: 'sync_payments',
      order: { id: order._id, orderNumber: order.orderNumber },
      summary: trackingNumber,
      logSuccess: false,
    });
    dist = result.dist;
  } catch (error) {
    const message = (error as Error).message;
    await Order.updateOne(
      { _id: order._id },
      { $set: { 'fulfillment.courierSettlement.checkedAt': now, 'fulfillment.courierSettlement.error': message.slice(0, 500) } }
    );
    return { orderNumber: order.orderNumber, settled: false, remitted: false, error: message };
  }

  const settled = yes(dist?.settle);
  const settlementDate = postexDate(dist?.settlementDate);
  const receipts = [dist?.cprNumber_1, dist?.cprNumber_2].map((r) => r?.trim()).filter((r): r is string => Boolean(r));
  await Order.updateOne(
    { _id: order._id },
    {
      $set: {
        'fulfillment.courierSettlement': {
          settled,
          settlementDate,
          upfrontDate: postexDate(dist?.upfrontPaymentDate),
          reserveDate: postexDate(dist?.reservePaymentDate),
          receipts,
          checkedAt: now,
        },
      },
    }
  );

  // Paid: mark the COD as received from the courier (only once, only if still waiting)
  let remitted = false;
  if (settled && order.payment.method === 'cod') {
    const reference = `PostEx ${receipts.at(-1) ?? 'settlement'}`.slice(0, 100);
    const remittedAt = settlementDate ?? now;
    const update = await Order.updateOne(
      { _id: order._id, 'payment.remittanceStatus': 'pending' },
      { $set: { 'payment.remittanceStatus': 'remitted', 'payment.remittedAt': remittedAt, 'payment.remittanceRef': reference } }
    );
    remitted = update.modifiedCount === 1;
    if (remitted) {
      await recordAudit({
        admin: actor.adminId,
        action: 'order.remit',
        entityType: 'Order',
        entityId: order.id,
        after: { source: 'PostEx payment status', reference, remittedAt, amount: order.payment.amountCollected },
        ip: actor.ip,
      });
    }
  }
  return { orderNumber: order.orderNumber, settled, remitted };
}

// "Check payment now" on one order (admin button)
export async function paymentOne(idOrNumber: string, actor: ActorContext) {
  if (!isPostexConfigured()) throw new AppError('PostEx is not set up. Add POSTEX_TOKEN to the server .env file.', 503);
  const order = await findOrderOrThrow(idOrNumber);
  if (!COD_COLLECTED.includes(order.status)) throw new AppError('PostEx pays only for delivered parcels', 409);
  const result = await checkPayment(order, actor);
  const updated = await Order.findById(order._id).select('payment fulfillment.courierSettlement').lean();
  return { ...result, payment: updated!.payment, settlement: updated!.fulfillment.courierSettlement ?? null };
}

export interface PaymentSyncSummary {
  checked: number;
  settled: number;
  failed: number;
}

// Every delivered PostEx COD parcel still waiting for its money (the daily job, or "sync now")
export async function syncAllPayments(): Promise<PaymentSyncSummary> {
  const summary: PaymentSyncSummary = { checked: 0, settled: 0, failed: 0 };
  if (!isPostexConfigured()) return summary;

  const filter: Record<string, unknown> = {
    status: mongoose.trusted({ $in: COD_COLLECTED }),
    'fulfillment.courier': 'postex',
    'fulfillment.trackingNumber': mongoose.trusted({ $exists: true }),
    'payment.remittanceStatus': 'pending',
    'fulfillment.deliveredAt': mongoose.trusted({ $gte: new Date(Date.now() - PAYMENT_LOOKBACK_DAYS * DAY_MS) }),
  };
  const orders = await Order.find(filter).sort({ 'fulfillment.courierSettlement.checkedAt': 1, 'fulfillment.deliveredAt': 1 }).limit(PAYMENT_SYNC_MAX);
  if (orders.length === 0) return summary;

  const actor = await automaticActor();
  for (const [index, order] of orders.entries()) {
    if (index > 0) await new Promise((resolve) => setTimeout(resolve, PAUSE_BETWEEN_CALLS_MS));
    const result = await checkPayment(order, actor);
    summary.checked += 1;
    if (result.error) summary.failed += 1;
    if (result.remitted) summary.settled += 1;
  }
  return summary;
}
