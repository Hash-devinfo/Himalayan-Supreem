import { api } from './client';

// What GET /api/store returns: only public details, nothing private
export interface StoreInfo {
  name: string;
  logo: { url: string; thumbUrl?: string; width?: number; height?: number } | null;
  email: string | null;
  whatsappNumber: string | null; // formatted for display, e.g. 0300 1234567
  whatsappLink: string | null; // https://wa.me/92...
  supportHours: string | null;
  freeDeliveryThreshold?: number | null; // not sent by the server yet; the top bar stays hidden until it is
}

export interface PublicCategory {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  sortOrder?: number;
}

export const storeApi = {
  info: () => api.get<{ success: true; store: StoreInfo }>('/store'),
  categories: () => api.get<{ success: true; categories: PublicCategory[] }>('/categories'),
};
