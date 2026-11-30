import mongoose from 'mongoose';
import { COURIER_NAMES } from '../../constants/couriers.js';
import type { Courier } from '../../constants/enums.js';
import Order from '../../models/Order.js';
import { buildCsv } from '../../utils/csv.js';
import { addDays, formatPktDate, startOfTodayPkt } from '../../utils/dates.js';
import { statusLabel } from './orderStatus.js';
import type { CodPendingQuery } from './fulfillment.validation.js';

// B3: delivered COD orders the courier has collected but NOT paid to the store yet.
// The admin ticks the ones on the courier's payment sheet and marks them paid together
// (POST /api/admin/orders/remit). PostEx parcels are marked paid automatically (Phase 20D).

const COD_COLLECTED = ['delivered', 'refund_pending', 'refunded'];
const MAX_ITEMS = 500;
const DAY_MS = 86_400_000;

const courierName = (key?: string | null) => (key ? (COURIER_NAMES[key as Courier] ?? key) : 'Not recorded');

export async function codPending(query: CodPendingQuery) {
  const filter: Record<string, unknown> = { status: mongoose.trusted({ $in: COD_COLLECTED }), 'payment.remittanceStatus': 'pending' };
  if (query.courier === 'none') filter['fulfillment.courier'] = mongoose.trusted({ $exists: false });
  else if (query.courier) filter['fulfillment.courier'] = query.courier;

  const delivered: Record<string, Date> = {};
  if (query.deliveredFrom) delivered.$gte = query.deliveredFrom;
  if (query.deliveredTo) delivered.$lt = addDays(query.deliveredTo, 1);
  if (query.olderThanDays !== undefined) {
    const before = addDays(startOfTodayPkt(), -query.olderThanDays + 1);
    delivered.$lt = delivered.$lt && delivered.$lt < before ? delivered.$lt : before;
  }
  if (Object.keys(delivered).length) filter['fulfillment.deliveredAt'] = mongoose.trusted(delivered);

  if (query.search) {
    const text = query.search.toUpperCase();
    filter.$or = mongoose.trusted([{ orderNumber: text }, { 'fulfillment.trackingNumber': text.replace(/\s+/g, '') }]);
  }

  const [orders, totals] = await Promise.all([
    Order.find(filter)
      .sort({ 'fulfillment.deliveredAt': 1 }) // oldest first: chase these first
      .limit(MAX_ITEMS + 1)
      .select('orderNumber status customerSnapshot.name customerSnapshot.address.city pricing.total payment.amountCollected fulfillment.courier fulfillment.trackingNumber fulfillment.deliveredAt')
      .lean(),
    Order.aggregate<{ _id: string | null; orders: number; amount: number; oldest: Date }>([
      { $match: filter },
      {
        $group: {
          _id: '$fulfillment.courier',
          orders: { $sum: 1 },
          amount: { $sum: { $ifNull: ['$payment.amountCollected', 0] } },
          oldest: { $min: '$fulfillment.deliveredAt' },
        },
      },
      { $sort: { amount: -1 } },
    ]),
  ]);

  const now = Date.now();
  const items = orders.slice(0, MAX_ITEMS).map((o) => ({
    id: String(o._id),
    orderNumber: o.orderNumber,
    status: o.status,
    statusLabel: statusLabel(o.status),
    customerName: o.customerSnapshot.name,
    city: o.customerSnapshot.address.city,
    courier: o.fulfillment.courier ?? null,
    courierName: courierName(o.fulfillment.courier),
    trackingNumber: o.fulfillment.trackingNumber ?? null,
    deliveredOn: o.fulfillment.deliveredAt ? formatPktDate(o.fulfillment.deliveredAt) : null,
    daysWaiting: o.fulfillment.deliveredAt ? Math.floor((now - new Date(o.fulfillment.deliveredAt).getTime()) / DAY_MS) : null,
    amountCollected: o.payment.amountCollected ?? 0,
    orderTotal: o.pricing.total,
  }));

  return {
    total: {
      orders: totals.reduce((sum, t) => sum + t.orders, 0),
      amount: totals.reduce((sum, t) => sum + t.amount, 0),
    },
    byCourier: totals.map((t) => ({
      courier: t._id ?? null,
      courierName: courierName(t._id),
      orders: t.orders,
      amount: t.amount,
      oldestDeliveredOn: t.oldest ? formatPktDate(t.oldest) : null,
    })),
    items,
    truncated: orders.length > MAX_ITEMS, // more orders than shown: narrow the filter
    note: 'PostEx orders are marked paid automatically each morning (06:40) when PostEx settles them.',
  };
}

export async function codPendingCsv(query: CodPendingQuery) {
  const report = await codPending(query);
  const today = formatPktDate(startOfTodayPkt());
  const csv = buildCsv(
    [
      ['Report', 'COD not yet paid by the courier'],
      ['As of', today],
      ['Orders', report.total.orders],
      ['Amount (Rs)', report.total.amount],
      ...(report.truncated ? ([['Note', `Only the oldest ${MAX_ITEMS} orders are listed. Narrow the filter for the rest.`]] as [string, unknown][]) : []),
    ],
    [
      {
        title: 'By courier',
        header: ['Courier', 'Orders', 'Amount (Rs)', 'Oldest delivery'],
        rows: report.byCourier.map((c) => [c.courierName, c.orders, c.amount, c.oldestDeliveredOn]),
      },
      {
        title: 'Orders (oldest first)',
        header: ['Order', 'Courier', 'Tracking number', 'Delivered on', 'Days waiting', 'Customer', 'City', 'COD collected (Rs)'],
        rows: report.items.map((i) => [i.orderNumber, i.courierName, i.trackingNumber, i.deliveredOn, i.daysWaiting, i.customerName, i.city, i.amountCollected]),
      },
    ]
  );
  return { filename: `cod-not-paid-${today}.csv`, csv };
}
