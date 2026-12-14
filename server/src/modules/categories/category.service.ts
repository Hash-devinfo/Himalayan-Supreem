import { isValidObjectId } from 'mongoose';
import Category, { type CategoryDocument } from '../../models/Category.js';
import type { CategoryStatus } from '../../constants/enums.js';
import AppError from '../../utils/AppError.js';
import { slugify } from '../../utils/slugify.js';
import { diffChanges } from '../../utils/diffChanges.js';
import { recordAudit, type ActorContext } from '../audit/audit.service.js';
import type { CreateCategoryInput, UpdateCategoryInput } from './category.validation.js';
import Product from '../../models/Product.js';
import { deleteImage, uploadImage } from '../../providers/storage/cloudinary.js';
import { assertPhoto } from '../media/imageFile.js';

// One photo per category (shown on the category cards and the category page)
export const MAX_CATEGORY_IMAGE_MB = 4; // Vercel accepts at most 4.5 MB per request

export interface PublicCategory {
  _id: string;
  id: string;
  name: string;
  slug: string;
  description?: string;
  sortOrder: number;
  image: { url: string; thumbUrl: string; alt: string; width?: number; height?: number } | null;
  productCount: number; // published products in this category
}

function publicImage(image: CategoryDocument['image']): PublicCategory['image'] {
  if (!image?.url) return null;
  return { url: image.url, thumbUrl: image.thumbUrl ?? image.url, alt: image.alt, width: image.width, height: image.height };
}

function toPublic(category: CategoryDocument, counts: Map<string, number>): PublicCategory {
  return {
    _id: category.id,
    id: category.id,
    name: category.name,
    slug: category.slug,
    description: category.description,
    sortOrder: category.sortOrder,
    image: publicImage(category.image),
    productCount: counts.get(category.id) ?? 0,
  };
}

async function publishedCounts(): Promise<Map<string, number>> {
  const rows = await Product.aggregate<{ _id: unknown; count: number }>([
    { $match: { status: 'published' } },
    { $group: { _id: '$category', count: { $sum: 1 } } },
  ]);
  return new Map(rows.map((row) => [String(row._id), row.count]));
}

const PUBLIC_FIELDS = 'name slug description image sortOrder';

// Case-insensitive comparison, so "Dry Fruits" and "dry fruits" count as the same name.
const CASE_INSENSITIVE = { locale: 'en', strength: 2 } as const;

// ── Helpers ───────────────────────────────────────────

async function findCategoryOrThrow(id: string): Promise<CategoryDocument> {
  if (!isValidObjectId(id)) {
    throw new AppError('Category not found', 404);
  }
  const category = await Category.findById(id);
  if (!category) {
    throw new AppError('Category not found', 404);
  }
  return category;
}

async function assertNameAvailable(name: string, excludeId?: string): Promise<void> {
  const existing = await Category.findOne({ name }).collation(CASE_INSENSITIVE);
  if (existing && existing.id !== excludeId) {
    throw new AppError(`A category named "${existing.name}" already exists`, 409);
  }
}

async function assertSlugAvailable(slug: string, excludeId?: string): Promise<void> {
  const existing = await Category.findOne({ slug });
  if (existing && existing.id !== excludeId) {
    throw new AppError(`The URL slug "${slug}" is already used by "${existing.name}"`, 409);
  }
}

// ── Public (customers) ────────────────────────────────

export async function listPublicCategories(): Promise<PublicCategory[]> {
  const [categories, counts] = await Promise.all([
    Category.find({ status: 'active' }).select(PUBLIC_FIELDS).sort({ sortOrder: 1, name: 1 }),
    publishedCounts(),
  ]);
  return categories.map((category) => toPublic(category, counts));
}

export async function getPublicCategoryBySlug(slug: string): Promise<PublicCategory> {
  const category = await Category.findOne({ slug, status: 'active' }).select(PUBLIC_FIELDS);
  if (!category) {
    throw new AppError('Category not found', 404);
  }
  const count = await Product.countDocuments({ category: category._id, status: 'published' });
  return toPublic(category, new Map([[category.id, count]]));
}

// ── Admin ─────────────────────────────────────────────

export async function listAdminCategories(status?: CategoryStatus): Promise<CategoryDocument[]> {
  const filter = status ? { status } : {};
  return Category.find(filter).sort({ sortOrder: 1, name: 1 });
}

