import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { auditApi, type AuditQuery } from '../../../api/audit';

export const AUDIT_KEY = ['audit'] as const;

export function useAuditLog(query: AuditQuery) {
  return useQuery({
    queryKey: [...AUDIT_KEY, 'list', query],
    queryFn: () => auditApi.list(query),
    placeholderData: keepPreviousData,
  });
}

export function useAuditFilters() {
  return useQuery({ queryKey: [...AUDIT_KEY, 'filters'], queryFn: auditApi.filters, staleTime: 60_000 });
}
