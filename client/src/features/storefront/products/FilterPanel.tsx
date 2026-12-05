import { useState, type FormEvent } from 'react';
import { NavLink, useSearchParams } from 'react-router';
import { formatRs } from '../../../lib/format';
import { useFilterOptions, useStoreCategories } from '../queries';
import { readListingParams } from './listingParams';

const heading = 'text-xs font-semibold uppercase tracking-wider text-muted';

// Filters for the product lists. Every change goes into the page address and starts again at page 1.
export default function FilterPanel({ showCategories = true }: { showCategories?: boolean }) {
  const [params, setParams] = useSearchParams();
  const current = readListingParams(params);
  const { data: options } = useFilterOptions();
  const { data: categories = [] } = useStoreCategories();

  function update(changes: Record<string, string | undefined>) {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      for (const [key, value] of Object.entries(changes)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      next.delete('page');
      return next;
    });
  }

  const hasFilters = current.minPrice !== undefined || current.maxPrice !== undefined || current.size || current.inStock;

  return (
    <div className="space-y-8">
      {showCategories && categories.length > 0 && (
        <section>
          <h2 className={heading}>Category</h2>
          <ul className="mt-3 space-y-1">
            <li>
              <CategoryLink to="/shop" label="All products" />
            </li>
            {categories.map((c) => (
              <li key={c._id}>
                <CategoryLink to={`/category/${c.slug}`} label={c.name} />
              </li>
            ))}
          </ul>
        </section>
      )}

      <section>
        <h2 className={heading}>Availability</h2>
        <label className="mt-3 flex cursor-pointer items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={Boolean(current.inStock)}
            onChange={(e) => update({ inStock: e.target.checked ? '1' : undefined })}
            className="h-4 w-4 accent-sage"
          />
          In stock only
        </label>
      </section>

      {options && options.sizes.length > 0 && (
        <section>
          <h2 className={heading}>Size</h2>
          <div className="mt-3 flex flex-wrap gap-2">
            {options.sizes.map((s) => {
              const selected = current.size === s.value;
              return (
                <button
                  key={s.value}
                  type="button"
                  aria-pressed={selected}
                  onClick={() => update({ size: selected ? undefined : s.value })}
                  className={`rounded-full border px-3.5 py-1.5 text-sm transition-colors focus-visible:outline-2 focus-visible:outline-sage ${
                    selected ? 'border-ink bg-ink text-canvas' : 'border-line bg-surface hover:border-ink'
                  }`}
                >
                  {s.label}
                </button>
              );
            })}
          </div>
        </section>
      )}

      <PriceFilter
        key={`${current.minPrice ?? ''}-${current.maxPrice ?? ''}`}
        min={current.minPrice}
        max={current.maxPrice}
        range={options?.priceRange ?? null}
        onApply={(min, max) => update({ minPrice: min, maxPrice: max })}
      />

      {hasFilters && (
        <button
          type="button"
          onClick={() => update({ minPrice: undefined, maxPrice: undefined, size: undefined, inStock: undefined })}
          className="text-sm font-medium text-sage underline underline-offset-4"
        >
          Clear filters
        </button>
      )}
    </div>
  );
}

function CategoryLink({ to, label }: { to: string; label: string }) {
  return (
    <NavLink
      to={to}
      end
      className={({ isActive }) =>
        `block rounded-lg px-3 py-2 text-sm transition-colors hover:bg-sage-soft ${isActive ? 'bg-sage-soft font-semibold' : ''}`
      }
    >
      {label}
    </NavLink>
  );
}

function PriceFilter({
  min,
  max,
  range,
  onApply,
}: {
  min?: number;
  max?: number;
  range: { min: number; max: number } | null;
  onApply: (min?: string, max?: string) => void;
}) {
  const [low, setLow] = useState(min?.toString() ?? '');
  const [high, setHigh] = useState(max?.toString() ?? '');
  const lowN = low === '' ? undefined : Number(low);
  const highN = high === '' ? undefined : Number(high);
  const invalid = lowN !== undefined && highN !== undefined && lowN > highN;

  function submit(event: FormEvent) {
    event.preventDefault();
    if (invalid) return;
    onApply(low || undefined, high || undefined);
  }

  return (
    <form onSubmit={submit} noValidate>
      <h2 className={heading}>Price (Rs)</h2>
      <div className="mt-3 flex items-center gap-2">
        <label className="sr-only" htmlFor="price-min">Minimum price</label>
        <input
          id="price-min"
          inputMode="numeric"
          value={low}
          onChange={(e) => setLow(e.target.value.replace(/\D/g, ''))}
          placeholder={range ? String(range.min) : 'Min'}
          aria-invalid={invalid}
          className="input-field mt-0 py-2"
        />
        <span className="text-muted" aria-hidden="true">–</span>
        <label className="sr-only" htmlFor="price-max">Maximum price</label>
        <input
          id="price-max"
          inputMode="numeric"
          value={high}
          onChange={(e) => setHigh(e.target.value.replace(/\D/g, ''))}
          placeholder={range ? String(range.max) : 'Max'}
          aria-invalid={invalid}
          className="input-field mt-0 py-2"
        />
      </div>
      {invalid ? (
        <p className="mt-2 text-xs text-danger" role="alert">Minimum can't be more than maximum.</p>
      ) : (
        range && <p className="mt-2 text-xs text-muted">Prices from {formatRs(range.min)} to {formatRs(range.max)}</p>
      )}
      <button type="submit" className="btn-secondary mt-3 w-full py-2" disabled={invalid}>
        Apply price
      </button>
    </form>
  );
}
