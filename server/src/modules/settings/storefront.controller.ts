import type { Request, Response } from 'express';
import { actorFrom } from '../../middleware/requireAdmin.js';
import { parseOrThrow } from '../../middleware/validate.js';
import { uploadImageFieldsSchema } from '../media/image.validation.js';
import * as storefrontService from './storefront.service.js';
import type { UpdateStorefrontInput } from './storefront.validation.js';

// Admin: GET /api/admin/settings/storefront
export async function get(_req: Request, res: Response): Promise<void> {
  res.json({ success: true, storefront: await storefrontService.getStorefront() });
}

// Admin: PATCH /api/admin/settings/storefront
export async function update(req: Request, res: Response): Promise<void> {
  const storefront = await storefrontService.updateStorefront(req.body as UpdateStorefrontInput, actorFrom(req));
  res.json({ success: true, storefront });
}

// Admin: POST /api/admin/settings/storefront/hero-image (multipart: "image" + "alt")
export async function uploadHeroImage(req: Request, res: Response): Promise<void> {
  const { alt } = parseOrThrow(uploadImageFieldsSchema, req.body ?? {});
  res.status(201).json({ success: true, ...(await storefrontService.setHeroImage(req.file, alt, actorFrom(req))) });
}

// Admin: DELETE /api/admin/settings/storefront/hero-image
export async function removeHeroImage(req: Request, res: Response): Promise<void> {
  res.json({ success: true, ...(await storefrontService.removeHeroImage(actorFrom(req))) });
}

// Public: GET /api/store/home
export async function home(_req: Request, res: Response): Promise<void> {
  res.json({ success: true, home: await storefrontService.publicHome() });
}
