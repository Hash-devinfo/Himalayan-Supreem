import { useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router';
import { FileBadge, ImageOff, Plus, Search } from 'lucide-react';
import type { CertificateFilter } from '../../../api/certificates';
import Badge from '../../../components/ui/Badge';
import { certificateBadge, coversText, FILTERS } from '../../../features/admin/certificates/certificateText';
import { useCertificateList } from '../../../features/admin/certificates/queries';
import { EmptyState, ListSkeleton, PanelError } from '../../../features/admin/dashboard/DashboardPanel';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { formatCount, formatIsoDay } from '../../../lib/format';

const expiryText = (expiryDate: string | null) => (expiryDate ? formatIsoDay(expiryDate) : 'No expiry date');

export default function CertificatesListPage() {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const state: CertificateFilter = FILTERS.find((f) => f.value === params.get('state'))?.value ?? 'all';
  const [searchText, setSearchText] = useState(params.get('search') ?? '');
  const search = useDebouncedValue(searchText.trim(), 400);

  function setState(next: CertificateFilter) {
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      if (next === 'all') p.delete('state');
      else p.set('state', next);
      return p;
    });
  }

  const certificates = useCertificateList({ state, search: search || undefined });
  const counts = certificates.data?.counts;
  const filtered = state !== 'all' || Boolean(search);
  const open = (id: string) => navigate(`/admin/certificates/${id}`);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium">Certificates</h1>
          <p className="mt-1 text-sm text-muted">Lab reports, halal and other certificates. Customers can view them but not download them.</p>
        </div>
        <Link to="/admin/certificates/new" className="btn-primary gap-2">
          <Plus className="h-4 w-4" aria-hidden="true" />
          New certificate
        </Link>
      </header>

      <div className="flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter certificates">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              aria-pressed={state === f.value}
              onClick={() => setState(f.value)}
              className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
                state === f.value ? 'border-ink bg-ink text-canvas' : 'border-line bg-surface text-muted hover:border-ink hover:text-ink'
              }`}
            >
              {f.label}
              {counts && <span className="ml-1.5 tabular-nums opacity-70">{formatCount(counts[f.value])}</span>}
            </button>
          ))}
        </div>
        <div className="relative ml-auto w-full sm:w-64">
          <label htmlFor="cert-search" className="sr-only">
            Search certificates
          </label>
          <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
          <input
            id="cert-search"
            type="search"
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            placeholder="Title, issuer or number"
            className="input-field mt-0 pl-10"
          />
        </div>
      </div>

      <section className="card overflow-hidden" aria-label="Certificates">
        {certificates.isPending ? (
          <ListSkeleton rows={4} />
        ) : certificates.isError ? (
          <PanelError error={certificates.error} onRetry={() => void certificates.refetch()} />
        ) : certificates.data.items.length === 0 ? (
          <EmptyState
            icon={FileBadge}
            title={filtered ? 'No certificates match' : 'No certificates yet'}
            text={filtered ? 'Try another filter or search.' : 'Add your first certificate with New certificate.'}
          />
        ) : (
          <div className={certificates.isPlaceholderData ? 'opacity-60' : ''}>
            <table className="hidden w-full text-sm md:table">
              <thead className="border-b border-line bg-canvas text-left text-xs text-muted">
                <tr>
                  <th scope="col" className="px-4 py-2.5 font-medium">Certificate</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Expires</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Covers</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {certificates.data.items.map((c) => {
                  const badge = certificateBadge(c);
                  return (
                    <tr key={c.id} onClick={() => open(c.id)} className="cursor-pointer transition-colors hover:bg-canvas">
                      <td className="px-4 py-3">
                        <Link
                          to={`/admin/certificates/${c.id}`}
                          onClick={(e) => e.stopPropagation()}
                          className="font-medium underline-offset-4 hover:underline"
                        >
                          {c.title}
                        </Link>
                        <p className="mt-0.5 text-xs text-muted">
                          {[c.issuer, c.certificateNumber && `No. ${c.certificateNumber}`].filter(Boolean).join(' · ') || '—'}
                        </p>
                      </td>
                      <td className={`px-4 py-3 text-xs ${c.state === 'expired' ? 'text-danger' : c.expiringSoon ? 'text-warning' : 'text-muted'}`}>
                        {expiryText(c.expiryDate)}
                      </td>
                      <td className="px-4 py-3 text-xs text-muted">{coversText(c)}</td>
                      <td className="px-4 py-3">
                        <span className="inline-flex items-center gap-2">
                          <Badge tone={badge.tone}>{badge.label}</Badge>
                          {!c.hasImage && c.state !== 'no_image' && <ImageOff className="h-3.5 w-3.5 text-muted" aria-label="No image" />}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <ul className="divide-y divide-line md:hidden">
              {certificates.data.items.map((c) => {
                const badge = certificateBadge(c);
                return (
                  <li key={c.id}>
                    <Link to={`/admin/certificates/${c.id}`} className="block px-4 py-3 transition-colors hover:bg-canvas">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <p className="text-sm font-medium">{c.title}</p>
                          {c.issuer && <p className="mt-0.5 truncate text-xs text-muted">{c.issuer}</p>}
                          <p className="mt-0.5 text-xs text-muted">
                            {expiryText(c.expiryDate)} · {coversText(c)}
                          </p>
                        </div>
                        <Badge tone={badge.tone}>{badge.label}</Badge>
                      </div>
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>
    </div>
  );
}