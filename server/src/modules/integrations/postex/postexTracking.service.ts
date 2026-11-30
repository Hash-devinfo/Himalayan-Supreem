import mongoose, { isValidObjectId } from 'mongoose';
import {
  PAYMENT_ALERT_DAYS,
  PICKED_UP_EVENTS,
  PICKUP_ALERT_DAYS,
  STUCK_ALERT_DAYS,
  TRACKING_HISTORY_MAX,
  TRACKING_SYNC_MAX,
  trackingEventOf,
  type TrackingEvent,
} from '../../../constants/postexTracking.js';
import Admin from '../../../models/Admin.js';
import Order, { type OrderDocument } from '../../../models/Order.js';
import { isPostexConfigured, postexRequest } from '../../../providers/couriers/postex/postexClient.js';
import AppError from '../../../utils/AppError.js';
import { recordAudit, type ActorContext } from '../../audit/audit.service.js';
import { deliverOrder, failDelivery, shipOrder } from '../../orders/fulfillment.service.js';
import { statusLabel } from '../../orders/orderStatus.js';
import type { ShipperAdviceInput } from './postex.validation.js';
import { applyPostexCharges, type PostexChargeFields } from './postexCharges.js';

// Phase 20C: read PostEx's parcel status and move orders forward by themselves:
//   booked + picked up   -> Shipped   (the customer gets the "shipped" message)
//   shipped + delivered  -> Delivered (COD collected; review link goes out)
//   shipped + returning  -> Delivery failed (the admin restocks or writes off when the parcel arrives)
// Everything else (attempted, under review, unknown status) becomes an alert for the admin.
export const TRACKING_PATHS = {
  trackOrder: '/services/integration/api/order/v1/track-order',
  saveShipperAdvice: '/service/integration/api/order/v2/save-shipper-advice', // "service" (no s) as in the PostEx guide
} as const;

const DAY_MS = 24 * 60 * 60 * 1000;
const PAUSE_BETWEEN_CALLS_MS = 300; // be gentle with PostEx during a sync

type TrackingDist = PostexChargeFields & {
  transactionStatus?: string;
  transactionStatusHistory?: { transactionStatusMessage?: string; transactionStatusMessageCode?: string }[];
};

// Automatic changes are recorded under the store's admin account, marked "automatic" in the audit
// log and the order history (the audit log needs an admin; there is one admin at launch).
export async function automaticActor(): Promise<ActorContext> {
  const admin = await Admin.findOne({ isActive: true }).sort({ createdAt: 1 }).select('_id').lean();
  if (!admin) throw new AppError('No active admin account for automatic changes', 500);
  return { adminId: String(admin._id), ip: 'automatic: PostEx tracking' };
}

async function findOrderOrThrow(idOrNumber: string): Promise<OrderDocument> {
  const filter = isValidObjectId(idOrNumber) ? { _id: idOrNumber } : { orderNumber: idOrNumber.trim().toUpperCase() };
  const order = await Order.findOne(filter);
  if (!order) throw new AppError('Order not found', 404);
  return order;
}

// The PostEx number to track: the booked one (Packing) or the shipped one
function postexTrackingNumber(order: OrderDocument): string | undefined {
  if (order.status === 'packing') return order.fulfillment.booking?.status === 'booked' ? order.fulfillment.booking.trackingNumber : undefined;
  return order.fulfillment.courier === 'postex' ? order.fulfillment.trackingNumber : undefined;
}

// ── One parcel ────────────────────────────────────────

type Applied = 'shipped' | 'delivered' | 'delivery_failed' | 'booking_cancelled' | null;

