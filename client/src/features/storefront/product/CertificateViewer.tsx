import { useState } from 'react';
import { BadgeCheck, Eye } from 'lucide-react';
import Modal from '../../../components/ui/Modal';
import { formatIsoDay } from '../../../lib/format';
import { productsApi, type ProductCertificate } from '../../../api/storefront';
import { isLinkExpired } from './productText';

// Certificates are shown, never offered for download: a watermarked picture in a viewer,
// with right-click saving and dragging turned off. (A screenshot can't be prevented.)
export default function CertificateList({ certificates }: { certificates: ProductCertificate[] }) {
  const [open, setOpen] = useState<ProductCertificate | null>(null);
  const [src, setSrc] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);

  if (certificates.length === 0) return null;

  async function view(cert: ProductCertificate) {
    setOpen(cert);
    setFailed(false);
    setSrc(null);
    try {
      const url = isLinkExpired(cert.expiresAt) ? (await productsApi.certificateLink(cert.id)).viewUrl : cert.viewUrl;
      setSrc(url);
    } catch {
      setFailed(true);
    }
  }

  return (
    <section aria-labelledby="certs-heading">
      <h2 id="certs-heading" className="text-xl font-semibold tracking-tight">Certificates</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {certificates.map((c) => (
          <li key={c.id} className="flex items-start gap-3 rounded-2xl border border-line bg-surface p-4">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-sage-soft text-sage">
              <BadgeCheck className="h-5 w-5" aria-hidden="true" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{c.title}</p>
              <p className="mt-0.5 text-sm text-muted">
                {[c.issuer, c.certificateNumber && `No. ${c.certificateNumber}`].filter(Boolean).join(' · ')}
              </p>
              {(c.issueDate || c.expiryDate) && (
                <p className="mt-0.5 text-xs text-muted">
                  {c.issueDate && `Issued ${formatIsoDay(c.issueDate)}`}
                  {c.issueDate && c.expiryDate && ' · '}
                  {c.expiryDate && `Valid until ${formatIsoDay(c.expiryDate)}`}
                </p>
              )}
              <button type="button" onClick={() => view(c)} className="mt-3 inline-flex items-center gap-1.5 text-sm font-semibold text-sage underline-offset-4 hover:underline">
                <Eye className="h-4 w-4" aria-hidden="true" /> View certificate
              </button>
            </div>
          </li>
        ))}
      </ul>

      <Modal open={open !== null} onClose={() => setOpen(null)} title={open?.title ?? 'Certificate'} description={open?.issuer}>
        <div
          className="flex min-h-64 select-none items-center justify-center overflow-hidden rounded-xl bg-sage-soft"
          onContextMenu={(e) => e.preventDefault()}
        >
          {failed ? (
            <p className="p-6 text-center text-sm text-muted">This certificate can't be shown right now. Please try again.</p>
          ) : src ? (
            <img src={src} alt={`${open?.title ?? 'Certificate'} (view only)`} draggable={false} className="pointer-events-none max-h-[70dvh] w-full object-contain" />
          ) : (
            <p className="p-6 text-sm text-muted">Loading…</p>
          )}
        </div>
        <p className="mt-3 text-xs text-muted">Shown for viewing only.</p>
      </Modal>
    </section>
  );
}
