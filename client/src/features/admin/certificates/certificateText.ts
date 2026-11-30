import type { AdminCertificate, CertificateFilter } from '../../../api/certificates';
import type { BadgeTone } from '../../../components/ui/Badge';

export const FILTERS: { value: CertificateFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'shown', label: 'Shown' },
  { value: 'expiring', label: 'Expiring soon' },
  { value: 'expired', label: 'Expired' },
  { value: 'no_image', label: 'No image' },
  { value: 'archived', label: 'Archived' },
];

// One label and colour for a certificate, with the most urgent reason first
export function certificateBadge(c: Pick<AdminCertificate, 'state' | 'expiringSoon'>): { label: string; tone: BadgeTone } {
  if (c.state === 'archived') return { label: 'Archived', tone: 'neutral' };
  if (c.state === 'expired') return { label: 'Expired', tone: 'danger' };
  if (c.state === 'no_image') return { label: 'No image', tone: 'warning' };
  if (c.expiringSoon) return { label: 'Expires soon', tone: 'warning' };
  return { label: 'Shown', tone: 'success' };
}

// Why customers can or can't see it, in one sentence
export function stateHelp(c: Pick<AdminCertificate, 'state' | 'expiringSoon'>): string {
  if (c.state === 'archived') return 'Archived: hidden from customers.';
  if (c.state === 'expired') return 'Past its expiry date: hidden from customers.';
  if (c.state === 'no_image') return 'Hidden from customers until an image is uploaded.';
  if (c.expiringSoon) return 'Shown to customers, but it expires soon. Upload the renewed certificate when you have it.';
  return 'Shown to customers on the products it covers.';
}

export function coversText(c: Pick<AdminCertificate, 'products' | 'batches'>): string {
  const parts = [];
  if (c.products.length) parts.push(`${c.products.length} ${c.products.length === 1 ? 'product' : 'products'}`);
  if (c.batches.length) parts.push(`${c.batches.length} ${c.batches.length === 1 ? 'batch' : 'batches'}`);
  return parts.length ? parts.join(', ') : 'Not linked yet';
}