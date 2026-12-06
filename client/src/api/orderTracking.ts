import { api } from './client';
import type { Courier, OrderStatus } from './orders';

// What a customer sees of their order (server: modules/orders/orderPublic.service.ts)
export interface CustomerOrder {
  orderNumber: string;
  status: OrderStatus;
  statusText: string; // plain words from the server, e.g. "Being packed"
  placedOn: string; // YYYY-MM-DD
  customer: { name: string; phone: string }; // phone masked: 0300 ***4567
  city: string;
  items: { name: string; variantLabel: string; qty: number; lineTotal: number }[];
  pricing: { subtotal: number; discountTotal: number; deliveryCharge: number; total: number };
  paymentMethod: 'cod';
  delivery: {
    estimateText: string;
    courier: Courier | null;
    trackingNumber: string | null;
    dispatchedOn: string | null;
    deliveredOn: string | null;
  };
  cancellation: { requested: boolean; declined: boolean; canRequest: boolean };
  support: { whatsapp: string; whatsappLink: string } | null;
}

export interface OrderCheck {
  orderNumber: string;
  phone: string;
}

export const orderTrackingApi = {
  lookup: (body: OrderCheck) => api.post<{ success: true; order: CustomerOrder }>('/orders/lookup', body),
  requestCancellation: (body: OrderCheck & { reason?: string }) =>
    api.post<{ success: true; message: string; order: CustomerOrder }>('/orders/cancel-request', body),
};
