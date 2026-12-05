import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { codPendingApi, type BulkRemitInput, type CodPendingQuery } from '../../../api/codPending';
import { DASHBOARD_KEY } from '../dashboard/queries';
import { ORDERS_KEY } from '../orders/queries';
import { REPORTS_KEY } from '../reports/queries';

export const COD_PENDING_KEY = ['cod-pending'] as const;

export function useCodPending(query: CodPendingQuery) {
  return useQuery({
    queryKey: [...COD_PENDING_KEY, query],
    queryFn: () => codPendingApi.list(query),
    placeholderData: keepPreviousData,
  });
}

// Paid orders leave this list and show as paid on their order pages and in the reports
export function useBulkRemit() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: BulkRemitInput) => codPendingApi.remit(body),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: COD_PENDING_KEY });
      void queryClient.invalidateQueries({ queryKey: ORDERS_KEY });
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_KEY });
      void queryClient.invalidateQueries({ queryKey: REPORTS_KEY });
    },
  });
}
