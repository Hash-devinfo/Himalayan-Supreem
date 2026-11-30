import { z } from 'zod';
import { objectId, optionalText, pktDate } from '../../utils/zodHelpers.js';

const title = z.string('Title is required').trim().min(3, 'Title is required (at least 3 characters)').max(150, 'Title can be at most 150 characters');

const fields = {
  issuer: optionalText('Issuer', 150).optional(),
  certificateNumber: optionalText('Certificate number', 100).optional(),
  issueDate: pktDate('Issue date').nullable().optional(),
  expiryDate: pktDate('Expiry date').nullable().optional(),
  notes: optionalText('Notes', 1000).optional(),
};

const datesInOrder = (data: { issueDate?: Date | null; expiryDate?: Date | null }) =>
  !data.issueDate || !data.expiryDate || data.expiryDate > data.issueDate;
const datesMessage = { message: 'Expiry date must be after the issue date', path: ['expiryDate'] };

export const createCertificateSchema = z.strictObject({ title, ...fields }).refine(datesInOrder, datesMessage);

export const updateCertificateSchema = z
  .strictObject({ title: title.optional(), ...fields })
  .refine((data) => Object.keys(data).length > 0, { message: 'Provide at least one field to update' })
  .refine(datesInOrder, datesMessage);

export const certificateStatusSchema = z.strictObject({
  status: z.enum(['active', 'archived'], 'Status must be active or archived'),
});

// Which products and batches the certificate covers (replaces the current lists)
export const certificateLinksSchema = z
  .strictObject({
    productIds: z.array(objectId('Product'), 'Send a list of products').max(100).optional(),
    batchIds: z.array(objectId('Batch'), 'Send a list of batches').max(500).optional(),
  })
  .refine((data) => data.productIds !== undefined || data.batchIds !== undefined, { message: 'Send productIds, batchIds or both' });

export const listCertificatesQuerySchema = z.object({
  state: z.enum(['all', 'shown', 'expiring', 'expired', 'archived', 'no_image']).default('all'),
  search: z.string().trim().max(100).optional(),
});

export type CreateCertificateInput = z.infer<typeof createCertificateSchema>;
export type UpdateCertificateInput = z.infer<typeof updateCertificateSchema>;
export type CertificateStatusInput = z.infer<typeof certificateStatusSchema>;
export type CertificateLinksInput = z.infer<typeof certificateLinksSchema>;
export type ListCertificatesQuery = z.infer<typeof listCertificatesQuerySchema>;
