import { api } from './client';

// Same limits as server/src/constants/cart.ts
export const MAX_QTY_PER_ITEM = 10;
export const MAX_ORDER_LINES = 30;

export type OrderChannel = 'whatsapp' | 'phone' | 'other';

export interface ManualOrderInput {
  channel: OrderChannel;
  name: string;
  phone: string;
  email?: string;
  address: {
    line1: string;
    line2?: string;
    area?: string;
    cityId?: string; // a city from the list...
    cityName?: string; // ...or a typed city with its province
    province?: string;
  };
  items: { variantId: string; qty: number }[];
  confirmedWithCustomer: boolean; // true = the order starts as Confirmed
  discount?: { amount: number; reason: string };
  note?: string;
}

export interface ManualOrderResponse {
  success: true;
  order: { _id: string; orderNumber: string; status: string };
  statusLabel: string;
  delivery: { charge: number; zone: string; estimate: string; freeDelivery: boolean };
}

export const manualOrdersApi = {
  create: (body: ManualOrderInput) => api.post<ManualOrderResponse>('/admin/orders/manual', body),
};
