// Phase 20C: what PostEx's parcel statuses mean for our orders.
// PostEx's own words (transactionStatus) are kept on the order; this is how we read them.
export const TRACKING_EVENTS = [
  'not_picked', // booked, PostEx has not collected it yet
  'in_transit', // picked up, at the warehouse, out for delivery
  'attempted', // the rider tried and failed: PostEx waits for shipper advice (retry or return)
  'under_review', // PostEx is checking a delivery
  'delivered',
  'returning', // on the way back to the store
  'returned', // back at the store
  'cancelled', // "Un-Assigned By Me": cancelled by the store
  'expired', // booked but never picked up
  'unknown', // a status we have not seen before: the admin checks it
] as const;
export type TrackingEvent = (typeof TRACKING_EVENTS)[number];

// Keys are the status in lower case with only letters (so "PostEx WareHouse" = "postexwarehouse")
const STATUS_EVENTS: Record<string, TrackingEvent> = {
  unbooked: 'not_picked',
  booked: 'not_picked',
  pickedbypostex: 'in_transit',
  enroutetopostexwarehouse: 'in_transit',
  postexwarehouse: 'in_transit',
  outfordelivery: 'in_transit',
  attempted: 'attempted',
  deliveryunderreview: 'under_review',
  delivered: 'delivered',
  outforreturn: 'returning',
  returned: 'returned',
  unassignedbyme: 'cancelled',
  expired: 'expired',
};

export function trackingEventOf(postexStatus: string | undefined): TrackingEvent {
  const key = (postexStatus ?? '').toLowerCase().replace(/[^a-z]/g, '');
  return STATUS_EVENTS[key] ?? 'unknown';
}

// Events that mean PostEx has the parcel (so a booked order in Packing is now Shipped)
export const PICKED_UP_EVENTS: readonly TrackingEvent[] = ['in_transit', 'attempted', 'under_review', 'delivered', 'returning', 'returned'];

// Dashboard alerts. PLACEHOLDER numbers: change them to what suits the business.
export const PICKUP_ALERT_DAYS = 3; // booked, still not picked up
export const STUCK_ALERT_DAYS = 7; // shipped, no new status from PostEx

export const TRACKING_HISTORY_MAX = 20; // PostEx status messages kept per order
export const TRACKING_SYNC_MAX = 200; // parcels checked per run
export const TRACKING_SYNC_CRON = '20 */2 * * *'; // every 2 hours, at :20 (PKT)
// Phase 20D: PostEx payments (COD paid out to the store)
export const PAYMENT_ALERT_DAYS = 14; // PLACEHOLDER: delivered this long ago and PostEx has not paid yet
export const PAYMENT_LOOKBACK_DAYS = 90; // payment checks stop after this many days (the order stays an alert)
export const PAYMENT_SYNC_MAX = 200; // parcels checked per run
export const PAYMENT_SYNC_CRON = '40 6 * * *'; // every day at 06:40 (PKT)
