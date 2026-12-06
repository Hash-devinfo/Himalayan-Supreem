import { useState, type FormEvent } from 'react';
import { Tag, X } from 'lucide-react';
import type { CartPromoCode } from '../../../api/cart';
import { formatRs } from '../../../lib/format';

// Discount code box. Shows the code once added, with what it saves or why it doesn't apply yet.
export default function PromoCodeForm({
  promo,
  busy,
  error,
  onApply,
  onRemove,
}: {
  promo: CartPromoCode | null;
  busy: boolean;
  error: string | null;
  onApply: (code: string) => void;
  onRemove: () => void;
}) {
  const [code, setCode] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    const trimmed = code.trim();
    if (trimmed) onApply(trimmed);
  }

  if (promo) {
    return (
      <div className="rounded-2xl border border-dashed border-sage bg-sage-soft/60 p-3">
        <div className="flex items-center justify-between gap-2">
          <p className="inline-flex items-center gap-2 text-sm font-semibold">
            <Tag className="h-4 w-4 text-sage" aria-hidden="true" />
            {promo.code}
          </p>
          <button
            type="button"
            onClick={onRemove}
            disabled={busy}
            aria-label={`Remove code ${promo.code}`}
            className="inline-flex h-8 w-8 items-center justify-center rounded-full text-muted hover:bg-surface hover:text-ink"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
        <p className={`mt-1 text-xs ${promo.applied ? 'text-sage' : 'text-warning'}`}>
          {promo.applied ? `${promo.name}: you save ${formatRs(promo.discount)}` : (promo.message ?? `${promo.name} doesn't apply yet`)}
        </p>
      </div>
    );
  }

  return (
    <form onSubmit={submit} noValidate>
      <label htmlFor="promo-code" className="text-sm font-semibold">
        Discount code
      </label>
      <div className="mt-2 flex gap-2">
        <input
          id="promo-code"
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          autoComplete="off"
          autoCapitalize="characters"
          maxLength={30}
          placeholder="Enter code"
          aria-invalid={Boolean(error)}
          aria-describedby={error ? 'promo-error' : undefined}
          className="input-field mt-0 py-2.5 uppercase"
        />
        <button type="submit" disabled={busy || !code.trim()} className="btn-secondary shrink-0 px-5 py-2.5">
          {busy ? 'Adding…' : 'Apply'}
        </button>
      </div>
      {error && (
        <p id="promo-error" role="alert" className="mt-2 text-xs text-danger">
          {error}
        </p>
      )}
    </form>
  );
}
