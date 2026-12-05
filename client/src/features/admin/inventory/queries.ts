import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { stockAlertsApi } from '../../../api/alerts';
import { batchesApi, inventoryApi, type MovementsQuery } from '../../../api/inventory';
import { DASHBOARD_KEY } from '../dashboard/queries';
import { PRODUCTS_KEY } from '../products/queries';
import { FALLBACK_EXPIRY_WARNING_DAYS, useInventoryRules } from '../settings/useInventoryRules';

export const INVENTORY_KEY = ['inventory'] as const;

export function useBatches(productId: string, variantId: string) {
  return useQuery({
    queryKey: [...INVENTORY_KEY, 'batches', variantId],
    queryFn: () => batchesApi.list(productId, variantId),
  });
}

export function useMovements(query: MovementsQuery) {
  return useQuery({
    queryKey: [...INVENTORY_KEY, 'movements', query],
    queryFn: () => inventoryApi.movements(query),
    placeholderData: keepPreviousData,
  });
}

// Any stock change: refresh batches, movements, the product's sizes and the dashboard alerts
export function useStockMutation<TVariables, TResult>(mutationFn: (variables: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: INVENTORY_KEY });
      void queryClient.invalidateQueries({ queryKey: PRODUCTS_KEY });
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_KEY });
    },
  });
}
// Expiry and low-stock alerts; with includeDismissed the hidden ones are listed too
export function useInventoryAlerts(includeDismissed: boolean) {
  const { rules, ready } = useInventoryRules();
  const days = rules?.expiryWarningDays ?? FALLBACK_EXPIRY_WARNING_DAYS;
  return useQuery({
    queryKey: [...INVENTORY_KEY, 'alerts', includeDismissed, days],
    enabled: ready,
    queryFn: async () => {
      const [expiry, low] = await Promise.all([stockAlertsApi.expiry(days, includeDismissed), stockAlertsApi.lowStock(includeDismissed)]);
      return {
        days: expiry.days,
        expiringSoon: expiry.expiringSoon,
        stoppedSelling: expiry.stoppedSelling,
        lowStock: low.items,
        dismissedCount: expiry.dismissedCount + low.dismissedCount,
      };
    },
  });
}
