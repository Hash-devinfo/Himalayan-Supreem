import { z } from 'zod';
import { MAX_FAQS, MAX_TRUST_ITEMS, SOCIAL_HOSTS, SOCIAL_PLATFORMS, TRUST_ICONS, type SocialPlatform } from '../../constants/storefront.js';

// Home page content. An empty text ("") removes that text; the storefront hides empty parts.
const text = (label: string, max: number) =>
  z.string(`${label} must be text`).trim().max(max, `${label} cannot be longer than ${max} characters`);

const required = (label: string, max: number) => text(label, max).min(1, `${label} is required`);

// A button link: a page of this website ("/products?category=dry-fruits") or an https address
const buttonLink = (label: string) =>
  text(label, 300).refine(
    (value) => value === '' || /^\/(?!\/)[^\s]*$/.test(value) || /^https:\/\/[^\s]+$/.test(value),
    `${label} must start with / (a page of this website) or https://`
  );

const socialLink = (platform: SocialPlatform) =>
  text(`${platform} link`, 300).refine((value) => {
    if (value === '') return true;
    try {
      const url = new URL(value);
      const host = url.hostname.toLowerCase().replace(/^www\.|^m\./, '');
      return url.protocol === 'https:' && SOCIAL_HOSTS[platform].some((h) => host === h || host.endsWith(`.${h}`));
    } catch {
      return false;
    }
  }, `The ${platform} link must be an https:// address on ${SOCIAL_HOSTS[platform].join(' or ')}`);

export const updateStorefrontSchema = z
  .strictObject({
    announcement: text('Announcement', 160).optional(),
    hero: z
      .strictObject({
        headline: text('Headline', 80).optional(),
        subtext: text('Text under the headline', 240).optional(),
        primaryButtonText: text('Main button text', 30).optional(),
        primaryButtonLink: buttonLink('Main button link').optional(),
        secondaryButtonText: text('Second button text', 30).optional(),
        secondaryButtonLink: buttonLink('Second button link').optional(),
      })
      .optional(),
    // The whole list is replaced, in the order sent
    trustItems: z
      .array(
        z.strictObject({
          icon: z.enum(TRUST_ICONS, `Icon must be one of: ${TRUST_ICONS.join(', ')}`),
          title: required('Title', 40),
          text: text('Text', 120).optional(),
        })
      )
      .max(MAX_TRUST_ITEMS, `Up to ${MAX_TRUST_ITEMS} trust items`)
      .optional(),
    about: z.strictObject({ title: text('About title', 80).optional(), body: text('About text', 3000).optional() }).optional(),
    // The whole list is replaced, in the order sent
    faqs: z
      .array(z.strictObject({ question: required('Question', 200), answer: required('Answer', 2000) }))
      .max(MAX_FAQS, `Up to ${MAX_FAQS} questions`)
      .optional(),
    socialLinks: z
      .strictObject(Object.fromEntries(SOCIAL_PLATFORMS.map((p) => [p, socialLink(p).optional()])) as Record<SocialPlatform, z.ZodOptional<ReturnType<typeof socialLink>>>)
      .optional(),
  })
  .refine((data) => Object.keys(data).length > 0, { message: 'Provide at least one part to update' });

export type UpdateStorefrontInput = z.infer<typeof updateStorefrontSchema>;
