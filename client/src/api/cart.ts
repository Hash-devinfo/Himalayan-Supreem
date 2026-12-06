import { api } from './client';

// Same shapes as server/src/modules/cart/cart.service.ts
export interface CartLine {
  variantId: string;
  productName: string;
  productSlug: string;
  image?: { url: string; alt: string };
  label: string;
  sku: string;
  price: number;
  quantity: number;
  lineTotal: number; // after any discount
  discount: number; // rupees off this line
  promotionId?: string;
  promotionName?: string;
  inStock: boolean;
  maxQuantity: number; // the most the customer can choose right now
}

export interface CartNotice {
  type: 'removed' | 'quantity_reduced' | 'price_changed' | 'out_of_stock' | 'promotion_removed';
  variantId: string;
  message: string;
}

export interface CartPromoCode {
  code: string;
  promotionId: string;
  name: string;
  applied: boolean;
  discount: number;
  message?: string; // why it does not apply yet, e.g. "Add Rs 500 more"
}

export interface CartView {
  items: CartLine[];
  notices: CartNotice[];
  itemCount: number; // units, in-stock lines only
  itemsTotal: number;
  discountTotal: number;
  subtotal: number;
  promoCode: CartPromoCode | null;
  weightGrams: number;
  canCheckout: boolean;
}

type CartResponse = { success: true; cart: CartView };

export const cartApi = {
  get: () => api.get<CartResponse>('/cart'),
  addItem: (variantId: string, quantity: number) => api.post<CartResponse>('/cart/items', { variantId, quantity }),
  updateItem: (variantId: string, quantity: number) =>
    api.patch<CartResponse>(`/cart/items/${encodeURIComponent(variantId)}`, { quantity }),
  removeItem: (variantId: string) => api.delete<CartResponse>(`/cart/items/${encodeURIComponent(variantId)}`),
  applyPromoCode: (code: string) => api.post<CartResponse>('/cart/promo-code', { code }),
  removePromoCode: () => api.delete<CartResponse>('/cart/promo-code'),
};