export async function getCategoryById(id: string): Promise<CategoryDocument> {
  return findCategoryOrThrow(id);
}

export async function createCategory(
  input: CreateCategoryInput,
  actor: ActorContext
): Promise<CategoryDocument> {
  const slug = input.slug ?? slugify(input.name);
  if (!slug) {
    throw new AppError('Could not create a URL slug from this name. Please provide a slug.', 400);
  }

  await assertNameAvailable(input.name);
  await assertSlugAvailable(slug);

  const category = await Category.create({ ...input, slug });

  await recordAudit({
    admin: actor.adminId,
    action: 'category.create',
    entityType: 'Category',
    entityId: category.id,
    after: { name: category.name, slug: category.slug, status: category.status },
    ip: actor.ip,
  });

  return category;
}

export async function updateCategory(
  id: string,
  input: UpdateCategoryInput,
  actor: ActorContext
): Promise<CategoryDocument> {
  const category = await findCategoryOrThrow(id);

  const { before, after, hasChanges } = diffChanges(category.toObject(), input);
  if (!hasChanges) {
    return category;
  }

  if (after.name !== undefined) {
    await assertNameAvailable(input.name as string, category.id);
  }
  if (after.slug !== undefined) {
    await assertSlugAvailable(input.slug as string, category.id);
  }

  category.set(after);
  await category.save();

  await recordAudit({
    admin: actor.adminId,
    action: 'category.update',
    entityType: 'Category',
    entityId: category.id,
    before,
    after,
    ip: actor.ip,
  });

  return category;
}

export async function changeCategoryStatus(
  id: string,
  status: CategoryStatus,
  actor: ActorContext
): Promise<CategoryDocument> {
  const category = await findCategoryOrThrow(id);

  if (category.status === status) {
    return category;
  }
   if (status !== 'active') {
    const publishedCount = await Product.countDocuments({ category: category._id, status: 'published' });
    if (publishedCount > 0) {
      throw new AppError(
        `"${category.name}" has ${publishedCount} published product(s). Unpublish them or move them to another category first.`,
        400
      );
    }
  }

  const previousStatus = category.status;
  category.status = status;
  await category.save();

  await recordAudit({
    admin: actor.adminId,
    action: 'category.status_change',
    entityType: 'Category',
    entityId: category.id,
    before: { status: previousStatus },
    after: { status },
    ip: actor.ip,
  });

  return category;
}

// ── Category photo (one per category) ─────────────────

export async function setCategoryImage(id: string, file: Express.Multer.File | undefined, alt: string, actor: ActorContext) {
  const bytes = assertPhoto(file);
  const category = await findCategoryOrThrow(id);
  if (category.status === 'archived') throw new AppError('A photo cannot be added to an archived category', 409);
  const old = category.image?.publicId;

  const stored = await uploadImage(bytes, { folder: `categories/${category.id}` });
  const image = { url: stored.url, thumbUrl: stored.thumbUrl, publicId: stored.publicId, alt, width: stored.width, height: stored.height };
  await Category.updateOne({ _id: category._id }, { $set: { image } });
  if (old) await deleteImage(old); // the old photo is no longer used

  await recordAudit({
    admin: actor.adminId,
    action: 'category.image_set',
    entityType: 'Category',
    entityId: category.id,
    before: { publicId: old },
    after: { publicId: stored.publicId, alt, width: stored.width, height: stored.height },
    ip: actor.ip,
  });
  return {
    image: { url: image.url, thumbUrl: image.thumbUrl, alt, width: image.width, height: image.height },
    note: stored.width < 600 ? 'This photo is small (under 600 px wide) and may look blurry on large screens.' : undefined,
  };
}

export async function removeCategoryImage(id: string, actor: ActorContext) {
  const category = await findCategoryOrThrow(id);
  const old = category.image;
  if (!old?.publicId) throw new AppError('This category has no photo to remove', 404);

  await Category.updateOne({ _id: category._id }, { $unset: { image: '' } });
  await deleteImage(old.publicId);
  await recordAudit({ admin: actor.adminId, action: 'category.image_remove', entityType: 'Category', entityId: category.id, before: { publicId: old.publicId, alt: old.alt }, ip: actor.ip });
  return { image: null };
}
