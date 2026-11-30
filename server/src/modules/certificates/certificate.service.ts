import mongoose, { isValidObjectId, type Types } from 'mongoose';
import {
  CERTIFICATE_ALERT_DAYS,
  CERTIFICATE_VIEW_WIDTH,
  CERTIFICATE_WATERMARK,
} from '../../constants/certificates.js';
import Batch from '../../models/Batch.js';
import Certificate, { type CertificateDocument, type ICertificate } from '../../models/Certificate.js';
import Product from '../../models/Product.js';
import { deletePrivateImage, fetchWatermarkedImage, uploadPrivateImage } from '../../providers/storage/cloudinary.js';
import AppError from '../../utils/AppError.js';
import { addDays, formatPktDate, startOfTodayPkt } from '../../utils/dates.js';
import { diffChanges } from '../../utils/diffChanges.js';
import { recordAudit, type ActorContext } from '../audit/audit.service.js';
import { assertPhoto } from '../media/imageFile.js';
import { certificateViewLink, isValidViewLink } from './certificateLink.js';
import type {
  CertificateLinksInput,
  CertificateStatusInput,
  CreateCertificateInput,
  ListCertificatesQuery,
  UpdateCertificateInput,
} from './certificate.validation.js';

// Phase 21: certificates. Customers see only "shown" certificates: active, with an image, and
// not past their expiry date. They are linked to products (Product.certificates) or to batches
// (Batch.certificate); a batch's certificate shows while that batch still has stock.

export type CertificateState = 'shown' | 'no_image' | 'expired' | 'archived';

type CertificateLike = Pick<ICertificate, 'status' | 'image' | 'expiryDate'>;

export function certificateState(c: CertificateLike, today = startOfTodayPkt()): CertificateState {
  if (c.status === 'archived') return 'archived';
  if (c.expiryDate && c.expiryDate < today) return 'expired';
  if (!c.image) return 'no_image';
  return 'shown';
}

function isExpiringSoon(c: CertificateLike, today = startOfTodayPkt()): boolean {
  return certificateState(c, today) === 'shown' && !!c.expiryDate && c.expiryDate <= addDays(today, CERTIFICATE_ALERT_DAYS);
}

async function findOrThrow(id: string): Promise<CertificateDocument> {
  if (!isValidObjectId(id)) throw new AppError('Certificate not found', 404);
  const certificate = await Certificate.findById(id);
  if (!certificate) throw new AppError('Certificate not found', 404);
  return certificate;
}

const day = (date?: Date | null) => (date ? formatPktDate(date) : null);

// What the admin sees
async function adminView(c: CertificateDocument | (ICertificate & { _id: Types.ObjectId })) {
  const id = c._id;
  const [products, batches] = await Promise.all([
    Product.find({ certificates: id }).select('name slug status').sort({ name: 1 }).lean(),
    Batch.find({ certificate: id }).select('batchNumber product variant expiryDate quantityRemaining status').sort({ expiryDate: 1 }).lean(),
  ]);
  return {
    id: String(id),
    title: c.title,
    issuer: c.issuer,
    certificateNumber: c.certificateNumber,
    issueDate: day(c.issueDate),
    expiryDate: day(c.expiryDate),
    notes: c.notes,
    status: c.status,
    state: certificateState(c),
    expiringSoon: isExpiringSoon(c),
    hasImage: Boolean(c.image),
    image: c.image ? { width: c.image.width, height: c.image.height, bytes: c.image.bytes, uploadedAt: c.image.uploadedAt } : null,
    products: products.map((p) => ({ id: String(p._id), name: p.name, slug: p.slug, status: p.status })),
    batches: batches.map((b) => ({
      id: String(b._id),
      batchNumber: b.batchNumber,
      product: String(b.product),
      variant: String(b.variant),
      expiryDate: day(b.expiryDate),
      quantityRemaining: b.quantityRemaining,
      status: b.status,
    })),
    createdAt: c.createdAt,
    updatedAt: c.updatedAt,
  };
}

// ── Admin ─────────────────────────────────────────────

export async function createCertificate(input: CreateCertificateInput, actor: ActorContext) {
  const certificate = await Certificate.create({ ...input, issueDate: input.issueDate ?? undefined, expiryDate: input.expiryDate ?? undefined, createdBy: actor.adminId });
  await recordAudit({
    admin: actor.adminId,
    action: 'certificate.create',
    entityType: 'Certificate',
    entityId: certificate.id,
    after: { title: certificate.title, issuer: certificate.issuer, expiryDate: day(certificate.expiryDate) },
    ip: actor.ip,
  });
  return { certificate: await adminView(certificate) };
}

