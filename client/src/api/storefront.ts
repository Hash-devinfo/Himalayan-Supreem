import { api, withQuery } from './client';

// What GET /api/store returns: only public details, nothing private
export interface StoreInfo {
  name: string;
  logo: { url: string; thumbUrl?: string; width?: number; height?: number } | null;
  email: string | null;
  whatsappNumber: string | null; // formatted for display, e.g. 0300 1234567
  whatsappLink: string | null; // https://wa.me/92...
  supportHours: string | null;
  freeDeliveryThreshold?: number | null; // not sent by the server yet; the top bar stays hidden until it is
}

export interface PublicCategory {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  sortOrder?: number;
}

export const storeApi = {
  info: () => api.get<{ success: true; store: StoreInfo }>('/store'),
  categories: () => api.get<{ success: true; categories: PublicCategory[] }>('/categories'),
};

// ── Products (GET /api/products) ──────────────────────

export type ProductSort = 'relevance' | 'newest' | 'price_asc' | 'price_desc' | 'name';

// The promotion behind a sale price (name shown on the card)
export interface PublicSale {
  name?: string;
  [key: string]: unknown;
}

export interface ProductCardData {
  id: string;
  name: string;
  slug: string;
  shortDescription?: string;
  image?: { url: string; alt: string };
  category?: { name: string; slug: string };
  minPrice?: number;
  maxPrice?: number;
  inStock: boolean;
  ratingAvg: number;
  ratingCount: number;
  sale?: PublicSale & { minSalePrice: number; maxSalePrice: number };
}

export interface ProductListQuery {
  category?: string; // slug
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  size?: string; // "250-g"
  inStock?: boolean;
  sort?: ProductSort;
  page?: number;
  limit?: number;
}

export interface ProductListResult {
  items: ProductCardData[];
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

export interface FilterOptions {
  sizes: { value: string; label: string }[];
  priceRange: { min: number; max: number } | null;
}

export interface PublicCategoryDetail extends PublicCategory {
  description?: string;
}

export const productsApi = {
  list: (query: ProductListQuery) =>
    api.get<{ success: true } & ProductListResult>(withQuery('/products', { ...query, inStock: query.inStock ? 'true' : undefined })),
  filters: () => api.get<{ success: true } & FilterOptions>('/products/filters'),
  category: (slug: string) =>
    api.get<{ success: true; category: PublicCategoryDetail }>(`/categories/${encodeURIComponent(slug)}`),
};
