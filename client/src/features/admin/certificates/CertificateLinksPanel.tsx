import { useState } from 'react';
import { Link } from 'react-router';
import { useQueries } from '@tanstack/react-query';
import { Boxes, Loader2, Package, Plus, Search, X } from 'lucide-react';
import { productsAdminApi } from '../../../api/catalog';
import { certificatesApi, type AdminCertificate } from '../../../api/certificates';
import { ApiError } from '../../../api/client';
import Badge from '../../../components/ui/Badge';
import FormAlert from '../../../components/ui/FormAlert';
import Modal from '../../../components/ui/Modal';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { formatCount, formatIsoDay } from '../../../lib/format';
import { Panel } from '../dashboard/DashboardPanel';
import { useBatches } from '../inventory/queries';
import { PRODUCT_STATUS_LABELS, PRODUCT_STATUS_TONES } from '../products/productStatus';
import { PRODUCTS_KEY, useProduct, useProductList } from '../products/queries';
import { useCertificateMutation } from './queries';

type Links = { productIds?: string[]; batchIds?: string[] };

const errorText = (error: unknown) => (error instanceof ApiError ? error.message : 'Something went wrong. Please try again.');

const removeButton =
  'rounded-md p-1.5 text-muted transition-colors hover:bg-sage-soft hover:text-danger disabled:pointer-events-none disabled:opacity-40';

// ── Product search (used for "add product" and for choosing a batch's product) ──

