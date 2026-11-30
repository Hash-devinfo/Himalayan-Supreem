import type { Request, Response } from 'express';
import { actorFrom } from '../../middleware/requireAdmin.js';
import { parseOrThrow } from '../../middleware/validate.js';
import * as certificateService from './certificate.service.js';
import {
  listCertificatesQuerySchema,
  type CertificateLinksInput,
  type CertificateStatusInput,
  type CreateCertificateInput,
  type UpdateCertificateInput,
} from './certificate.validation.js';

type IdParams = { id: string };

// The picture is sent by our server: no file name, no download prompt, never stored by the browser
function sendCertificateImage(res: Response, image: { data: Buffer; contentType: string }): void {
  res.setHeader('Content-Type', image.contentType);
  res.setHeader('Content-Disposition', 'inline');
  res.setHeader('Cache-Control', 'private, no-store, max-age=0');
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin'); // the storefront may be on another domain
  res.setHeader('X-Robots-Tag', 'noindex, noimageindex');
  res.send(image.data);
}

// ── Admin ─────────────────────────────────────────────

export async function list(req: Request, res: Response): Promise<void> {
  const query = parseOrThrow(listCertificatesQuerySchema, req.query);
  res.json({ success: true, ...(await certificateService.listCertificates(query)) });
}

export async function alerts(_req: Request, res: Response): Promise<void> {
  res.json({ success: true, ...(await certificateService.certificateAlerts()) });
}

export async function getOne(req: Request<IdParams>, res: Response): Promise<void> {
  res.json({ success: true, ...(await certificateService.getCertificate(req.params.id)) });
}

export async function create(req: Request, res: Response): Promise<void> {
  res.status(201).json({ success: true, ...(await certificateService.createCertificate(req.body as CreateCertificateInput, actorFrom(req))) });
}

export async function update(req: Request<IdParams>, res: Response): Promise<void> {
  res.json({ success: true, ...(await certificateService.updateCertificate(req.params.id, req.body as UpdateCertificateInput, actorFrom(req))) });
}

export async function changeStatus(req: Request<IdParams>, res: Response): Promise<void> {
  res.json({ success: true, ...(await certificateService.changeCertificateStatus(req.params.id, req.body as CertificateStatusInput, actorFrom(req))) });
}

// multipart/form-data: "image" (the file)
export async function setImage(req: Request<IdParams>, res: Response): Promise<void> {
  res.json({ success: true, ...(await certificateService.setCertificateImage(req.params.id, req.file, actorFrom(req))) });
}

export async function setLinks(req: Request<IdParams>, res: Response): Promise<void> {
  res.json({ success: true, ...(await certificateService.setCertificateLinks(req.params.id, req.body as CertificateLinksInput, actorFrom(req))) });
}

export async function preview(req: Request<IdParams>, res: Response): Promise<void> {
  sendCertificateImage(res, await certificateService.adminPreview(req.params.id));
}

// ── Public ────────────────────────────────────────────

export async function viewLink(req: Request<IdParams>, res: Response): Promise<void> {
  res.json({ success: true, ...(await certificateService.publicViewLink(req.params.id)) });
}

export async function view(req: Request<IdParams>, res: Response): Promise<void> {
  sendCertificateImage(res, await certificateService.publicViewImage(req.params.id, req.query.exp, req.query.sig));
}