async function applyEvent(order: OrderDocument, event: TrackingEvent, postexStatus: string, actor: ActorContext): Promise<Applied> {
  const note = `Automatic (PostEx): ${postexStatus}`;

  // Cancelled in the PostEx portal before pickup: free the order so it can be booked again or unpacked
  if (order.status === 'packing' && event === 'cancelled') {
    await Order.updateOne(
      { _id: order._id, 'fulfillment.booking.status': 'booked' },
      { $set: { 'fulfillment.booking.status': 'cancelled', 'fulfillment.booking.cancelledAt': new Date(), 'fulfillment.booking.error': 'Cancelled in the PostEx portal' } }
    );
    return 'booking_cancelled';
  }

  let status = order.status;
  let applied: Applied = null;
  if (status === 'packing' && PICKED_UP_EVENTS.includes(event)) {
    await shipOrder(order.orderNumber, { courier: 'postex', note }, actor);
    status = 'shipped';
    applied = 'shipped';
  }
  if (status === 'shipped' && event === 'delivered') {
    await deliverOrder(order.orderNumber, { note }, actor);
    return 'delivered';
  }
  if (status === 'shipped' && (event === 'returning' || event === 'returned')) {
    await failDelivery(order.orderNumber, { reason: 'other', note: `${postexStatus} (PostEx)` }, actor);
    return 'delivery_failed';
  }
  return applied;
}

async function trackOrder(order: OrderDocument, actor: ActorContext): Promise<{ orderNumber: string; postexStatus?: string; event?: TrackingEvent; applied: Applied; error?: string }> {
  const trackingNumber = postexTrackingNumber(order);
  if (!trackingNumber) throw new AppError('This order has no PostEx parcel to track', 409);
  const previous = order.fulfillment.courierTracking;
  const now = new Date();

  let dist: TrackingDist | undefined;
  try {
    const result = await postexRequest<TrackingDist>({
      method: 'GET',
      path: `${TRACKING_PATHS.trackOrder}/${encodeURIComponent(trackingNumber)}`,
      action: 'sync_status',
      order: { id: order._id, orderNumber: order.orderNumber },
      summary: trackingNumber,
      logSuccess: false,
    });
    dist = result.dist;
  } catch (error) {
    const message = (error as Error).message;
    await Order.updateOne({ _id: order._id }, { $set: { 'fulfillment.courierTracking.checkedAt': now, 'fulfillment.courierTracking.error': message.slice(0, 500) } });
    return { orderNumber: order.orderNumber, applied: null, error: message };
  }

  const postexStatus = dist?.transactionStatus?.trim() || 'Unknown';
  const event = trackingEventOf(postexStatus);
  const history = (dist?.transactionStatusHistory ?? [])
    .map((h) => h.transactionStatusMessage?.trim())
    .filter((m): m is string => Boolean(m))
    .slice(-TRACKING_HISTORY_MAX);
  const changed = previous?.status !== postexStatus;

  await Order.updateOne(
    { _id: order._id },
    {
      $set: {
        'fulfillment.courierTracking.status': postexStatus,
        'fulfillment.courierTracking.event': event,
        'fulfillment.courierTracking.history': history,
        'fulfillment.courierTracking.checkedAt': now,
        ...(changed || !previous?.changedAt ? { 'fulfillment.courierTracking.changedAt': now } : {}),
      },
      $unset: { 'fulfillment.courierTracking.error': '' },
    }
  );
  // PostEx's fee and tax for this parcel (20D): used by the profit report
  await applyPostexCharges(order._id, dist);

  try {
    const applied = await applyEvent(order, event, postexStatus, actor);
    return { orderNumber: order.orderNumber, postexStatus, event, applied };
  } catch (error) {
    // e.g. the order was changed by hand at the same moment: shown as an alert, tried again next run
    const message = `Could not apply "${postexStatus}": ${(error as Error).message}`;
    await Order.updateOne({ _id: order._id }, { $set: { 'fulfillment.courierTracking.error': message.slice(0, 500) } });
    return { orderNumber: order.orderNumber, postexStatus, event, applied: null, error: message };
  }
}

// "Check now" on one order (admin button)
export async function trackOne(idOrNumber: string, actor: ActorContext) {
  if (!isPostexConfigured()) throw new AppError('PostEx is not set up. Add POSTEX_TOKEN to the server .env file.', 503);
  const order = await findOrderOrThrow(idOrNumber);
  const result = await trackOrder(order, actor);
  const updated = await Order.findById(order._id).select('orderNumber status fulfillment.courierTracking').lean();
  return { ...result, status: updated!.status, statusLabel: statusLabel(updated!.status), tracking: updated!.fulfillment.courierTracking ?? null };
}

