import mongoose, { type Types } from "mongoose";
import Product from "../../models/Product.js";
import Variant from "../../models/Variant.js";
import Category from "../../models/Category.js";
import type { SizeUnit } from "../../constants/enums.js";
import AppError from "../../utils/AppError.js";
import type { PaginatedResult } from "./product.service.js";
import type { ListProductsPublicQuery } from "./product.validation.js";
import Batch from "../../models/Batch.js";
import { formatPktDate } from "../../utils/dates.js";
import { sellableExpiryCutoff } from "../inventory/expiry.js";
import {
  bestSale,
  liveSaleRules,
  type PublicSale,
} from "../promotions/salePrice.js";
import { publicCertificatesForProduct } from "../certificates/certificate.service.js";
import Order from "../../models/Order.js";
import { inventoryRules } from "../settings/inventoryRules.js";
import { addDays } from "../../utils/dates.js";
import type { PublicSort } from "./product.validation.js";

// ── Public shapes: exactly what customers are allowed to see ──

export interface PublicProductCard {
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

// "low" = at or below the size's low-stock level (no exact counts are shown to customers)
export type StockState = "in_stock" | "low" | "out_of_stock";

export interface PublicVariant {
  id: string;
  sku: string;
  label: string;
  sizeValue: number;
  sizeUnit: SizeUnit;
  price: number;
  inStock: boolean;
}

export interface PublicProductDetail extends Omit<
  PublicProductCard,
  "image" | "sale"
> {
  description?: string;
    images: { url: string; thumbUrl: string; alt: string; width?: number; height?: number }[];
  ingredients?: string;
  allergens?: string;
  storageInstructions?: string;
  usageDirections?: string;
  origin?: string;
  claims: string[];
  seo?: { title?: string; description?: string };
  variants: PublicVariant[];
  stockState: StockState; // the best state among the sizes
  sale?: PublicSale;
  // View-only certificates (Phase 21): each viewUrl works for a few minutes
  certificates: Awaited<ReturnType<typeof publicCertificatesForProduct>>;
}

export interface SizeOption {
  value: string; // for the URL: "250-g"
  label: string; // for people: "250 g"
}
export interface PublicVariant {
  id: string;
  sku: string;
  label: string;
  sizeValue: number;
  sizeUnit: SizeUnit;
  price: number;
  salePrice?: number;
  inStock: boolean;
  stockState: StockState;
  // Earliest-expiring batch that can still be sold (shown on the product page)
  batch?: PublicBatchInfo;
}

export interface PublicBatchInfo {
  batchNumber: string;
  expiryDate: string; // YYYY-MM-DD (Pakistan)
  origin?: string;
}

const CARD_FIELDS =
  "name slug shortDescription images category minPrice maxPrice inStock ratingAvg ratingCount featured";

type PopulatedCategory =
  | { name: string; slug: string }
  | Types.ObjectId
  | null
  | undefined;

function categoryIdOf(
  category: PopulatedCategory | { _id: Types.ObjectId },
): string | undefined {
  if (!category) return undefined;
  if (typeof category === "object" && "_id" in category)
    return String(category._id);
  return String(category);
}

function categoryInfo(
  category: PopulatedCategory,
): { name: string; slug: string } | undefined {
  if (category && typeof category === "object" && "slug" in category) {
    return { name: category.name, slug: category.slug };
  }
  return undefined;
}

// ── Product cards (list, home page, related products) ──

type SaleRules = Awaited<ReturnType<typeof liveSaleRules>>;
type CardDoc = {
  _id: Types.ObjectId;
  name: string;
  slug: string;
  shortDescription?: string;
  images: { url: string; thumbUrl?: string; alt: string }[];
  category: unknown;
  minPrice?: number;
  maxPrice?: number;
  inStock: boolean;
  ratingAvg: number;
  ratingCount: number;
  featured?: boolean;
};

function toCard(doc: CardDoc, saleRules: SaleRules): PublicProductCard {
  const firstImage = doc.images[0];
  const categoryId = categoryIdOf(doc.category as PopulatedCategory);
  const low = doc.minPrice !== undefined ? bestSale(saleRules, doc._id, categoryId, doc.minPrice) : undefined;
  const high = doc.maxPrice !== undefined ? bestSale(saleRules, doc._id, categoryId, doc.maxPrice) : undefined;
  return {
    id: doc._id.toString(),
    name: doc.name,
    slug: doc.slug,
    shortDescription: doc.shortDescription,
    image: firstImage ? { url: firstImage.thumbUrl ?? firstImage.url, alt: firstImage.alt } : undefined,
    category: categoryInfo(doc.category as PopulatedCategory),
    minPrice: doc.minPrice,
    maxPrice: doc.maxPrice,
    inStock: doc.inStock,
    ratingAvg: doc.ratingAvg,
    ratingCount: doc.ratingCount,
    featured: doc.featured ?? false,
    sale: low && high ? { ...low.sale, minSalePrice: low.salePrice, maxSalePrice: high.salePrice } : undefined,
  };
}

// Loads full cards for these product ids, keeping the given order
async function cardsInOrder(ids: Types.ObjectId[], saleRules: SaleRules): Promise<PublicProductCard[]> {
  if (ids.length === 0) return [];
  const byIds: Record<string, unknown> = { _id: mongoose.trusted({ $in: ids }) };
  const docs = await Product.find(byIds)
    .select(CARD_FIELDS)
    .populate("category", "name slug")
    .lean();
  const byId = new Map(docs.map((doc) => [doc._id.toString(), doc]));
  return ids
    .map((id) => byId.get(id.toString()))
    .filter((doc): doc is NonNullable<typeof doc> => Boolean(doc))
    .map((doc) => toCard(doc as unknown as CardDoc, saleRules));
}

// Units delivered per product in the last 90 days (for "best selling")
export const BEST_SELLING_DAYS = 90;
const DELIVERED_STATUSES = ["delivered", "refund_pending", "refunded"];

async function deliveredUnitsByProduct(): Promise<Map<string, number>> {
  const since = addDays(new Date(), -BEST_SELLING_DAYS);
  const rows = await Order.aggregate<{ _id: Types.ObjectId; units: number }>([
    { $match: { status: { $in: DELIVERED_STATUSES }, "fulfillment.deliveredAt": { $gte: since } } },
    { $unwind: "$items" },
    { $group: { _id: "$items.product", units: { $sum: "$items.qty" } } },
  ]);
  return new Map(rows.map((row) => [row._id.toString(), row.units]));
}

// ── List with search, filters, sorting and pages ──────
// The store has a small catalogue, so the matching products are sorted in memory. This lets
// the price filter and price sorts use the sale price when a promotion applies, the same price
// the customer sees on the card.

interface Candidate {
  _id: Types.ObjectId;
  name: string;
  createdAt: Date;
  featured: boolean;
  ratingAvg: number;
  ratingCount: number;
  low?: number; // cheapest size, after any sale
  high?: number; // dearest size, after any sale
  score: number; // text-search relevance
  units: number; // delivered in the last 90 days
}

const byName = (a: Candidate, b: Candidate) => a.name.localeCompare(b.name) || a._id.toString().localeCompare(b._id.toString());
const newestFirst = (a: Candidate, b: Candidate) => b.createdAt.getTime() - a.createdAt.getTime();

const COMPARE: Record<PublicSort, (a: Candidate, b: Candidate) => number> = {
  relevance: (a, b) => b.score - a.score || byName(a, b),
  featured: (a, b) => Number(b.featured) - Number(a.featured) || newestFirst(a, b) || byName(a, b),
  newest: (a, b) => newestFirst(a, b) || byName(a, b),
  price_asc: (a, b) => (a.low ?? Infinity) - (b.low ?? Infinity) || byName(a, b),
  price_desc: (a, b) => (b.high ?? -Infinity) - (a.high ?? -Infinity) || byName(a, b),
  best_selling: (a, b) => b.units - a.units || b.ratingCount - a.ratingCount || newestFirst(a, b) || byName(a, b),
  top_rated: (a, b) => b.ratingAvg - a.ratingAvg || b.ratingCount - a.ratingCount || byName(a, b),
  name: byName,
};

export async function listPublicProducts(
  query: ListProductsPublicQuery,
): Promise<PaginatedResult<PublicProductCard>> {
  const { category, search, minPrice, maxPrice, size, inStock, featured, page, limit } = query;

  const filter: Record<string, unknown> = { status: "published" };

  if (category) {
    const found = await Category.findOne({ slug: category, status: "active" }).select("_id");
    if (!found) {
      throw new AppError("Category not found", 404);
    }
    filter.category = found._id;
  }
  if (search) {
    filter.$text = mongoose.trusted({ $search: search });
  }
  if (inStock === true) {
    filter.inStock = true;
  }
  if (featured === true) {
    filter.featured = true;
  }
  if (size) {
    const [valueText, unit] = size.split("-");
    const sizeFilter: Record<string, unknown> = { status: "active", sizeValue: Number(valueText), sizeUnit: unit };
    const productIds = await Variant.distinct("product", sizeFilter);
    filter._id = mongoose.trusted({ $in: productIds });
  }

  const sortKey: PublicSort = query.sort ?? (search ? "relevance" : "newest");

  let findQuery = Product.find(filter).select("_id name category createdAt featured ratingAvg ratingCount minPrice maxPrice");
  if (search) {
    findQuery = findQuery.select({ score: { $meta: "textScore" } });
  }
  const [docs, saleRules, units] = await Promise.all([
    findQuery.lean<(CardDoc & { createdAt: Date; score?: number })[]>(),
    liveSaleRules(),
    sortKey === "best_selling" ? deliveredUnitsByProduct() : Promise.resolve(new Map<string, number>()),
  ]);

  let candidates: Candidate[] = docs.map((doc) => {
    const categoryId = categoryIdOf(doc.category as PopulatedCategory);
    const effective = (price: number | undefined) =>
      price === undefined ? undefined : (bestSale(saleRules, doc._id, categoryId, price)?.salePrice ?? price);
    return {
      _id: doc._id,
      name: doc.name,
      createdAt: doc.createdAt,
      featured: doc.featured ?? false,
      ratingAvg: doc.ratingAvg,
      ratingCount: doc.ratingCount,
      low: effective(doc.minPrice),
      high: effective(doc.maxPrice),
      score: doc.score ?? 0,
      units: units.get(doc._id.toString()) ?? 0,
    };
  });

  // A product matches if any of its sizes falls inside the price range (after any sale)
  if (maxPrice !== undefined) candidates = candidates.filter((c) => c.low !== undefined && c.low <= maxPrice);
  if (minPrice !== undefined) candidates = candidates.filter((c) => c.high !== undefined && c.high >= minPrice);

  candidates.sort(COMPARE[sortKey === "relevance" && !search ? "newest" : sortKey]);

  const total = candidates.length;
  const pageIds = candidates.slice((page - 1) * limit, page * limit).map((c) => c._id);
  const items = await cardsInOrder(pageIds, saleRules);

  return { items, page, limit, total, totalPages: Math.ceil(total / limit) };
}

// ── Related products ──────────────────────────────────
// Other published, in-stock products from the same category; topped up from other categories.

export async function relatedProducts(slug: string, limit: number): Promise<PublicProductCard[]> {
  const product = await Product.findOne({ slug, status: "published" }).select("_id category").lean();
  if (!product) {
    throw new AppError("Product not found", 404);
  }

  const order = { featured: -1 as const, ratingAvg: -1 as const, createdAt: -1 as const };
  const others: Record<string, unknown> = { status: "published", inStock: true, _id: mongoose.trusted({ $ne: product._id }) };
  const same: Record<string, unknown> = { ...others, category: product.category };
  const elsewhere: Record<string, unknown> = { ...others, category: mongoose.trusted({ $ne: product.category }) };

  const sameCategory = await Product.find(same).select("_id").sort(order).limit(limit).lean<{ _id: Types.ObjectId }[]>();
  let ids = sameCategory.map((doc) => doc._id);
  if (ids.length < limit) {
    const fill = await Product.find(elsewhere)
      .select("_id")
      .sort(order)
      .limit(limit - ids.length)
      .lean<{ _id: Types.ObjectId }[]>();
    ids = [...ids, ...fill.map((doc) => doc._id)];
  }
  return cardsInOrder(ids, await liveSaleRules());
}

function bestStockState(states: StockState[]): StockState {
  if (states.includes("in_stock")) return "in_stock";
  if (states.includes("low")) return "low";
  return "out_of_stock";
}

function stockStateOf(availableQty: number, lowStockThreshold: number | undefined): StockState {
  if (availableQty <= 0) return "out_of_stock";
  const threshold = lowStockThreshold ?? inventoryRules().defaultLowStockThreshold;
  return availableQty <= threshold ? "low" : "in_stock";
}

// ── One product page ──────────────────────────────────
// For each size, the batch a customer would most likely receive:
// the sellable batch that expires first (first-expiry, first-out).
async function earliestSellableBatches(
  variantIds: Types.ObjectId[],
): Promise<Map<string, PublicBatchInfo>> {
  const result = new Map<string, PublicBatchInfo>();
  if (variantIds.length === 0) return result;

  const filter: Record<string, unknown> = {
    variant: mongoose.trusted({ $in: variantIds }),
    status: "active",
    quantityRemaining: mongoose.trusted({ $gt: 0 }),
    expiryDate: mongoose.trusted({ $gt: sellableExpiryCutoff() }),
  };

  const batches = await Batch.find(filter)
    .select("variant batchNumber expiryDate origin")
    .sort({ expiryDate: 1 })
    .lean();

  for (const batch of batches) {
    const key = batch.variant.toString();
    if (!result.has(key)) {
      result.set(key, {
        batchNumber: batch.batchNumber,
        expiryDate: formatPktDate(batch.expiryDate),
        origin: batch.origin,
      });
    }
  }

  return result;
}

export async function getPublicProductBySlug(
  slug: string,
): Promise<PublicProductDetail> {
  const product = await Product.findOne({ slug, status: "published" })
    .populate("category", "name slug")
    .lean();

  if (!product) {
    throw new AppError("Product not found", 404);
  }

  const variants = await Variant.find({
    product: product._id,
    status: "active",
  })
    .sort({ sortOrder: 1, sizeValue: 1 })
    .lean();

  const batchByVariant = await earliestSellableBatches(
    variants.map((variant) => variant._id),
  );
  const saleRules = await liveSaleRules();
  const categoryId = categoryIdOf(product.category as PopulatedCategory);
  const saleByVariant = new Map(
    variants.map((variant) => [
      variant._id.toString(),
      bestSale(saleRules, product._id, categoryId, variant.price),
    ]),
  );
  const firstSale = [...saleByVariant.values()].find(Boolean);
  const certificates = await publicCertificatesForProduct(product._id, product.certificates);
  return {
    id: product._id.toString(),
    name: product.name,
    slug: product.slug,
    category: categoryInfo(product.category as PopulatedCategory),
    shortDescription: product.shortDescription,
    description: product.description,
    images: product.images.map((image) => ({
      url: image.url,
      thumbUrl: image.thumbUrl ?? image.url,
      alt: image.alt,
      width: image.width,
      height: image.height,
    })),
    ingredients: product.ingredients,
    allergens: product.allergens,
    storageInstructions: product.storageInstructions,
    usageDirections: product.usageDirections,
    origin: product.origin,
    claims: product.claims,
    seo: product.seo,
    minPrice: product.minPrice,
    maxPrice: product.maxPrice,
    inStock: product.inStock,
    ratingAvg: product.ratingAvg,
    ratingCount: product.ratingCount,
    featured: product.featured ?? false,
    variants: variants.map((variant) => ({
      id: variant._id.toString(),
      sku: variant.sku,
      label: variant.label,
      sizeValue: variant.sizeValue,
      sizeUnit: variant.sizeUnit,
      price: variant.price,
      salePrice: saleByVariant.get(variant._id.toString())?.salePrice,
      inStock: variant.availableQty > 0,
      stockState: stockStateOf(variant.availableQty, variant.lowStockThreshold),
      batch: batchByVariant.get(variant._id.toString()),
    })),
    stockState: bestStockState(variants.map((v) => stockStateOf(v.availableQty, v.lowStockThreshold))),
    sale: firstSale?.sale,
    certificates,
  };
}

// ── Options for the filter panel ──────────────────────

export async function getPublicFilterOptions(): Promise<{
  sizes: SizeOption[];
  priceRange: { min: number; max: number } | null;
}> {
  const publishedIds = await Product.distinct("_id", { status: "published" });

  const variantFilter: Record<string, unknown> = {
    product: mongoose.trusted({ $in: publishedIds }),
    status: "active",
  };
  const variants = await Variant.find(variantFilter)
    .select("sizeValue sizeUnit price")
    .sort({ sizeUnit: 1, sizeValue: 1 })
    .lean();

  const seen = new Set<string>();
  const sizes: SizeOption[] = [];
  for (const variant of variants) {
    const value = `${variant.sizeValue}-${variant.sizeUnit}`;
    if (!seen.has(value)) {
      seen.add(value);
      sizes.push({ value, label: `${variant.sizeValue} ${variant.sizeUnit}` });
    }
  }

  const prices = variants.map((variant) => variant.price);
  const priceRange =
    prices.length > 0
      ? { min: Math.min(...prices), max: Math.max(...prices) }
      : null;

  return { sizes, priceRange };
}
