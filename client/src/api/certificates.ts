import { api, withQuery } from './client';
import type { ProductStatus } from './catalog';

// Same rules as server/src/constants/certificates.ts and the certificates module
export const CERTIFICATE_MAX_MB = 5;
export const CERTIFICATE_ALERT_DAYS = 30;

export type CertificateStatus = 'active' | 'archived';
// shown = customers can see it; the others say why they can't
export type CertificateState = 'shown' | 'no_image' | 'expired' | 'archived';
export type CertificateFilter = 'all' | 'shown' | 'expiring' | 'expired' | 'no_image' | 'archived';

export interface CertificateBatch {
  id: string;
  batchNumber: string;
  product: string;
  variant: string;
  expiryDate: string | null;
  quantityRemaining: number;
  status: string;
}

export interface AdminCertificate {
  id: string;
  title: string;
  issuer?: string;
  certificateNumber?: string;
  issueDate: string | null; // YYYY-MM-DD
  expiryDate: string | null; // YYYY-MM-DD
  notes?: string; // admin only
  status: CertificateStatus;
  state: CertificateState;
  expiringSoon: boolean;
  hasImage: boolean;
  image: { width?: number; height?: number; bytes?: number; uploadedAt: string } | null;
  products: { id: string; name: string; slug: string; status: ProductStatus }[];
  batches: CertificateBatch[];
  createdAt: string;
  updatedAt: string;
}

export interface CertificateInput {
  title?: string;
  issuer?: string;
  certificateNumber?: string;
  issueDate?: string | null; // null clears it
  expiryDate?: string | null;
  notes?: string;
}

export interface CertificateListQuery {
  state?: CertificateFilter;
  search?: string;
}

export interface CertificateListResponse {
  success: true;
  counts: Record<CertificateFilter, number>;
  items: AdminCertificate[];
}

export interface CertificateAlerts {
  success: true;
  alertDays: number;
  expiringSoon: { id: string; title: string; expiryDate: string | null }[];
  expiredButLinked: { id: string; title: string; expiryDate: string | null }[];
  linkedWithoutImage: { id: string; title: string }[];
  count: number;
}

type One = { success: true; certificate: AdminCertificate };
const path = (id: string) => `/admin/certificates/${encodeURIComponent(id)}`;

export const certificatesApi = {
  list: (query: CertificateListQuery = {}) => api.get<CertificateListResponse>(withQuery('/admin/certificates', query)),
  alerts: () => api.get<CertificateAlerts>('/admin/certificates/alerts'),
  get: (id: string) => api.get<One>(path(id)),
  create: (body: CertificateInput & { title: string }) => api.post<One>('/admin/certificates', body),
  update: (id: string, body: CertificateInput) => api.patch<One>(path(id), body),
  changeStatus: (id: string, status: CertificateStatus) => api.patch<One>(`${path(id)}/status`, { status }),
  uploadImage: (id: string, file: File) => {
    const form = new FormData();
    form.append('image', file);
    return api.post<One>(`${path(id)}/image`, form);
  },
  setLinks: (id: string, body: { productIds?: string[]; batchIds?: string[] }) => api.put<One>(`${path(id)}/links`, body),
  // The watermarked picture as customers see it. `version` makes the browser load a new image after a replace.
  previewUrl: (id: string, version: string) => `/api${path(id)}/preview?v=${encodeURIComponent(version)}`,
};