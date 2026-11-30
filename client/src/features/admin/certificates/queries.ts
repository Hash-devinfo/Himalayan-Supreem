import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { certificatesApi, type CertificateListQuery } from '../../../api/certificates';
import { PRODUCTS_KEY } from '../products/queries';

export const CERTIFICATES_KEY = ['certificates'] as const;

export function useCertificateList(query: CertificateListQuery) {
  return useQuery({
    queryKey: [...CERTIFICATES_KEY, 'list', query],
    queryFn: () => certificatesApi.list(query),
    placeholderData: keepPreviousData,
  });
}

export function useCertificate(id: string | undefined) {
  return useQuery({
    queryKey: [...CERTIFICATES_KEY, 'detail', id],
    queryFn: () => certificatesApi.get(id!),
    enabled: Boolean(id),
  });
}

export function useCertificateAlerts() {
  return useQuery({ queryKey: [...CERTIFICATES_KEY, 'alerts'], queryFn: certificatesApi.alerts });
}

// Links change what products show, so product screens refresh too
export function useCertificateMutation<TVariables, TResult>(mutationFn: (variables: TVariables) => Promise<TResult>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: CERTIFICATES_KEY });
      void queryClient.invalidateQueries({ queryKey: PRODUCTS_KEY });
    },
  });
}