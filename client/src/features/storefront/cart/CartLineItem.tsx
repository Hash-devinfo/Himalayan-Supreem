import { Link } from 'react-router';
import { ImageOff, Tag, Trash2 } from 'lucide-react';
import type { CartLine } from '../../../api/cart';
import { formatRs } from '../../../lib/format';
import QuantityStepper from '../product/QuantityStepper';

export default function CartLineItem({
  line,
  busy,
  onQuantity,
  onRemove,
}: {
  line: CartLine;
  busy: boolean;
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
}) {
  const before = line.price * line.quantity;
  const productLink = `/products/${line.productSlug}`;

  return (
    <li className={`flex gap-4 py-5 ${line.inStock ? '' : 'opacity-70'}`}>
      <Link to={productLink} className="shrink-0" tabIndex={-1} aria-hidden="true">
        {line.image ? (
          <img src={line.image.url} alt="" className="h-24 w-24 rounded-2xl object-cover sm:h-28 sm:w-28" />
        ) : (
          <span className="flex h-24 w-24 items-center justify-center rounded-2xl bg-sage-soft text-muted sm:h-28 sm:w-28">
            <ImageOff className="h-6 w-6" />
          </span>
        )}
      </Link>

      <div className="flex min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <Link to={productLink} className="font-semibold leading-snug hover:underline">
              {line.productName}
            </Link>
            <p className="mt-0.5 text-sm text-muted">
              {line.label} · {formatRs(line.price)} each
            </p>
            {line.promotionName && line.discount > 0 && (
              <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-sage-soft px-2.5 py-0.5 text-xs font-medium text-sage">
                <Tag className="h-3 w-3" aria-hidden="true" />
                {line.promotionName}
              </p>
            )}
          </div>
          <p className="shrink-0 text-right">
            <span className="block font-semibold">{formatRs(line.lineTotal)}</span>
            {line.discount > 0 && (
              <span className="text-sm text-muted line-through">
                <span className="sr-only">was </span>
                {formatRs(before)}
              </span>
            )}
          </p>
        </div>

        <div className="mt-auto flex flex-wrap items-center justify-between gap-3">
          {line.inStock ? (
            <div className="flex items-center gap-3">
              <QuantityStepper value={line.quantity} max={Math.max(line.maxQuantity, 1)} onChange={onQuantity} disabled={busy} />
              {line.quantity >= line.maxQuantity && (
                <span className="text-xs text-muted">Most you can order</span>
              )}
            </div>
          ) : (
            <p className="text-sm font-semibold text-danger">Out of stock – please remove it to check out</p>
          )}
          <button
            type="button"
            onClick={onRemove}
            disabled={busy}
            className="inline-flex items-center gap-1.5 rounded-full px-2 py-1.5 text-sm text-muted transition-colors hover:text-danger disabled:opacity-50"
          >
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            Remove<span className="sr-only"> {line.productName} {line.label}</span>
          </button>
        </div>
      </div>
    </li>
  );
}