function ProductSearch({ exclude, onPick, busy }: { exclude: string[]; onPick: (id: string) => void; busy?: boolean }) {
  const [text, setText] = useState('');
  const search = useDebouncedValue(text.trim(), 300);
  const results = useProductList({ search: search || undefined, limit: 8 });
  const items = (results.data?.items ?? []).filter((p) => p.status !== 'archived' && !exclude.includes(p._id));

  return (
    <div className="space-y-2">
      <div className="relative">
        <label htmlFor="cert-product-search" className="sr-only">
          Search products
        </label>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input
          id="cert-product-search"
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Search products by name"
          className="input-field mt-0 pl-10"
          autoFocus
        />
      </div>
      {results.isPending ? (
        <p className="px-1 py-2 text-sm text-muted">Loading products…</p>
      ) : items.length === 0 ? (
        <p className="px-1 py-2 text-sm text-muted">{search ? 'No products match.' : 'No more products to add.'}</p>
      ) : (
        <ul className="max-h-72 divide-y divide-line overflow-y-auto rounded-lg border border-line">
          {items.map((p) => (
            <li key={p._id}>
              <button
                type="button"
                onClick={() => onPick(p._id)}
                disabled={busy}
                className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm transition-colors hover:bg-canvas disabled:opacity-50"
              >
                <span className="min-w-0 truncate">{p.name}</span>
                <Badge tone={PRODUCT_STATUS_TONES[p.status]}>{PRODUCT_STATUS_LABELS[p.status]}</Badge>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// ── Choosing batches of one size ─────────────────────

function BatchChecklist({
  productId,
  variantId,
  linkedIds,
  onSave,
  saving,
}: {
  productId: string;
  variantId: string;
  linkedIds: string[];
  onSave: (checkedIds: string[], shownIds: string[]) => void;
  saving: boolean;
}) {
  const batches = useBatches(productId, variantId);
  const [checked, setChecked] = useState<string[] | null>(null);
  const list = batches.data?.batches ?? [];
  const shownIds = list.map((b) => b.id);
  const current = checked ?? linkedIds.filter((id) => shownIds.includes(id));

  if (batches.isPending) return <p className="text-sm text-muted">Loading batches…</p>;
  if (batches.isError) return <FormAlert tone="danger">{errorText(batches.error)}</FormAlert>;
  if (list.length === 0) return <p className="text-sm text-muted">This size has no batches yet. Receive stock in Inventory first.</p>;

  const toggle = (id: string) => setChecked(current.includes(id) ? current.filter((x) => x !== id) : [...current, id]);

  return (
    <div className="space-y-4">
      <fieldset>
        <legend className="text-sm font-medium">Batches</legend>
        <ul className="mt-2 max-h-64 divide-y divide-line overflow-y-auto rounded-lg border border-line">
          {list.map((b) => (
            <li key={b.id}>
              <label className="flex cursor-pointer items-start gap-3 px-3 py-2.5 text-sm hover:bg-canvas">
                <input type="checkbox" checked={current.includes(b.id)} onChange={() => toggle(b.id)} className="mt-0.5 h-4 w-4 accent-sage" />
                <span className="min-w-0">
                  <span className="font-medium">{b.batchNumber}</span>
                  <span className="block text-xs text-muted">
                    Expires {formatIsoDay(b.expiryDate)} · {formatCount(b.quantityRemaining)} left
                    {b.status !== 'active' && ` · ${b.status === 'depleted' ? 'sold out' : 'written off'}`}
                  </span>
                </span>
              </label>
            </li>
          ))}
        </ul>
      </fieldset>
      <p className="text-xs text-muted">A batch can have only one certificate. Ticking a batch that has another certificate moves it to this one.</p>
      <div className="flex justify-end">
        <button type="button" onClick={() => onSave(current, shownIds)} disabled={saving || checked === null} className="btn-primary gap-2">
          {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Save batches
        </button>
      </div>
    </div>
  );
}

function BatchPicker({ certificate, onDone }: { certificate: AdminCertificate; onDone: () => void }) {
  const [productId, setProductId] = useState<string | null>(null);
  const [variantId, setVariantId] = useState<string>('');
  const product = useProduct(productId ?? undefined);
  const save = useCertificateMutation((links: Links) => certificatesApi.setLinks(certificate.id, links));
  const linkedIds = certificate.batches.map((b) => b.id);

  // Batches of other sizes stay as they are; this size gets exactly what is ticked
  function saveBatches(checkedIds: string[], shownIds: string[]) {
    const keep = linkedIds.filter((id) => !shownIds.includes(id));
    save.mutate({ batchIds: [...keep, ...checkedIds] }, { onSuccess: onDone });
  }

  if (!productId) {
    return (
      <div className="space-y-3">
        <p className="text-sm text-muted">Which product is the batch for?</p>
        <ProductSearch exclude={[]} onPick={setProductId} />
      </div>
    );
  }

  const variants = product.data?.variants ?? [];
  return (
    <div className="space-y-4">
      {save.isError && <FormAlert tone="danger">{errorText(save.error)}</FormAlert>}
      <div className="flex items-center justify-between gap-3 rounded-lg bg-canvas px-3 py-2 text-sm">
        <span className="min-w-0 truncate font-medium">{product.data?.product.name ?? 'Loading…'}</span>
        <button
          type="button"
          onClick={() => {
            setProductId(null);
            setVariantId('');
          }}
          className="shrink-0 text-xs text-muted underline-offset-4 hover:text-ink hover:underline"
        >
          Change
        </button>
      </div>
      {product.isSuccess && variants.length === 0 && <p className="text-sm text-muted">This product has no sizes yet.</p>}
      {variants.length > 0 && (
        <div>
          <label htmlFor="cert-batch-size" className="block text-sm font-medium">
            Size
          </label>
          <select id="cert-batch-size" value={variantId} onChange={(e) => setVariantId(e.target.value)} className="input-field">
            <option value="">Choose a size</option>
            {variants.map((v) => (
              <option key={v._id} value={v._id}>
                {v.label} ({v.sku})
              </option>
            ))}
          </select>
        </div>
      )}
      {variantId && (
        <BatchChecklist key={variantId} productId={productId} variantId={variantId} linkedIds={linkedIds} onSave={saveBatches} saving={save.isPending} />
      )}
    </div>
  );
}

// ── The panel ────────────────────────────────────────

export default function CertificateLinksPanel({ certificate }: { certificate: AdminCertificate }) {
  const [dialog, setDialog] = useState<'product' | 'batch' | null>(null);
  const links = useCertificateMutation((next: Links) => certificatesApi.setLinks(certificate.id, next));
  const productIds = certificate.products.map((p) => p.id);
  const batchIds = certificate.batches.map((b) => b.id);
  const archived = certificate.status === 'archived';

  // Product and size names for the linked batches (the certificate only has their IDs)
  const batchProductIds = [...new Set(certificate.batches.map((b) => b.product))];
  const batchProducts = useQueries({
    queries: batchProductIds.map((id) => ({
      queryKey: [...PRODUCTS_KEY, 'detail', id],
      queryFn: () => productsAdminApi.get(id),
    })),
  });
  const names = new Map<string, string>();
  for (const q of batchProducts) {
    if (!q.data) continue;
    names.set(q.data.product._id, q.data.product.name);
    for (const v of q.data.variants) names.set(v._id, v.label);
  }

  return (
    <Panel title="Shown on" subtitle="Customers see this certificate on these products. A batch's certificate shows while that batch has stock.">
      <div className="space-y-6 p-4">
        {links.isError && <FormAlert tone="danger" className="">{errorText(links.error)}</FormAlert>}
        {archived && <FormAlert tone="warning" className="">This certificate is archived, so it is hidden everywhere until you restore it.</FormAlert>}

        <section aria-labelledby="cert-products-heading" className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <h3 id="cert-products-heading" className="flex items-center gap-2 text-sm font-medium">
              <Package className="h-4 w-4 text-muted" aria-hidden="true" />
              Products <span className="font-normal text-muted">({certificate.products.length})</span>
            </h3>
            <button type="button" onClick={() => setDialog('product')} className="btn-secondary shrink-0 gap-1.5 px-3 py-1.5 text-xs">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Add product
            </button>
          </div>
          {certificate.products.length === 0 ? (
            <p className="text-sm text-muted">Not on any product yet.</p>
          ) : (
            <ul className="divide-y divide-line rounded-lg border border-line">
              {certificate.products.map((p) => (
                <li key={p.id} className="flex items-center justify-between gap-3 py-1.5 pl-3 pr-1.5 text-sm">
                  <Link to={`/admin/products/${p.id}`} className="min-w-0 truncate underline-offset-4 hover:underline">
                    {p.name}
                  </Link>
                  <span className="flex shrink-0 items-center gap-1">
                    <Badge tone={PRODUCT_STATUS_TONES[p.status]}>{PRODUCT_STATUS_LABELS[p.status]}</Badge>
                    <button
                      type="button"
                      onClick={() => links.mutate({ productIds: productIds.filter((id) => id !== p.id) })}
                      disabled={links.isPending}
                      aria-label={`Remove ${p.name}`}
                      className={removeButton}
                    >
                      <X className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section aria-labelledby="cert-batches-heading" className="space-y-2">
          <div className="flex items-center justify-between gap-3">
            <h3 id="cert-batches-heading" className="flex items-center gap-2 text-sm font-medium">
              <Boxes className="h-4 w-4 text-muted" aria-hidden="true" />
              Batches <span className="font-normal text-muted">({certificate.batches.length})</span>
            </h3>
            <button type="button" onClick={() => setDialog('batch')} className="btn-secondary shrink-0 gap-1.5 px-3 py-1.5 text-xs">
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              Link batches
            </button>
          </div>
          <p className="text-xs text-muted">Use batches for test reports that belong to one batch only, such as a lab report for one harvest.</p>
          {certificate.batches.length > 0 && (
            <ul className="divide-y divide-line rounded-lg border border-line">
              {certificate.batches.map((b) => (
                <li key={b.id} className="flex items-center justify-between gap-3 py-1.5 pl-3 pr-1.5 text-sm">
                  <span className="min-w-0">
                    <Link to={`/admin/inventory/${b.product}/${b.variant}`} className="font-medium underline-offset-4 hover:underline">
                      {b.batchNumber}
                    </Link>
                    <span className="block truncate text-xs text-muted">
                      {[names.get(b.product), names.get(b.variant)].filter(Boolean).join(' · ') || 'Loading…'}
                      {b.expiryDate && ` · expires ${formatIsoDay(b.expiryDate)}`} · {formatCount(b.quantityRemaining)} left
                    </span>
                  </span>
                  <button
                    type="button"
                    onClick={() => links.mutate({ batchIds: batchIds.filter((id) => id !== b.id) })}
                    disabled={links.isPending}
                    aria-label={`Remove batch ${b.batchNumber}`}
                    className={removeButton}
                  >
                    <X className="h-4 w-4" aria-hidden="true" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <Modal open={dialog === 'product'} onClose={() => setDialog(null)} title="Add a product" description="The certificate will show on this product's page.">
        {links.isError && <FormAlert tone="danger">{errorText(links.error)}</FormAlert>}
        <ProductSearch
          exclude={productIds}
          busy={links.isPending}
          onPick={(id) => links.mutate({ productIds: [...productIds, id] }, { onSuccess: () => setDialog(null) })}
        />
      </Modal>

      <Modal open={dialog === 'batch'} onClose={() => setDialog(null)} title="Link batches">
        <BatchPicker certificate={certificate} onDone={() => setDialog(null)} />
      </Modal>
    </Panel>
  );
}
