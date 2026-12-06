import { api, withQuery } from './client';

// ── Product page: published reviews ───────────────────

export interface PublicReview {
  displayName: string; // first name + last initial
  rating: number;
  title?: string;
  body?: string;
  variantLabel: string;
  date: string; // YYYY-MM-DD
  verifiedPurchase: boolean;
}

export interface ProductReviewsResult {
  summary: { average: number | null; count: number; breakdown: Record<'1' | '2' | '3' | '4' | '5', number> };
  reviews: PublicReview[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

// Home page: the newest published reviews across all products
export interface LatestReview extends PublicReview {
  product: { name: string; slug: string };
}

// ── Review form: the customer proves the order is theirs ──

// Order number + phone, or the code from the review link (one or the other)
export type ReviewAccess = { orderNumber: string } & ({ phone: string; code?: never } | { code: string; phone?: never });

export interface ReviewOptions {
  orderNumber: string;
  customerName: string; // first name
  items: { productId: string; name: string; variantLabel: string; reviewed: boolean }[];
  allReviewed: boolean;
}

export interface NewReview {
  productId: string;
  rating: number;
  title?: string;
  body?: string;
}

export const storeReviewsApi = {
  forProduct: (slug: string, page: number) =>
    api.get<{ success: true } & ProductReviewsResult>(withQuery(`/reviews/products/${encodeURIComponent(slug)}`, { page, limit: 5 })),
  latest: (limit = 6) => api.get<{ success: true; reviews: LatestReview[] }>(withQuery('/reviews/latest', { limit })),
  options: (access: ReviewAccess) => api.post<{ success: true } & ReviewOptions>('/reviews/order', access),
  submit: (body: ReviewAccess & { reviews: NewReview[] }) =>
    api.post<{ success: true; submitted: number; message: string }>('/reviews', body),
};
