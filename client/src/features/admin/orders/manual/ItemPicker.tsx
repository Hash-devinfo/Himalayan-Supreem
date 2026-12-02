import { useState } from 'react';
import { ArrowLeft, Search } from 'lucide-react';
import { useDebouncedValue } from '../../../../hooks/useDebouncedValue';
import { formatCount, formatRs } from '../../../../lib/format';
import FormAlert from '../../../../components/ui/FormAlert';
import { ApiError } from '../../../../api/client';
import { useProduct, useProductList } from '../../products/queries';
import type { OrderLine } from './manualOrderForm';

// Step 1: find a published product. Step 2: pick one of its sizes.
export default function ItemPicker({ addedIds, onAdd }: { addedIds: string[]; onAdd: (line: OrderLine) => void }) {
  const [text, setText] = useState('');
  const [productId, setProductId] = useState<string | null>(null);
  const search = useDebouncedValue(text.trim(), 300);
  const results = useProductList({ status: 'published', search: search || undefined, limit: 8 });
  const product = useProduct(productId ?? undefined);

  if (productId) {
    const variants = (product.data?.variants ?? []).filter((v) => v.status !== 'archived');
    return (
      <div className="space-y-3">
        <button type="button" onClick={() => setProductId(null)} className="inline-flex items-center gap-1 text-sm text-muted hover:text-ink">
          <ArrowLeft className="h-4 w-4" aria-hidden="true" />
          Other products
        </button>
        <p className="font-medium">{product.data?.product.name ?? 'Loading…'}</p>
        {product.isError && (
          <FormAlert tone="danger">{product.error instanceof ApiError ? product.error.message : 'Could not load the sizes.'}</FormAlert>
        )}
        {product.isSuccess && variants.length === 0 && <p className="text-sm text-muted">This product has no sizes.</p>}
        <ul className="divide-y divide-line rounded-lg border border-line">
          {variants.map((v) => {
            const added = addedIds.includes(v._id);
            const sellable = v.status === 'active' && v.availableQty > 0;
            const reason = added ? 'Already added' : v.status !== 'active' ? 'Not on sale' : v.availableQty <= 0 ? 'Sold out' : null;
            return (
              <li key={v._id}>
                <button
                  type="button"
                  disabled={added || !sellable}
                  onClick={() =>
                    onAdd({
                      variantId: v._id,
                      productName: product.data!.product.name,
                      label: v.label,
                      sku: v.sku,
                      price: v.price,
                      available: v.availableQty,
                      qty: 1,
                    })
                  }
                  className="flex w-full items-center justify-between gap-3 px-3 py-2.5 text-left text-sm transition-colors hover:bg-canvas disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <span className="min-w-0">
                    <span className="block font-medium">{v.label}</span>
                    <span className="block text-xs text-muted">
                      {v.sku} · {reason ?? `${formatCount(v.availableQty)} available`}
                    </span>
                  </span>
                  <span className="shrink-0 tabular-nums">{formatRs(v.price)}</span>
                </button>
              </li>
            );
          })}
        </ul>
      </div>
    );
  }

  const items = results.data?.items ?? [];
  return (
    <div className="space-y-2">
      <div className="relative">
        <label htmlFor="manual-product-search" className="sr-only">
          Search products
        </label>
        <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
        <input
          id="manual-product-search"
          type="search"
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Search published products"
          className="input-field mt-0 pl-10"
          autoFocus
        />
      </div>
      {results.isPending ? (
        <p className="px-1 py-2 text-sm text-muted">Loading products…</p>
      ) : items.length === 0 ? (
        <p className="px-1 py-2 text-sm text-muted">
          {search ? 'No published products match.' : 'No published products yet. Only published products can be ordered.'}
        </p>
      ) : (
        <ul className="max-h-80 divide-y divide-line overflow-y-auto rounded-lg border border-line">
          {items.map((p) => (
            <li key={p._id}>
              <button type="button" onClick={() => setProductId(p._id)} className="w-full px-3 py-2.5 text-left text-sm transition-colors hover:bg-canvas">
                {p.name}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
