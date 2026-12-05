import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { postexApi, type IntegrationLogQuery, type PostexSettingsUpdate } from '../../../api/postex';
import { COD_PENDING_KEY } from '../cod/queries';
import { DASHBOARD_KEY } from '../dashboard/queries';
import { ORDERS_KEY } from '../orders/queries';

export const POSTEX_KEY = ['postex'] as const;

export function usePostexStatus() {
  return useQuery({ queryKey: [...POSTEX_KEY, 'status'], queryFn: postexApi.status });
}

// The check also refreshes "last call" in the status
export function usePostexCheck() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: postexApi.check,
    onSettled: () => void queryClient.invalidateQueries({ queryKey: [...POSTEX_KEY, 'status'] }),
  });
}

export function usePostexSettings() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: PostexSettingsUpdate) => postexApi.updateSettings(body),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: POSTEX_KEY }),
  });
}

// Unmatched cities with suggested PostEx spellings (asks PostEx for its city list)
export function useCitySuggestions(enabled: boolean) {
  return useQuery({
    queryKey: [...POSTEX_KEY, 'city-suggestions'],
    queryFn: postexApi.citySuggestions,
    enabled,
    staleTime: 5 * 60_000,
  });
}

// Matching changes which cities can be booked, and the checkout's delivery checks
export function usePostexCityMutation<TVariables, TResult>(mutationFn: (variables: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: POSTEX_KEY });
      void queryClient.invalidateQueries({ queryKey: ['delivery'] });
    },
  });
}

export function usePostexAttention(enabled: boolean) {
  return useQuery({ queryKey: [...POSTEX_KEY, 'attention'], queryFn: postexApi.attention, enabled });
}

export function useIntegrationLogs(query: IntegrationLogQuery) {
  return useQuery({
    queryKey: [...POSTEX_KEY, 'logs', query],
    queryFn: () => postexApi.logs(query),
    placeholderData: keepPreviousData,
  });
}

// A sync can move orders (Shipped, Delivered, paid), so orders, COD and the dashboard refresh too
export function usePostexSync<TResult>(mutationFn: () => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: POSTEX_KEY });
      void queryClient.invalidateQueries({ queryKey: ORDERS_KEY });
      void queryClient.invalidateQueries({ queryKey: COD_PENDING_KEY });
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_KEY });
    },
  });
}

// Booking, cancelling, tracking one order: refresh the order even when PostEx refused,
// because a failed or unanswered attempt is saved on the order too
export function usePostexOrderMutation<TVariables, TResult>(mutationFn: (variables: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSettled: () => {
      void queryClient.invalidateQueries({ queryKey: ORDERS_KEY });
      void queryClient.invalidateQueries({ queryKey: POSTEX_KEY });
      void queryClient.invalidateQueries({ queryKey: DASHBOARD_KEY });
    },
  });
}
