import { api } from './client';



export interface StoreLogo {
  publicId: string;
  url: string; // up to 600 px wide
  thumbUrl: string; // up to 200 px wide
  width?: number;
  height?: number;
}
export interface StoreSettings {
  _id: 'store';
    store: { name: string; email?: string; whatsappNumber?: string; supportHours?: string; logo?: StoreLogo };
  orderPrefix: string;
  freeDeliveryThreshold?: number; // Rs; missing = no free delivery
  defaultPackagingCost?: number; // Rs, for profit reports
  inventory: { sellByCutoffDays: number; expiryWarningDays: number; defaultLowStockThreshold: number };
  risk: { refusalThreshold: number; dailyOrderLimit: number };
  createdAt: string;
  updatedAt: string;
}

export interface SettingsUpdate {
  store?: Partial<{ name: string; email: string; whatsappNumber: string; supportHours: string }>;
  orderPrefix?: string;
  freeDeliveryThreshold?: number | null; // null turns free delivery off
  defaultPackagingCost?: number;
  inventory?: Partial<StoreSettings['inventory']>;
  risk?: Partial<StoreSettings['risk']>;
}

export const settingsApi = {
  get: () => api.get<{ success: true; settings: StoreSettings }>('/admin/settings'),
  update: (body: SettingsUpdate) => api.patch<{ success: true; settings: StoreSettings }>('/admin/settings', body),
};



// Store logo (same limit as server/src/modules/settings/logo.service.ts)
export const MAX_LOGO_MB = 2;

export const logoApi = {
  upload: (file: File) => {
    const form = new FormData();
    form.append('image', file);
    return api.post<{ success: true; logo: StoreLogo }>('/admin/settings/logo', form);
  },
  remove: () => api.delete<{ success: true; logo: null }>('/admin/settings/logo'),
};