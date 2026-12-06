import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { storefrontContentApi, type StorefrontUpdate } from '../../../api/storefrontContent';
import { CATEGORIES_KEY, PRODUCTS_KEY } from '../products/queries';

export const STOREFRONT_CONTENT_KEY = ['storefront-content'] as const;

export function useStorefrontContent() {
  return useQuery({ queryKey: STOREFRONT_CONTENT_KEY, queryFn: () => storefrontContentApi.get().then((r) => r.storefront) });
}

export function useUpdateStorefrontContent() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (body: StorefrontUpdate) => storefrontContentApi.update(body).then((r) => r.storefront),
    onSuccess: (content) => queryClient.setQueryData(STOREFRONT_CONTENT_KEY, content),
  });
}

export function useHeroImage() {
  const queryClient = useQueryClient();
  const refresh = () => void queryClient.invalidateQueries({ queryKey: STOREFRONT_CONTENT_KEY });
  return {
    upload: useMutation({ mutationFn: ({ file, alt }: { file: File; alt: string }) => storefrontContentApi.uploadHeroImage(file, alt), onSuccess: refresh }),
    remove: useMutation({ mutationFn: () => storefrontContentApi.removeHeroImage(), onSuccess: refresh }),
  };
}

export function useCategoryImage() {
  const queryClient = useQueryClient();
  const refresh = () => void queryClient.invalidateQueries({ queryKey: CATEGORIES_KEY });
  return {
    upload: useMutation({
      mutationFn: ({ id, file, alt }: { id: string; file: File; alt: string }) => storefrontContentApi.uploadCategoryImage(id, file, alt),
      onSuccess: refresh,
    }),
    remove: useMutation({ mutationFn: (id: string) => storefrontContentApi.removeCategoryImage(id), onSuccess: refresh }),
  };
}

export function useSetFeatured() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ id, featured }: { id: string; featured: boolean }) => storefrontContentApi.setFeatured(id, featured),
    onSuccess: () => void queryClient.invalidateQueries({ queryKey: PRODUCTS_KEY }),
  });
}
