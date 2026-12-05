import type { AuditEntry } from '../../../api/audit';

const words = (text: string) => text.replace(/_/g, ' ');
const capital = (text: string) => (text ? text[0]!.toUpperCase() + text.slice(1) : text);

// "order.cancel_request" → area "order", "Order: cancel request"
export const areaOf = (action: string) => action.split('.')[0] ?? action;
export const areaLabel = (area: string) => capital(words(area));

export function actionLabel(action: string): string {
  const [area, ...rest] = action.split('.');
  return rest.length ? `${areaLabel(area ?? '')}: ${words(rest.join(' '))}` : capital(words(action));
}

// Where the changed item can be opened in the admin, when it has its own page
export function entityLink(e: Pick<AuditEntry, 'entityType' | 'entityId' | 'entityLabel'>): string | null {
  if (!e.entityId) return null;
  switch (e.entityType) {
    case 'Order':
      return e.entityLabel ? `/admin/orders/${e.entityLabel}` : null;
    case 'Product':
      return `/admin/products/${e.entityId}`;
    case 'Certificate':
      return `/admin/certificates/${e.entityId}`;
    case 'Promotion':
      return `/admin/promotions/${e.entityId}`;
    case 'Refund':
      return `/admin/refunds/${e.entityId}`;
    default:
      return null;
  }
}

// One readable value for the before / after columns
export function showValue(value: unknown): string {
  if (value === null || value === undefined || value === '') return '—';
  if (typeof value === 'boolean') return value ? 'yes' : 'no';
  if (typeof value === 'string' || typeof value === 'number') return String(value);
  const text = JSON.stringify(value);
  return text.length > 300 ? `${text.slice(0, 299)}…` : text;
}

// Every field that appears before or after, with whether it changed
export function changedFields(e: Pick<AuditEntry, 'before' | 'after'>): { field: string; before: unknown; after: unknown; changed: boolean }[] {
  const keys = [...new Set([...Object.keys(e.before ?? {}), ...Object.keys(e.after ?? {})])];
  return keys.map((field) => {
    const before = e.before?.[field];
    const after = e.after?.[field];
    return { field, before, after, changed: JSON.stringify(before) !== JSON.stringify(after) };
  });
}
