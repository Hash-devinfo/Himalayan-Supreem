import type { OrderDetail } from '../../../api/orders';
import type { IntegrationAction } from '../../../api/postex';

// Plain names for each kind of call to PostEx
export const ACTION_LABELS: Record<IntegrationAction, string> = {
  check_connection: 'Connection check',
  get_cities: 'City list',
  get_addresses: 'Address list',
  book_shipment: 'Book parcel',
  find_booking: 'Look for earlier booking',
  cancel_shipment: 'Cancel booking',
  sync_status: 'Tracking check',
  sync_payments: 'Payment check',
  airway_bill: 'Airway bill',
  load_sheet: 'Load sheet',
  shipper_advice: 'Retry / return advice',
};

// The PostEx card shows on orders being packed, and on orders booked or sent with PostEx
export function showPostexCard(order: OrderDetail): boolean {
  return order.status === 'packing' || Boolean(order.fulfillment?.booking) || order.fulfillment?.courier === 'postex';
}
