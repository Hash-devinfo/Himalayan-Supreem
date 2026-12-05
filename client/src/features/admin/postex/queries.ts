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