export async function updateCertificate(id: string, input: UpdateCertificateInput, actor: ActorContext) {
  const certificate = await findOrThrow(id);
  const issueDate = input.issueDate === undefined ? certificate.issueDate : (input.issueDate ?? undefined);
  const expiryDate = input.expiryDate === undefined ? certificate.expiryDate : (input.expiryDate ?? undefined);
  if (issueDate && expiryDate && expiryDate <= issueDate) throw new AppError('Expiry date must be after the issue date', 400);

  const { before, after, hasChanges } = diffChanges(certificate.toObject(), input);
  if (!hasChanges) return { certificate: await adminView(certificate) };
  for (const record of [before, after]) {
    for (const key of ['issueDate', 'expiryDate'] as const) {
      if (record[key] instanceof Date) record[key] = formatPktDate(record[key] as Date);
    }
  }

  for (const [key, value] of Object.entries(input)) certificate.set(key, value ?? undefined);
  await certificate.save();
  await recordAudit({ admin: actor.adminId, action: 'certificate.update', entityType: 'Certificate', entityId: certificate.id, before, after, ip: actor.ip });
  return { certificate: await adminView(certificate) };
}

export async function changeCertificateStatus(id: string, input: CertificateStatusInput, actor: ActorContext) {
  const certificate = await findOrThrow(id);
  if (certificate.status === input.status) throw new AppError(`This certificate is already ${input.status}`, 409);
  const before = certificate.status;
  certificate.status = input.status;
  await certificate.save();
  await recordAudit({
    admin: actor.adminId,
    action: input.status === 'archived' ? 'certificate.archive' : 'certificate.restore',
    entityType: 'Certificate',
    entityId: certificate.id,
    before: { status: before },
    after: { status: input.status },
    ip: actor.ip,
  });
  return { certificate: await adminView(certificate) };
}

// multipart/form-data with the field "image"; replaces the old image (which is then deleted)
export async function setCertificateImage(id: string, file: Express.Multer.File | undefined, actor: ActorContext) {
  const certificate = await findOrThrow(id);
  const bytes = assertPhoto(file);
  const stored = await uploadPrivateImage(bytes, { folder: 'certificates' });
  const old = certificate.image?.publicId;

  certificate.image = { ...stored, uploadedAt: new Date() };
  try {
    await certificate.save();
  } catch (error) {
    await deletePrivateImage(stored.publicId); // do not leave an unused file behind
    throw error;
  }
  if (old) await deletePrivateImage(old);

  await recordAudit({
    admin: actor.adminId,
    action: old ? 'certificate.image_replace' : 'certificate.image_set',
    entityType: 'Certificate',
    entityId: certificate.id,
    after: { width: stored.width, height: stored.height, bytes: stored.bytes },
    ip: actor.ip,
  });
  return { certificate: await adminView(certificate) };
}

// Replaces the products and/or batches this certificate covers
export async function setCertificateLinks(id: string, input: CertificateLinksInput, actor: ActorContext) {
  const certificate = await findOrThrow(id);
  const productIds = input.productIds ? [...new Set(input.productIds)] : undefined;
  const batchIds = input.batchIds ? [...new Set(input.batchIds)] : undefined;

  if (productIds?.length) {
    const found = await Product.countDocuments({ _id: mongoose.trusted({ $in: productIds }) });
    if (found !== productIds.length) throw new AppError('One or more products were not found', 404);
  }
  if (batchIds?.length) {
    const found = await Batch.countDocuments({ _id: mongoose.trusted({ $in: batchIds }) });
    if (found !== batchIds.length) throw new AppError('One or more batches were not found', 404);
  }

  const before = await adminView(certificate);
  await mongoose.connection.transaction(async (session) => {
    if (productIds) {
      await Product.updateMany({ certificates: certificate._id, _id: mongoose.trusted({ $nin: productIds }) }, { $pull: { certificates: certificate._id } }, { session });
      await Product.updateMany({ _id: mongoose.trusted({ $in: productIds }) }, { $addToSet: { certificates: certificate._id } }, { session });
    }
    if (batchIds) {
      await Batch.updateMany({ certificate: certificate._id, _id: mongoose.trusted({ $nin: batchIds }) }, { $unset: { certificate: '' } }, { session });
      // A batch has one certificate: linking it here replaces any other one
      await Batch.updateMany({ _id: mongoose.trusted({ $in: batchIds }) }, { $set: { certificate: certificate._id } }, { session });
    }
    await recordAudit(
      {
        admin: actor.adminId,
        action: 'certificate.links',
        entityType: 'Certificate',
        entityId: certificate.id,
        before: { products: before.products.map((p) => p.name), batches: before.batches.map((b) => b.batchNumber) },
        after: { productIds: productIds ?? 'unchanged', batchIds: batchIds ?? 'unchanged' },
        ip: actor.ip,
      },
      session
    );
  });
  return { certificate: await adminView(certificate) };
}

export async function getCertificate(id: string) {
  return { certificate: await adminView(await findOrThrow(id)) };
}

