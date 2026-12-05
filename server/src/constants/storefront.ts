// Storefront content (home page) limits. The business writes every word; nothing is invented here.
export const TRUST_ICONS = ['cod', 'delivery', 'certificate', 'whatsapp', 'quality', 'support'] as const;
export type TrustIcon = (typeof TRUST_ICONS)[number];

export const MAX_TRUST_ITEMS = 4;
export const MAX_FAQS = 12;
export const MAX_HERO_IMAGE_MB = 3;

// Social links must be https and point at the platform they are named after
export const SOCIAL_PLATFORMS = ['facebook', 'instagram', 'tiktok', 'youtube'] as const;
export type SocialPlatform = (typeof SOCIAL_PLATFORMS)[number];
export const SOCIAL_HOSTS: Record<SocialPlatform, string[]> = {
  facebook: ['facebook.com', 'fb.com'],
  instagram: ['instagram.com'],
  tiktok: ['tiktok.com'],
  youtube: ['youtube.com', 'youtu.be'],
};
