import type { Request, Response } from 'express';
import * as publicService from './product.public.service.js';
import { parseOrThrow } from '../../middleware/validate.js';
import { listProductsPublicQuerySchema, relatedProductsQuerySchema } from './product.validation.js';
import { track } from '../analytics/analytics.service.js';


type SlugParams = { slug: string };

export async function list(req: Request, res: Response): Promise<void> {
  const query = parseOrThrow(listProductsPublicQuerySchema, req.query);
  const result = await publicService.listPublicProducts(query);
    // What customers search for, and whether they found anything (only searches, not plain browsing)
  if (query.search) track(req, { type: 'search', searchQuery: query.search, resultCount: result.total });
  res.json({ success: true, ...result });
}

export async function filters(_req: Request, res: Response): Promise<void> {
  const options = await publicService.getPublicFilterOptions();
  res.json({ success: true, ...options });
}

export async function getBySlug(req: Request<SlugParams>, res: Response): Promise<void> {
  const product = await publicService.getPublicProductBySlug(req.params.slug);
    track(req, { type: 'product_view', product: product.id });
  res.json({ success: true, product });
}

// GET /api/products/:slug/related?limit=4
export async function related(req: Request<SlugParams>, res: Response): Promise<void> {
  const { limit } = parseOrThrow(relatedProductsQuerySchema, req.query);
  const items = await publicService.relatedProducts(req.params.slug, limit);
  res.json({ success: true, items });
}