export async function listCertificates(query: ListCertificatesQuery) {
  const filter: Record<string, unknown> = {};
  if (query.search) {
    const pattern = new RegExp(query.search.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
    filter.$or = mongoose.trusted([{ title: pattern }, { issuer: pattern }, { certificateNumber: pattern }]);
  }
  const all = await Certificate.find(filter).sort({ title: 1 }).limit(500);
  const today = startOfTodayPkt();
  const picked = all.filter((c) => {
    const state = certificateState(c, today);
    if (query.state === 'all') return true;
    if (query.state === 'expiring') return isExpiringSoon(c, today);
    return state === query.state;
  });
  const counts = { all: all.length, shown: 0, expiring: 0, expired: 0, archived: 0, no_image: 0 };
  for (const c of all) {
    counts[certificateState(c, today)] += 1;
    if (isExpiringSoon(c, today)) counts.expiring += 1;
  }
  return { counts, items: await Promise.all(picked.map(adminView)) };
}

// For the dashboard: certificates that need the admin
export async function certificateAlerts() {
  const today = startOfTodayPkt();
  const certificates = await Certificate.find({ status: 'active' }).sort({ expiryDate: 1 });
  const linked = async (id: Types.ObjectId) => Boolean((await Product.exists({ certificates: id })) || (await Batch.exists({ certificate: id })));

  const expiringSoon = [];
  const expiredButLinked = [];
  const linkedWithoutImage = [];
  for (const c of certificates) {
    const state = certificateState(c, today);
    if (isExpiringSoon(c, today)) expiringSoon.push({ id: c.id, title: c.title, expiryDate: day(c.expiryDate) });
    else if (state === 'expired' && (await linked(c._id))) expiredButLinked.push({ id: c.id, title: c.title, expiryDate: day(c.expiryDate) });
    else if (state === 'no_image' && (await linked(c._id))) linkedWithoutImage.push({ id: c.id, title: c.title });
  }
  return {
    alertDays: CERTIFICATE_ALERT_DAYS,
    expiringSoon, // still shown; renew it
    expiredButLinked, // hidden from customers since its expiry date
    linkedWithoutImage, // linked to products but has no image yet, so not shown
    count: expiringSoon.length + expiredButLinked.length + linkedWithoutImage.length,
  };
}

// The watermarked picture, for the admin's "preview as customer"
export async function adminPreview(id: string) {
  const certificate = await findOrThrow(id);
  if (!certificate.image) throw new AppError('Upload the certificate image first', 409);
  return fetchWatermarkedImage(certificate.image.publicId, { watermark: CERTIFICATE_WATERMARK, width: CERTIFICATE_VIEW_WIDTH });
}

// ── Public ────────────────────────────────────────────

// Certificates on a product page: the product's own, plus those of its batches that still have stock
export async function publicCertificatesForProduct(productId: Types.ObjectId, productCertificates: Types.ObjectId[] = []) {
  const batchCertificates = await Batch.distinct('certificate', {
    product: productId,
    status: 'active',
    quantityRemaining: mongoose.trusted({ $gt: 0 }),
    certificate: mongoose.trusted({ $exists: true }),
  });
  const ids = [...new Set([...productCertificates, ...batchCertificates].filter(Boolean).map(String))];
  if (ids.length === 0) return [];

  const today = startOfTodayPkt();
  const certificates = await Certificate.find({ _id: mongoose.trusted({ $in: ids }) }).sort({ title: 1 }).lean();
  return certificates
    .filter((c) => certificateState(c, today) === 'shown')
    .map((c) => ({
      id: String(c._id),
      title: c.title,
      issuer: c.issuer,
      certificateNumber: c.certificateNumber,
      issueDate: day(c.issueDate),
      expiryDate: day(c.expiryDate),
      ...certificateViewLink(String(c._id)),
    }));
}

async function shownOnAPublishedProduct(certificate: CertificateDocument): Promise<boolean> {
  if (certificateState(certificate) !== 'shown') return false;
  if (await Product.exists({ certificates: certificate._id, status: 'published' })) return true;
  const productIds = await Batch.distinct('product', { certificate: certificate._id, status: 'active', quantityRemaining: mongoose.trusted({ $gt: 0 }) });
  return productIds.length > 0 && Boolean(await Product.exists({ _id: mongoose.trusted({ $in: productIds }), status: 'published' }));
}

// A fresh view link (the product page's link stops working after a few minutes)
export async function publicViewLink(id: string) {
  const certificate = await findOrThrow(id);
  if (!(await shownOnAPublishedProduct(certificate))) throw new AppError('Certificate not found', 404);
  return certificateViewLink(certificate.id);
}

// The picture itself, only with a valid, unexpired view link
export async function publicViewImage(id: string, exp: unknown, sig: unknown) {
  if (!isValidObjectId(id) || !isValidViewLink(id, exp, sig)) {
    throw new AppError('This view link has expired. Reload the page to see the certificate again.', 403);
  }
  const certificate = await findOrThrow(id);
  if (!(await shownOnAPublishedProduct(certificate))) throw new AppError('Certificate not found', 404);
  return fetchWatermarkedImage(certificate.image!.publicId, { watermark: CERTIFICATE_WATERMARK, width: CERTIFICATE_VIEW_WIDTH });
}