// ── All open PostEx parcels (the 2-hourly job, or "sync now") ──

export interface TrackingSyncSummary {
  checked: number;
  shipped: number;
  delivered: number;
  deliveryFailed: number;
  bookingsCancelled: number;
  failed: number;
}

export async function syncAllTracking(): Promise<TrackingSyncSummary> {
  const summary: TrackingSyncSummary = { checked: 0, shipped: 0, delivered: 0, deliveryFailed: 0, bookingsCancelled: 0, failed: 0 };
  if (!isPostexConfigured()) return summary;

  const filter: Record<string, unknown> = {
    $or: [
      { status: 'packing', 'fulfillment.booking.status': 'booked' },
      { status: 'shipped', 'fulfillment.courier': 'postex', 'fulfillment.trackingNumber': mongoose.trusted({ $exists: true }) },
      // Failed delivery: keep following the parcel until PostEx says it is back
      {
        status: 'delivery_failed',
        'fulfillment.courier': 'postex',
        'fulfillment.trackingNumber': mongoose.trusted({ $exists: true }),
        'fulfillment.courierTracking.event': mongoose.trusted({ $ne: 'returned' }),
      },
    ],
  };
  // Least recently checked first, so a big backlog is worked through over several runs
  const orders = await Order.find(filter).sort({ 'fulfillment.courierTracking.checkedAt': 1, createdAt: 1 }).limit(TRACKING_SYNC_MAX);
  if (orders.length === 0) return summary;

  const actor = await automaticActor();
  for (const [index, order] of orders.entries()) {
    if (index > 0) await new Promise((resolve) => setTimeout(resolve, PAUSE_BETWEEN_CALLS_MS));
    const result = await trackOrder(order, actor);
    summary.checked += 1;
    if (result.error) summary.failed += 1;
    if (result.applied === 'shipped') summary.shipped += 1;
    if (result.applied === 'delivered') summary.delivered += 1;
    if (result.applied === 'delivery_failed') summary.deliveryFailed += 1;
    if (result.applied === 'booking_cancelled') summary.bookingsCancelled += 1;
  }
  return summary;
}

// ── Shipper advice: after a failed attempt, tell PostEx to retry or return ──

export async function saveShipperAdvice(idOrNumber: string, input: ShipperAdviceInput, actor: ActorContext) {
  const order = await findOrderOrThrow(idOrNumber);
  if (!['shipped', 'delivery_failed'].includes(order.status) || order.fulfillment.courier !== 'postex' || !order.fulfillment.trackingNumber) {
    throw new AppError(`Shipper advice is for PostEx parcels that are out for delivery (this order is "${statusLabel(order.status)}")`, 409);
  }
  const trackingNumber = order.fulfillment.trackingNumber;

  await postexRequest({
    method: 'PUT',
    path: TRACKING_PATHS.saveShipperAdvice,
    body: { trackingNumber, statusId: input.decision === 'return' ? 1 : 2, remarks: input.remarks },
    action: 'shipper_advice',
    order: { id: order._id, orderNumber: order.orderNumber },
    summary: `${trackingNumber}: ${input.decision}`,
    acceptHttpOk: true,
  });

  const advice = { decision: input.decision, remarks: input.remarks, at: new Date() };
  await Order.updateOne({ _id: order._id }, { $set: { 'fulfillment.courierTracking.advice': advice } });
  await recordAudit({
    admin: actor.adminId,
    action: 'postex.shipper_advice',
    entityType: 'Order',
    entityId: order.id,
    after: { trackingNumber, ...advice },
    ip: actor.ip,
  });
  return { orderNumber: order.orderNumber, advice };
}

// ── Dashboard: PostEx parcels that need the admin ─────

