import type { OrderStatus } from '../../../api/orders';

export const ORDER_NUMBER_PATTERN = /^[A-Z]{2,6}-\d{6}-\d{4,}$/;

export const COURIER_NAMES: Record<string, string> = { tcs: 'TCS', postex: 'PostEx', leopards: 'Leopards' };

export const PROGRESS_STEPS = ['Placed', 'Confirmed', 'Packed', 'On the way', 'Delivered'] as const;

// How far along the normal path the order is; null when it left that path (cancelled, returned…)
export function progressStep(status: OrderStatus): number | null {
  switch (status) {
    case 'new':
    case 'contact_attempt_1':
    case 'contact_attempt_2':
    case 'contact_attempt_3':
      return 0;
    case 'confirmed':
      return 1;
    case 'packing':
      return 2;
    case 'shipped':
      return 3;
    case 'delivered':
    case 'refund_pending':
    case 'refunded':
      return 4;
    default:
      return null;
  }
}

export type StatusTone = 'good' | 'progress' | 'attention' | 'ended';

export function statusTone(status: OrderStatus): StatusTone {
  if (status === 'delivered') return 'good';
  if (['contact_attempt_3', 'delivery_failed'].includes(status)) return 'attention';
  if (['cancelled', 'returned', 'refunded', 'refund_pending'].includes(status)) return 'ended';
  return 'progress';
}
