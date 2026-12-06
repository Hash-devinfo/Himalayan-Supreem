import { api } from './client';
import type { Province } from '../lib/pakistan';

// Same rules as server/src/modules/checkout/checkout.validation.ts
export interface CheckoutAddress {
  line1: string;
  line2?: string;
  area?: string;
  cityId?: string; // a city from the list…
  cityName?: string; // …or a typed city with its province
  province?: Province;
}

export interface CheckoutInput {
  name: string;
  phone: string;
  email?: string;
  address: CheckoutAddress;
  paymentMethod: 'cod';
  source?: { referrer?: string; utmSource?: string; utmMedium?: string; utmCampaign?: string };
}

// The server sends more; the confirmation page only relies on the order number
export interface OrderConfirmation {
  orderNumber: string;
  [key: string]: unknown;
}

export const checkoutApi = {
  placeOrder: (body: CheckoutInput) => api.post<{ success: true; order: OrderConfirmation }>('/checkout', body),
};
