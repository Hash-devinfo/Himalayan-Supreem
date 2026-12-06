import { api } from './client';
import type { AdminCategory, AdminProduct } from './catalog';

// Home page content the admin writes (server: /api/admin/settings/storefront). Empty text = section hidden.

export const TRUST_ICONS = ['cod', 'delivery', 'certificate', 'whatsapp', 'quality', 'support'] as const;
export type TrustIcon = (typeof TRUST_ICONS)[number];

export interface ContentImage {
  url: string;
  thumbUrl: string;
  alt: string;
  width?: number;
  height?: number;
}

export interface TrustItem {
  icon: TrustIcon;
  title: string;
  text: string;
}

export interface Faq {
  question: string;
  answer: string;
}

export interface StorefrontContent {
  announcement: string;
  hero: {
    headline: string;
    subtext: string;
    primaryButtonText: string;
    primaryButtonLink: string;
    secondaryButtonText: string;
    secondaryButtonLink: string;
    image: ContentImage | null;
  };
  trustItems: TrustItem[];
  about: { title: string; body: string };
  faqs: Faq[];
  socialLinks: { facebook: string; instagram: string; tiktok: string; youtube: string };
}

export type StorefrontUpdate = Partial<{
  announcement: string;
  hero: Partial<Omit<StorefrontContent['hero'], 'image'>>;
  trustItems: TrustItem[];
  about: Partial<StorefrontContent['about']>;
  faqs: Faq[];
  socialLinks: Partial<StorefrontContent['socialLinks']>;
}>;

// Limits from the server
export const LIMITS = {
  announcement: 160,
  headline: 80,
  subtext: 240,
  buttonText: 30,
  link: 300,
  trustTitle: 40,
  trustText: 120,
  trustItems: 4,
  aboutTitle: 80,
  aboutBody: 3000,
  question: 200,
  answer: 2000,
  faqs: 12,
  heroImageMb: 3,
  categoryImageMb: 5,
} as const;

// Fields the server adds after the storefront update (not in the older admin types)
export type CategoryWithImage = AdminCategory & { image?: ContentImage | null };
export type ProductWithFeatured = AdminProduct & { featured?: boolean };

function imageForm(file: File, alt: string): FormData {
  const form = new FormData();
  form.append('image', file);
  form.append('alt', alt);
  return form;
}

export const storefrontContentApi = {
  get: () => api.get<{ success: true; storefront: StorefrontContent }>('/admin/settings/storefront'),
  update: (body: StorefrontUpdate) => api.patch<{ success: true; storefront: StorefrontContent }>('/admin/settings/storefront', body),
  uploadHeroImage: (file: File, alt: string) =>
    api.post<{ success: true; image: ContentImage; note?: string }>('/admin/settings/storefront/hero-image', imageForm(file, alt)),
  removeHeroImage: () => api.delete<{ success: true; image: null }>('/admin/settings/storefront/hero-image'),
  uploadCategoryImage: (categoryId: string, file: File, alt: string) =>
    api.post<{ success: true; image: ContentImage; note?: string }>(`/admin/categories/${categoryId}/image`, imageForm(file, alt)),
  removeCategoryImage: (categoryId: string) => api.delete<{ success: true; image: null }>(`/admin/categories/${categoryId}/image`),
  setFeatured: (productId: string, featured: boolean) =>
    api.patch<{ success: true }>(`/admin/products/${productId}/featured`, { featured }),
};