export type AttentionReason =
  | 'attempted'
  | 'under_review'
  | 'check_status'
  | 'returned'
  | 'not_picked_up'
  | 'no_movement'
  | 'tracking_error'
  | 'payment_overdue'
  | 'payment_error';

const ATTENTION_TEXT: Record<AttentionReason, string> = {
  attempted: 'Delivery attempt failed: call the customer, then tell PostEx to retry or return',
  under_review: 'PostEx is reviewing this delivery',
  check_status: 'Unexpected PostEx status: check it in the PostEx portal',
  returned: 'Back with you: check the parcel, then restock or write off',
  not_picked_up: `Booked more than ${PICKUP_ALERT_DAYS} days ago and not picked up`,
  no_movement: `No new PostEx status for ${STUCK_ALERT_DAYS} days`,
  tracking_error: 'The last PostEx check failed',
  payment_overdue: `Delivered more than ${PAYMENT_ALERT_DAYS} days ago and PostEx has not paid the COD yet`,
  payment_error: 'The last PostEx payment check failed',
};

export async function attentionList() {
  const filter: Record<string, unknown> = {
    $or: [
      { status: 'packing', 'fulfillment.booking.status': 'booked' },
      { status: mongoose.trusted({ $in: ['shipped', 'delivery_failed'] }), 'fulfillment.courier': 'postex' },
      // Delivered, COD not yet paid by PostEx (20D)
      { status: mongoose.trusted({ $in: ['delivered', 'refund_pending', 'refunded'] }), 'fulfillment.courier': 'postex', 'payment.remittanceStatus': 'pending' },
    ],
  };
  const orders = await Order.find(filter)
    .select(
      'orderNumber status customerSnapshot.name payment.remittanceStatus fulfillment.booking fulfillment.trackingNumber fulfillment.dispatchedAt fulfillment.deliveredAt fulfillment.courierTracking fulfillment.courierSettlement'
    )
    .sort({ createdAt: 1 })
    .limit(500)
    .lean();

  const now = Date.now();
  const items: { orderNumber: string; status: string; customerName: string; trackingNumber?: string; postexStatus?: string; reason: AttentionReason; message: string; detail?: string }[] = [];
  for (const o of orders) {
    const t = o.fulfillment.courierTracking;
    const add = (reason: AttentionReason, detail?: string) =>
      items.push({
        orderNumber: o.orderNumber,
        status: statusLabel(o.status),
        customerName: o.customerSnapshot.name,
        trackingNumber: o.fulfillment.trackingNumber ?? o.fulfillment.booking?.trackingNumber,
        postexStatus: t?.status,
        reason,
        message: ATTENTION_TEXT[reason],
        detail,
      });

    if (t?.error) add('tracking_error', t.error);
    if (t?.event === 'attempted' && (!t.advice || (t.changedAt && t.advice.at < t.changedAt))) add('attempted', t.history.at(-1));
    else if (t?.event === 'under_review') add('under_review');
    else if (t?.event && ['unknown', 'expired', 'cancelled'].includes(t.event) && o.status !== 'packing') add('check_status', t.status);
    if (o.status === 'delivery_failed' && t?.event === 'returned') add('returned');
    if (o.status === 'packing' && o.fulfillment.booking?.bookedAt && now - new Date(o.fulfillment.booking.bookedAt).getTime() > PICKUP_ALERT_DAYS * DAY_MS) {
      add('not_picked_up');
    }
    const lastMove = t?.changedAt ?? o.fulfillment.dispatchedAt;
    if (o.status === 'shipped' && lastMove && now - new Date(lastMove).getTime() > STUCK_ALERT_DAYS * DAY_MS) add('no_movement');

    // COD still with PostEx (20D)
    if (o.payment.remittanceStatus === 'pending' && o.fulfillment.deliveredAt) {
      if (o.fulfillment.courierSettlement?.error) add('payment_error', o.fulfillment.courierSettlement.error);
      if (now - new Date(o.fulfillment.deliveredAt).getTime() > PAYMENT_ALERT_DAYS * DAY_MS) add('payment_overdue');
    }
  }
  return { count: items.length, items };
}