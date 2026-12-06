import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { productsApi, storeApi, type ProductListQuery } from '../../api/storefront';
import { cartApi } from '../../api/cart';
import { pagesApi } from '../../api/pages';
import { deliveryApi, type DeliveryQuoteInput } from '../../api/delivery';
import { checkoutApi, type CheckoutInput } from '../../api/checkout';
import { orderTrackingApi, type OrderCheck } from '../../api/orderTracking';
import { storeReviewsApi, type NewReview, type ReviewAccess } from '../../api/storeReviews';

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

// Home page content (banner, trust strip, about, questions)
export function useStoreHome() {
  return useQuery({
    queryKey: ['storefront', 'home'],
    queryFn: () => storeApi.home().then((r) => r.home),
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

// ── Product lists ─────────────────────────────────────

export function useProducts(query: ProductListQuery) {
  return useQuery({
    queryKey: ['storefront', 'products', query],
    queryFn: () => productsApi.list(query),
    placeholderData: keepPreviousData, // keep the old cards while new filters load
  });
}

export function useFilterOptions() {
  return useQuery({
    queryKey: ['storefront', 'filters'],
    queryFn: () => productsApi.filters(),
    staleTime: FIVE_MINUTES,
  });
}

export function useStoreCategory(slug: string | undefined) {
  return useQuery({
    queryKey: ['storefront', 'category', slug],
    queryFn: () => productsApi.category(slug!).then((r) => r.category),
    enabled: Boolean(slug),
    staleTime: FIVE_MINUTES,
  });
}

// ── One product ───────────────────────────────────────

export function useProduct(slug: string | undefined) {
  return useQuery({
    queryKey: ['storefront', 'product', slug],
    queryFn: () => productsApi.get(slug!).then((r) => r.product),
    enabled: Boolean(slug),
  });
}

export function useRelatedProducts(slug: string | undefined) {
  return useQuery({
    queryKey: ['storefront', 'related', slug],
    queryFn: () => productsApi.related(slug!, 4).then((r) => r.items),
    enabled: Boolean(slug),
    staleTime: FIVE_MINUTES,
  });
}

// Adds a size to the cart. The server checks stock; the new cart replaces the cached one.
export function useAddToCart() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: ({ variantId, quantity }: { variantId: string; quantity: number }) =>
      cartApi.addItem(variantId, quantity).then((r) => r.cart),
    onSuccess: (cart) => queryClient.setQueryData(CART_KEY, cart),
  });
}

// ── Cart page ─────────────────────────────────────────

type CartAction =
  | { type: 'quantity'; variantId: string; quantity: number }
  | { type: 'remove'; variantId: string }
  | { type: 'applyCode'; code: string }
  | { type: 'removeCode' };

// Every cart change returns the whole new cart, which replaces the cached one
export function useCartAction() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (action: CartAction) => {
      switch (action.type) {
        case 'quantity':
          return cartApi.updateItem(action.variantId, action.quantity).then((r) => r.cart);
        case 'remove':
          return cartApi.removeItem(action.variantId).then((r) => r.cart);
        case 'applyCode':
          return cartApi.applyPromoCode(action.code).then((r) => r.cart);
        case 'removeCode':
          return cartApi.removePromoCode().then((r) => r.cart);
      }
    },
    onSuccess: (cart) => queryClient.setQueryData(CART_KEY, cart),
  });
}

// ── Checkout ──────────────────────────────────────────

export function useCheckoutCities() {
  return useQuery({
    queryKey: ['storefront', 'cities'],
    queryFn: () => deliveryApi.publicCities().then((r) => r.cities),
    staleTime: 10 * 60_000,
  });
}

// Delivery charge and estimate for the cart's items to the chosen city
export function useDeliveryQuote(input: DeliveryQuoteInput | null) {
  return useQuery({
    queryKey: ['storefront', 'quote', input],
    queryFn: () => deliveryApi.quote(input!).then((r) => r.quote),
    enabled: input !== null,
    placeholderData: keepPreviousData,
  });
}

export function usePlaceOrder() {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn: (input: CheckoutInput) => checkoutApi.placeOrder(input).then((r) => r.order),
    // The cart became an order; the server has cleared it
    onSuccess: () => queryClient.invalidateQueries({ queryKey: CART_KEY }),
  });
}

// ── Order tracking ────────────────────────────────────

export function useOrderLookup() {
  return useMutation({ mutationFn: (check: OrderCheck) => orderTrackingApi.lookup(check).then((r) => r.order) });
}

export function useRequestCancellation() {
  return useMutation({
    mutationFn: (body: OrderCheck & { reason?: string }) => orderTrackingApi.requestCancellation(body),
  });
}

// ── Reviews ───────────────────────────────────────────

export function useProductReviews(slug: string | undefined, page: number) {
  return useQuery({
    queryKey: ['storefront', 'reviews', slug, page],
    queryFn: () => storeReviewsApi.forProduct(slug!, page),
    enabled: Boolean(slug),
    placeholderData: keepPreviousData,
  });
}

export function useLatestReviews() {
  return useQuery({
    queryKey: ['storefront', 'reviews', 'latest'],
    queryFn: () => storeReviewsApi.latest(6).then((r) => r.reviews),
    staleTime: FIVE_MINUTES,
    retry: false, // the home page works without them
  });
}

export function useReviewOptions() {
  return useMutation({ mutationFn: (access: ReviewAccess) => storeReviewsApi.options(access) });
}

export function useSubmitReviews() {
  return useMutation({
    mutationFn: (body: ReviewAccess & { reviews: NewReview[] }) => storeReviewsApi.submit(body),
  });
}

// ── Policy pages ──────────────────────────────────────

export function useStorePage(slug: string | undefined) {
  return useQuery({
    queryKey: ['storefront', 'page', slug],
    queryFn: () => pagesApi.get(slug!).then((r) => r.page),
    enabled: Boolean(slug),
    staleTime: FIVE_MINUTES,
  });
}
