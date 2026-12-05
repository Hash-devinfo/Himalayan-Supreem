import { api, ApiError, withQuery } from './client';
import type { OrderDetail, OrderStatus, PostexBooking, PostexSettlement, PostexTracking } from './orders';

// PostEx courier integration (server: /api/admin/integrations/postex)
const BASE = '/admin/integrations/postex';

export type PostexMode = 'live' | 'uat'; // uat = PostEx test server, nothing real is booked

export interface PostexStatus {
  configured: boolean; // POSTEX_TOKEN is in the server .env
  mode: PostexMode;
  pickupAddressCode: string | null;
  returnAddressCode: string | null; // null = PostEx's default return address
  citiesServed: number;
  citiesChecked: number;
  lastCall: { action: string; status: 'success' | 'failed'; at: string; error?: string } | null;
  readyToBook: boolean;
}

export interface PostexAddress {
  addressCode: string;
  addressType: string;
  cityName: string;
  address: string;
  contactPersonName?: string;
}

export interface PostexCheckResult {
  success: true;
  ok: true;
  mode: PostexMode;
  cities: { total: number; delivery: number; pickup: number };
  addresses: PostexAddress[];
}

export interface PostexSettingsUpdate {
  pickupAddressCode?: string;
  returnAddressCode?: string | null;
}

export interface CitySyncResult {
  success: true;
  postexDeliveryCities: number;
  ourCities: number;
  served: number;
  notServed: string[]; // our cities PostEx does not deliver to, or spells differently
  notInOurList: string[]; // PostEx cities not matched to any of ours
}

export interface UnmatchedCity {
  id: string;
  name: string;
  province: string;
  suggestions: { postexCityName: string; score: number }[]; // closest PostEx spellings, best first
}

export interface CityMatchResult {
  success: true;
  city: { id: string; name: string; postex?: { name?: string; delivers: boolean; manual: boolean; checkedAt?: string } };
}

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

export interface AttentionItem {
  orderNumber: string;
  status: string; // the order status, as a label
  customerName: string;
  trackingNumber?: string;
  postexStatus?: string;
  reason: AttentionReason;
  message: string; // what to do, in plain words
  detail?: string;
}

export interface TrackingSyncSummary {
  checked: number;
  shipped: number;
  delivered: number;
  deliveryFailed: number;
  bookingsCancelled: number;
  failed: number;
}

export interface PaymentSyncSummary {
  checked: number;
  settled: number;
  failed: number;
}

export const INTEGRATION_ACTIONS = [
  'check_connection',
  'get_cities',
  'get_addresses',
  'book_shipment',
  'find_booking',
  'cancel_shipment',
  'sync_status',
  'sync_payments',
  'airway_bill',
  'load_sheet',
  'shipper_advice',
] as const;
export type IntegrationAction = (typeof INTEGRATION_ACTIONS)[number];

// One call to PostEx (kept 180 days). Short summaries only: never tokens or full customer data.
export interface IntegrationLogItem {
  _id: string;
  action: IntegrationAction;
  orderNumber?: string;
  status: 'success' | 'failed';
  httpStatus?: number;
  requestSummary?: string;
  responseSummary?: string;
  error?: string;
  attempt: number;
  durationMs: number;
  createdAt: string;
}

export interface IntegrationLogQuery {
  action?: IntegrationAction;
  status?: 'success' | 'failed';
  order?: string;
  page?: number;
  limit?: number;
}

const orderPath = (idOrNumber: string) => `${BASE}/orders/${encodeURIComponent(idOrNumber)}`;

export interface BookingResult {
  success: true;
  orderNumber: string;
  booking: PostexBooking | null;
  foundEarlierBooking?: boolean; // an earlier unanswered attempt had created the parcel after all
}

export interface TrackResult {
  success: true;
  orderNumber: string;
  postexStatus?: string;
  applied: 'shipped' | 'delivered' | 'delivery_failed' | 'booking_cancelled' | null; // what changed on the order
  error?: string;
  status: OrderStatus;
  statusLabel: string;
  tracking: PostexTracking | null;
}

