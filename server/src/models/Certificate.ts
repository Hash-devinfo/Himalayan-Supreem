import { Schema, model, type HydratedDocument, type Types } from 'mongoose';
import { CERTIFICATE_STATUSES, type CertificateStatus } from '../constants/certificates.js';

// A certificate for one or more products (design 2.4). Which products and batches it covers is
// stored on them: Product.certificates and Batch.certificate.
// The image is PRIVATE in Cloudinary: customers only ever see a watermarked copy sent by our server.
export interface CertificateImage {
  publicId: string;
  width?: number;
  height?: number;
  bytes?: number;
  format?: string;
  uploadedAt: Date;
}

export interface ICertificate {
  title: string;
  issuer?: string;
  certificateNumber?: string;
  issueDate?: Date;
  expiryDate?: Date;
  image?: CertificateImage;
  notes?: string; // admin only, never shown to customers
  status: CertificateStatus;
  createdBy?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

export type CertificateDocument = HydratedDocument<ICertificate>;

const imageSchema = new Schema<CertificateImage>(
  {
    publicId: { type: String, required: true },
    width: { type: Number },
    height: { type: Number },
    bytes: { type: Number },
    format: { type: String },
    uploadedAt: { type: Date, required: true },
  },
  { _id: false }
);

const certificateSchema = new Schema<ICertificate>(
  {
    title: { type: String, required: true, trim: true, maxlength: 150 },
    issuer: { type: String, trim: true, maxlength: 150 },
    certificateNumber: { type: String, trim: true, maxlength: 100 },
    issueDate: { type: Date },
    expiryDate: { type: Date },
    image: { type: imageSchema },
    notes: { type: String, trim: true, maxlength: 1000 },
    status: { type: String, enum: CERTIFICATE_STATUSES, default: 'active' },
    createdBy: { type: Schema.Types.ObjectId, ref: 'Admin' },
  },
  { timestamps: true }
);

certificateSchema.index({ status: 1, expiryDate: 1 });

const Certificate = model<ICertificate>('Certificate', certificateSchema);
export default Certificate;
