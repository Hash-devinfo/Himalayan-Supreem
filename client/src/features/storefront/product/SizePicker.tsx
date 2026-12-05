import { formatRs } from '../../../lib/format';
import type { ProductVariant } from '../../../api/storefront';

// One button per size, each with its own price. Sold-out sizes stay visible but can't be picked.
export default function SizePicker({
  variants,
  selectedId,
  onSelect,
}: {
  variants: ProductVariant[];
  selectedId: string | undefined;
  onSelect: (id: string) => void;
}) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold">Size</legend>
      <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3">
        {variants.map((v) => {
          const selected = v.id === selectedId;
          const soldOut = !v.inStock;
          const onSale = v.salePrice !== undefined && v.salePrice < v.price;
          return (
            <label
              key={v.id}
              className={`relative flex cursor-pointer flex-col rounded-2xl border-2 px-4 py-3 transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-sage ${
                selected ? 'border-ink bg-surface' : 'border-line bg-surface hover:border-muted'
              } ${soldOut ? 'cursor-not-allowed opacity-55' : ''}`}
            >
              <input
                type="radio"
                name="size"
                value={v.id}
                checked={selected}
                disabled={soldOut}
                onChange={() => onSelect(v.id)}
                className="sr-only"
              />
              <span className="font-semibold">{v.label}</span>
              <span className="mt-0.5 text-sm">
                {onSale ? (
                  <>
                    <span className="font-semibold text-danger">{formatRs(v.salePrice!)}</span>{' '}
                    <span className="text-xs text-muted line-through">{formatRs(v.price)}</span>
                  </>
                ) : (
                  <span className="text-muted">{formatRs(v.price)}</span>
                )}
              </span>
              {soldOut && <span className="mt-1 text-xs font-medium text-danger">Sold out</span>}
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
