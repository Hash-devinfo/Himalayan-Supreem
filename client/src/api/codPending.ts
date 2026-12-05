import { api, withQuery } from './client';
import type { Courier } from './orders';

// Delivered cash-on-delivery orders whose money the courier has not paid to the store yet
// (server: GET /api/admin/orders/cod-pending, POST /api/admin/orders/remit)

export type CourierFilter = Courier | 'none'; // none = no courier recorded on the order

export interface CodPendingQuery {
  courier?: CourierFilter;
  deliveredFrom?: string; // YYYY-MM-DD
  deliveredTo?: string;
  olderThanDays?: number; // only orders waiting at least this many days
  search?: string; // order or tracking number
}

export interface CodPendingItem {
  id: string;
  orderNumber: string;
  status: string;
  statusLabel: string;
  customerName: string;
  city: string;
  courier: Courier | null;
  courierName: string;
  trackingNumber: string | null;
  deliveredOn: string | null; // YYYY-MM-DD
  daysWaiting: number | null;
  amountCollected: number;
  orderTotal: number;
}

export interface CodPendingResponse {
  success: true;
  total: { orders: number; amount: number };
  byCourier: { courier: Courier | null; courierName: string; orders: number; amount: number; oldestDeliveredOn: string | null }[];
  items: CodPendingItem[]; // oldest delivery first, at most 500
  truncated: boolean; // more orders than listed: narrow the filter
  note: string;
}

export interface BulkRemitInput {
  orders: string[]; // order numbers
  reference: string; // from the courier's payment statement
  remittedOn?: string; // YYYY-MM-DD, default today
  courier?: Courier; // check: every order must be from this courier
  amountReceived?: number; // what the courier actually paid (often less: their charges)
}

export const codPendingApi = {
  list: (query: CodPendingQuery = {}) => api.get<CodPendingResponse>(withQuery('/admin/orders/cod-pending', query)),
  csvUrl: (query: CodPendingQuery = {}) => `/api${withQuery('/admin/orders/cod-pending', { ...query, format: 'csv' })}`,
  remit: (body: BulkRemitInput) => api.post<{ success: true; count: number; total: number }>('/admin/orders/remit', body),
};