export interface PaymentCheckResult {
  success: true;
  orderNumber: string;
  settled: boolean;
  remitted: boolean; // true = this check marked the COD as paid by PostEx
  error?: string;
  payment: OrderDetail['payment'];
  settlement: PostexSettlement | null;
}

export const postexApi = {
  status: () => api.get<{ success: true; postex: PostexStatus }>(BASE),
  // Reads only: creates nothing at PostEx, safe with a live token
  check: () => api.post<PostexCheckResult>(`${BASE}/check`),
  updateSettings: (body: PostexSettingsUpdate) =>
    api.patch<{ success: true; postex: { pickupAddressCode: string | null; returnAddressCode: string | null } }>(`${BASE}/settings`, body),

  // Matches every city in your list to PostEx's delivery cities by name (hand matches are kept)
  syncCities: () => api.post<CitySyncResult>(`${BASE}/sync-cities`),
  citySuggestions: () =>
    api.get<{ success: true; unmatched: number; withSuggestions: number; cities: UnmatchedCity[] }>(`${BASE}/city-suggestions`),
  // postexCityName null = undo a hand match (the next sync decides again)
  matchCity: (cityId: string, postexCityName: string | null) =>
    api.patch<CityMatchResult>(`${BASE}/cities/${encodeURIComponent(cityId)}`, { postexCityName }),

  // PostEx parcels that need the admin (failed attempts, not picked up, unpaid COD, errors)
  attention: () => api.get<{ success: true; count: number; items: AttentionItem[] }>(`${BASE}/attention`),
  // The same checks the server runs by itself (tracking every 2 hours, payments each morning)
  syncTracking: () => api.post<{ success: true; summary: TrackingSyncSummary }>(`${BASE}/sync-tracking`),
  syncPayments: () => api.post<{ success: true; summary: PaymentSyncSummary }>(`${BASE}/sync-payments`),
  logs: (query: IntegrationLogQuery = {}) =>
    api.get<{ success: true; items: IntegrationLogItem[]; page: number; limit: number; total: number; totalPages: number }>(
      withQuery(`${BASE}/logs`, query),
    ),

  // ── One order ──
  book: (idOrNumber: string) => api.post<BookingResult>(`${orderPath(idOrNumber)}/book`),
  cancelBooking: (idOrNumber: string, reason: string) => api.post<BookingResult>(`${orderPath(idOrNumber)}/cancel-booking`, { reason }),
  // The parcel label PDF (opens in a new tab; the admin cookie goes with it)
  airwayBillUrl: (idOrNumber: string) => `/api${orderPath(idOrNumber)}/airway-bill`,
  track: (idOrNumber: string) => api.post<TrackResult>(`${orderPath(idOrNumber)}/track`),
  // After a failed delivery attempt: ask PostEx to try again, or to send the parcel back
  shipperAdvice: (idOrNumber: string, body: { decision: 'retry' | 'return'; remarks: string }) =>
    api.post<{ success: true; orderNumber: string; advice: PostexTracking['advice'] }>(`${orderPath(idOrNumber)}/shipper-advice`, body),
  paymentStatus: (idOrNumber: string) => api.post<PaymentCheckResult>(`${orderPath(idOrNumber)}/payment-status`),
};

// The load sheet for the PostEx rider, as a PDF file. No order list = every booked parcel still in Packing.
// (A PDF, not JSON, so it is fetched here rather than through api.post.)
export async function fetchLoadSheet(orders?: string[]): Promise<Blob> {
  const res = await fetch(`/api${BASE}/load-sheet`, {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(orders?.length ? { orders } : {}),
  });
  if (!res.ok) {
    const isJson = res.headers.get('content-type')?.includes('application/json');
    const err = isJson ? ((await res.json()) as { message?: string; details?: { field: string; message: string }[] }) : null;
    throw new ApiError(err?.message ?? 'Could not make the load sheet. Please try again.', res.status, err?.details ?? []);
  }
  return res.blob();
}
