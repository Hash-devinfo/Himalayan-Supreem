import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { categoriesAdminApi, productsAdminApi, type ProductImage, type ProductListQuery } from '../../../api/catalog';
export const PRODUCTS_KEY = ['products'] as const;
export const CATEGORIES_KEY = ['categories'] as const;

export function useProductList(query: ProductListQuery) {
  return useQuery({
    queryKey: [...PRODUCTS_KEY, 'list', query],
    queryFn: () => productsAdminApi.list(query),
    placeholderData: keepPreviousData,
  });
}

export function useProduct(id: string | undefined) {
  return useQuery({
    queryKey: [...PRODUCTS_KEY, 'detail', id],
    queryFn: () => productsAdminApi.get(id!),
    enabled: Boolean(id),
  });
}

// All categories, for filters and the product form (the list is short)
export function useCategories() {
  return useQuery({
    queryKey: [...CATEGORIES_KEY, 'all'],
    queryFn: () => categoriesAdminApi.list(),
    staleTime: 5 * 60_000,
  });
}


type ProductDetail = Awaited<ReturnType<typeof productsAdminApi.get>>;

// Photo changes: only the photos in the cached product are replaced, so the
// product form on the same page keeps any edits that are not saved yet
export function usePhotoMutation<TVariables>(
  productId: string,
  mutationFn: (variables: TVariables) => Promise<{ images: ProductImage[]; note?: string }>,
) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (data) => {
      queryClient.setQueryData<ProductDetail>([...PRODUCTS_KEY, 'detail', productId], (old) =>
        old ? { ...old, product: { ...old.product, images: data.images } } : old,
      );
      void queryClient.invalidateQueries({ queryKey: [...PRODUCTS_KEY, 'list'] });
    },
  });
}