import { api, withQuery } from './client';

// The audit log: a read-only record of important admin actions
// (server: /api/admin/audit; records can't be changed or deleted)

export interface AuditQuery {
  from?: string; // YYYY-MM-DD, Pakistan days; no dates = the last 30 days
  to?: string;
  action?: string; // "order.ship", or "order." for every order action
  entityType?: string; // Order, Product, ...
  entityId?: string;
  order?: string; // an order number: everything done to that order
  adminId?: string;
  page?: number;
  limit?: number; // up to 100
}

export interface AuditEntry {
  id: string;
  at: string; // ISO date-time
  action: string;
  entityType: string;
  entityId: string | null;
  entityLabel: string | null; // e.g. the order number instead of its database ID
  admin: { id: string; name: string; email: string | null } | null;
  automatic: boolean; // done by a scheduled job (e.g. PostEx sync), under the admin's account
  before: Record<string, unknown> | null;
  after: Record<string, unknown> | null;
  ip: string | null;
}

export interface AuditListResponse {
  success: true;
  range: { from: string; to: string };
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  items: AuditEntry[];
}

export interface AuditFilters {
  success: true;
  actions: { action: string; count: number }[];
  entityTypes: { entityType: string; count: number }[];
  admins: { id: string; name: string; email: string }[];
}

export const auditApi = {
  list: (query: AuditQuery = {}) => api.get<AuditListResponse>(withQuery('/admin/audit', query)),
  filters: () => api.get<AuditFilters>('/admin/audit/filters'),
  get: (id: string) => api.get<{ success: true; entry: AuditEntry }>(`/admin/audit/${encodeURIComponent(id)}`),
  // Same filters as the list, at most 5,000 rows
  csvUrl: (query: AuditQuery = {}) => {
    const rest = { ...query };
    delete rest.page;
    delete rest.limit;
    return `/api${withQuery('/admin/audit', { ...rest, format: 'csv' })}`;
  },
};
