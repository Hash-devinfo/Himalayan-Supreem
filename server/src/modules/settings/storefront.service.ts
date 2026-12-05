import Setting, { SETTINGS_ID, type StorefrontContent } from '../../models/Setting.js';
import { deleteImage, uploadImage } from '../../providers/storage/cloudinary.js';
import AppError from '../../utils/AppError.js';
import { recordAudit, type ActorContext } from '../audit/audit.service.js';
import { assertPhoto } from '../media/imageFile.js';
import { getSettings } from './settings.service.js';
import type { UpdateStorefrontInput } from './storefront.validation.js';

// Home page content (storefront). The business writes every word; empty parts are not shown.

type Plain = Record<string, unknown>;

// Keeps only texts that have something in them
function compact<T extends object>(value: T | undefined): Partial<T> {
  const out: Plain = {};
  for (const [key, v] of Object.entries(value ?? {})) {
    if (v !== undefined && v !== null && v !== '') out[key] = v;
  }
  return out as Partial<T>;
}

function plainStorefront(content: StorefrontContent | undefined): StorefrontContent {
  return {
    announcement: content?.announcement || undefined,
    hero: compact(content?.hero ?? {}),
    trustItems: (content?.trustItems ?? []).map((item) => compact(item) as StorefrontContent['trustItems'][number]),
    about: compact(content?.about ?? {}),
    faqs: (content?.faqs ?? []).map((faq) => ({ question: faq.question, answer: faq.answer })),
    socialLinks: compact(content?.socialLinks ?? {}),
  };
}

// The admin's view: everything, with empty strings for texts not written yet
export async function getStorefront() {
  const settings = await getSettings();
  const content = plainStorefront(settings.toObject().storefront);
  const hero = content.hero;
  return {
    announcement: content.announcement ?? '',
    hero: {
      headline: hero.headline ?? '',
      subtext: hero.subtext ?? '',
      primaryButtonText: hero.primaryButtonText ?? '',
      primaryButtonLink: hero.primaryButtonLink ?? '',
      secondaryButtonText: hero.secondaryButtonText ?? '',
      secondaryButtonLink: hero.secondaryButtonLink ?? '',
      image: hero.image
        ? { url: hero.image.url, thumbUrl: hero.image.thumbUrl, alt: hero.image.alt, width: hero.image.width, height: hero.image.height }
        : null,
    },
    trustItems: content.trustItems.map((item) => ({ icon: item.icon, title: item.title, text: item.text ?? '' })),
    about: { title: content.about.title ?? '', body: content.about.body ?? '' },
    faqs: content.faqs,
    socialLinks: {
      facebook: content.socialLinks.facebook ?? '',
      instagram: content.socialLinks.instagram ?? '',
      tiktok: content.socialLinks.tiktok ?? '',
      youtube: content.socialLinks.youtube ?? '',
    },
  };
}

export async function updateStorefront(input: UpdateStorefrontInput, actor: ActorContext) {
  const settings = await getSettings();
  const current = plainStorefront(settings.toObject().storefront);
  const next: StorefrontContent = structuredClone(current);

  if (input.announcement !== undefined) next.announcement = input.announcement || undefined;
  if (input.hero) next.hero = compact({ ...current.hero, ...input.hero });
  if (input.trustItems) next.trustItems = input.trustItems.map((item) => compact(item) as StorefrontContent['trustItems'][number]);
  if (input.about) next.about = compact({ ...current.about, ...input.about });
  if (input.faqs) next.faqs = input.faqs;
  if (input.socialLinks) next.socialLinks = compact({ ...current.socialLinks, ...input.socialLinks });

  // A button needs both its words and where it goes
  for (const [label, textKey, linkKey] of [
    ['main', 'primaryButtonText', 'primaryButtonLink'],
    ['second', 'secondaryButtonText', 'secondaryButtonLink'],
  ] as const) {
    if (Boolean(next.hero[textKey]) !== Boolean(next.hero[linkKey])) {
      throw new AppError(`The ${label} button needs both its text and its link (or clear both)`, 400, [
        { field: `hero.${next.hero[textKey] ? linkKey : textKey}`, message: 'Fill in both, or clear both' },
      ]);
    }
  }

  const before: Plain = {};
  const after: Plain = {};
  for (const key of ['announcement', 'hero', 'trustItems', 'about', 'faqs', 'socialLinks'] as const) {
    if (JSON.stringify(current[key] ?? null) !== JSON.stringify(next[key] ?? null)) {
      before[key] = key === 'hero' ? { ...current.hero, image: current.hero.image?.publicId } : current[key] ?? null;
      after[key] = key === 'hero' ? { ...next.hero, image: next.hero.image?.publicId } : next[key] ?? null;
      settings.set(`storefront.${key}`, next[key]);
    }
  }
  if (Object.keys(after).length === 0) return getStorefront();

  await settings.save();
  await recordAudit({ admin: actor.adminId, action: 'settings.storefront_update', entityType: 'Setting', before, after, ip: actor.ip });
  return getStorefront();
}

export async function setHeroImage(file: Express.Multer.File | undefined, alt: string, actor: ActorContext) {
  const bytes = assertPhoto(file);
  const settings = await getSettings();
  const old = settings.storefront?.hero?.image?.publicId;

  const stored = await uploadImage(bytes, { folder: 'storefront', largeWidth: 1920, thumbWidth: 800 });
  const image = { url: stored.url, thumbUrl: stored.thumbUrl, publicId: stored.publicId, alt, width: stored.width, height: stored.height };
  await Setting.updateOne({ _id: SETTINGS_ID }, { $set: { 'storefront.hero.image': image } });
  if (old) await deleteImage(old); // the old banner photo is no longer used

  await recordAudit({
    admin: actor.adminId,
    action: 'settings.hero_image_set',
    entityType: 'Setting',
    before: { publicId: old },
    after: { publicId: stored.publicId, alt, width: stored.width, height: stored.height },
    ip: actor.ip,
  });
  return {
    image: { url: image.url, thumbUrl: image.thumbUrl, alt, width: image.width, height: image.height },
    note: stored.width < 1200 ? 'This photo is small (under 1200 px wide) and may look blurry on large screens.' : undefined,
  };
}

export async function removeHeroImage(actor: ActorContext) {
  const settings = await getSettings();
  const old = settings.storefront?.hero?.image;
  if (!old?.publicId) throw new AppError('There is no banner photo to remove', 404);

  await Setting.updateOne({ _id: SETTINGS_ID }, { $unset: { 'storefront.hero.image': '' } });
  await deleteImage(old.publicId);
  await recordAudit({ admin: actor.adminId, action: 'settings.hero_image_remove', entityType: 'Setting', before: { publicId: old.publicId, alt: old.alt }, ip: actor.ip });
  return { image: null };
}

// Public: GET /api/store/home. Only the parts the business has filled in.
export async function publicHome() {
  const settings = await getSettings();
  const c = plainStorefront(settings.toObject().storefront);
  const home: Plain = {};

  if (c.announcement) home.announcement = c.announcement;

  const { image, ...heroText } = c.hero;
  if (Object.keys(heroText).length > 0 || image) {
    home.hero = {
      ...heroText,
      ...(image ? { image: { url: image.url, thumbUrl: image.thumbUrl, alt: image.alt, width: image.width, height: image.height } } : {}),
    };
  }
  if (c.trustItems.length > 0) home.trustItems = c.trustItems;
  if (c.about.title || c.about.body) home.about = c.about;
  if (c.faqs.length > 0) home.faqs = c.faqs;
  if (Object.keys(c.socialLinks).length > 0) home.socialLinks = c.socialLinks;
  return home;
}

