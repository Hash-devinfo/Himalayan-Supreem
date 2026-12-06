import { api, withQuery } from './client';

// What GET /api/store returns: only public details, nothing private
export interface StoreInfo {
  name: string;
  logo: { url: string; thumbUrl?: string; width?: number; height?: number } | null;
  email: string | null;
  whatsappNumber: string | null; // formatted for display, e.g. 0300 1234567
  whatsappLink: string | null; // https://wa.me/92...
  supportHours: string | null;
  freeDeliveryThreshold: number | null; // PKR; null = no free delivery
  paymentMethods: { method: 'cod'; label: string }[];
  socialLinks: { facebook: string | null; instagram: string | null; tiktok: string | null; youtube: string | null };
}

export interface StoreImage {
  url: string;
  thumbUrl: string;
  alt: string;
  width?: number;
  height?: number;
}

export interface PublicCategory {
  _id: string;
  id: string;
  name: string;
  slug: string;
  description?: string;
  sortOrder: number;
  image: StoreImage | null;
  productCount: number; // published products
}

// GET /api/store/home: only the parts the admin filled in
export type TrustIcon = 'cod' | 'delivery' | 'certificate' | 'whatsapp' | 'quality' | 'support';

export interface StoreHome {
  announcement?: string;
  hero?: {
    headline?: string;
    subtext?: string;
    primaryButtonText?: string;
    primaryButtonLink?: string;
    secondaryButtonText?: string;
    secondaryButtonLink?: string;
    image?: StoreImage;
  };
  trustItems?: { icon: TrustIcon; title: string; text?: string }[];
  about?: { title?: string; body?: string };
  faqs?: { question: string; answer: string }[];
  socialLinks?: Partial<Record<'facebook' | 'instagram' | 'tiktok' | 'youtube', string>>;
}

export const storeApi = {
  info: () => api.get<{ success: true; store: StoreInfo }>('/store'),
  home: () => api.get<{ success: true; home: StoreHome }>('/store/home'),
  categories: () => api.get<{ success: true; categories: PublicCategory[] }>('/categories'),
};

// ── Products (GET /api/products) ──────────────────────

export type ProductSort =
  | 'relevance'
  | 'featured'
  | 'newest'
  | 'price_asc'
  | 'price_desc'
  | 'best_selling'
  | 'top_rated'
  | 'name';

// The promotion behind a sale price
export interface PublicSale {
  promotionName: string;
  endsOn: string | null; // YYYY-MM-DD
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
  featured: boolean;
  sale?: PublicSale & { minSalePrice: number; maxSalePrice: number };
}

export interface ProductListQuery {
  category?: string; // slug
  search?: string;
  minPrice?: number;
  maxPrice?: number;
  size?: string; // "250-g"
  inStock?: boolean;
  featured?: boolean;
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

// ── One product page (GET /api/products/:slug) ────────

export type StockState = 'in_stock' | 'low' | 'out_of_stock';

export interface ProductVariant {
  id: string;
  sku: string;
  label: string;
  sizeValue: number;
  sizeUnit: 'g' | 'kg' | 'ml' | 'l' | 'pcs';
  price: number;
  salePrice?: number;
  inStock: boolean;
  stockState: StockState;
  batch?: { batchNumber: string; expiryDate: string; origin?: string }; // the batch a customer would most likely get
}

export interface ProductCertificate {
  id: string;
  title: string;
  issuer?: string;
  certificateNumber?: string;
  issueDate?: string;
  expiryDate?: string;
  viewUrl: string; // /api/certificates/:id/view?… (watermarked, view-only, works for about 10 minutes)
  expiresAt: string;
}

export interface ProductDetail {
  id: string;
  name: string;
  slug: string;
  category?: { name: string; slug: string };
  shortDescription?: string;
  description?: string;
  images: StoreImage[];
  ingredients?: string;
  allergens?: string;
  storageInstructions?: string;
  usageDirections?: string;
  origin?: string;
  claims: string[];
  seo?: { title?: string; description?: string };
  minPrice?: number;
  maxPrice?: number;
  inStock: boolean;
  stockState: StockState;
  ratingAvg: number;
  ratingCount: number;
  featured: boolean;
  variants: ProductVariant[];
  sale?: PublicSale;
  certificates: ProductCertificate[];
}

export const productsApi = {
  list: (query: ProductListQuery) =>
    api.get<{ success: true } & ProductListResult>(
      withQuery('/products', {
        ...query,
        inStock: query.inStock ? 'true' : undefined,
        featured: query.featured ? 'true' : undefined,
      }),
    ),
  filters: () => api.get<{ success: true } & FilterOptions>('/products/filters'),
  category: (slug: string) =>
    api.get<{ success: true; category: PublicCategory }>(`/categories/${encodeURIComponent(slug)}`),
  get: (slug: string) => api.get<{ success: true; product: ProductDetail }>(`/products/${encodeURIComponent(slug)}`),
  related: (slug: string, limit = 4) =>
    api.get<{ success: true; items: ProductCardData[] }>(`/products/${encodeURIComponent(slug)}/related?limit=${limit}`),
  // A fresh view link when the old one has expired (they last about 10 minutes)
  certificateLink: (id: string) =>
    api.get<{ success: true; viewUrl: string; expiresAt: string }>(`/certificates/${encodeURIComponent(id)}/link`),
};
