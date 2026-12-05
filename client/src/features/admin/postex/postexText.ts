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
