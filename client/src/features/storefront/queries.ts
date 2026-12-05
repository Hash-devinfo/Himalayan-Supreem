import { useQuery } from '@tanstack/react-query';
import { storeApi } from '../../api/storefront';
import { cartApi } from '../../api/cart';
import { pagesApi } from '../../api/pages';

export const STORE_INFO_KEY = ['storefront', 'store'] as const;
export const STORE_CATEGORIES_KEY = ['storefront', 'categories'] as const;
export const STORE_PAGES_KEY = ['storefront', 'pages'] as const;
export const CART_KEY = ['storefront', 'cart'] as const;

const FIVE_MINUTES = 5 * 60_000;

// Store name, logo and contact details (header, footer, WhatsApp button)
export function useStoreInfo() {
  return useQuery({
    queryKey: STORE_INFO_KEY,
    queryFn: () => storeApi.info().then((r) => r.store),
    staleTime: FIVE_MINUTES,
  });
}

// Active categories, in the admin's order. New categories appear in the menu by themselves.
export function useStoreCategories() {
  return useQuery({
    queryKey: STORE_CATEGORIES_KEY,
    queryFn: () => storeApi.categories().then((r) => r.categories),
    staleTime: FIVE_MINUTES,
  });
}

// Policy pages for the footer
export function useStorePages() {
  return useQuery({
    queryKey: STORE_PAGES_KEY,
    queryFn: () => pagesApi.list().then((r) => r.pages),
    staleTime: FIVE_MINUTES,
  });
}

// The customer's cart (kept on the server, found by a cookie)
export function useCart() {
  return useQuery({
    queryKey: CART_KEY,
    queryFn: () => cartApi.get().then((r) => r.cart),
  });
}
