import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { postexApi, type PostexSettingsUpdate } from '../../../api/postex';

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
