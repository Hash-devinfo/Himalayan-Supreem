import { api, withQuery } from './client';
import type { ExpiryAlert, LowStockAlert } from './inventory';

// Stock alerts with IDs, so the admin can dismiss one ("seen, dealt with") or bring it back.
// A dismissed alert is hidden from the Inventory and Dashboard alert lists, never from reports.
// It comes back by itself when a snooze runs out, or when the problem goes away and later returns.

export interface AlertDismissal {
  at: string;
  by: string; // admin ID
  note?: string;
  until?: string; // only for a snooze
}

type WithDismissal<T> = T & { alertId: string; dismissed: AlertDismissal | null };
export type ExpiryAlertItem = WithDismissal<ExpiryAlert>;
export type LowStockAlertItem = WithDismissal<LowStockAlert>;

export interface DismissAlertInput {
  note?: string; // up to 300 characters
  snoozeDays?: number; // 1 to 90; leave out to hide it until the problem changes
}

const flag = (includeDismissed: boolean) => (includeDismissed ? 'true' : 'false');
const alertPath = (alertId: string) => `/admin/inventory/alerts/${encodeURIComponent(alertId)}/dismiss`;

export const stockAlertsApi = {
  expiry: (days: number, includeDismissed = false) =>
    api.get<{ success: true; days: number; expiringSoon: ExpiryAlertItem[]; stoppedSelling: ExpiryAlertItem[]; dismissedCount: number }>(
      withQuery('/admin/inventory/alerts/expiry', { days, includeDismissed: flag(includeDismissed) }),
    ),
  lowStock: (includeDismissed = false) =>
    api.get<{ success: true; items: LowStockAlertItem[]; dismissedCount: number }>(
      withQuery('/admin/inventory/alerts/low-stock', { includeDismissed: flag(includeDismissed) }),
    ),
  dismiss: (alertId: string, body: DismissAlertInput) => api.post<{ success: true }>(alertPath(alertId), body),
  restore: (alertId: string) => api.delete<{ success: true; alertId: string; restored: true }>(alertPath(alertId)),
};
