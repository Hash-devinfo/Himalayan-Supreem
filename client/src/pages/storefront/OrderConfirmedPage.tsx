import { useEffect } from 'react';
import { Link, useLocation } from 'react-router';
import { CircleCheck, Clock, PackageSearch, Phone, Wallet } from 'lucide-react';
import type { CartLine } from '../../api/cart';
import CopyButton from '../../components/ui/CopyButton';
import { formatRs } from '../../lib/format';
import { STORE_NAME } from '../../lib/store';

// What the checkout page passes here (kept in the browser's history, so a refresh still shows it)
export interface OrderPlacedState {
  orderNumber: string;
  name: string;
  phone: string;
  items: CartLine[];
  itemsTotal: number;
  discountTotal: number;
  subtotal: number;
  delivery: number | null;
  estimateText: string | null;
}

export default function OrderConfirmedPage() {
  const state = useLocation().state as OrderPlacedState | null;

  useEffect(() => {
    document.title = `Order placed – ${STORE_NAME}`;
  }, []);

  if (!state?.orderNumber) {
    return (
      <div className="mx-auto max-w-xl px-4 py-24 text-center">
        <h1 className="text-2xl font-semibold">Looking for an order?</h1>
        <p className="mt-2 text-muted">Use your order number and phone number to see where it is.</p>
        <Link to="/track-order" className="btn-primary mt-6">Track your order</Link>
      </div>
    );
  }

  const total = state.delivery !== null ? state.subtotal + state.delivery : null;
  const firstName = state.name.split(' ')[0];

  return (
    <div className="mx-auto max-w-2xl px-4 py-10 md:py-16">
      <div className="text-center">
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-sage-soft text-sage">
          <CircleCheck className="h-9 w-9" aria-hidden="true" />
        </span>
        <h1 className="mt-5 text-3xl font-semibold tracking-tight md:text-4xl">Thank you, {firstName}!</h1>
        <p className="mt-2 text-muted">Your order has been placed.</p>

        <div className="mt-6 inline-flex items-center gap-3 rounded-2xl border border-line bg-surface px-5 py-3">
          <span className="text-left">
            <span className="block text-xs uppercase tracking-wider text-muted">Order number</span>
            <span className="text-xl font-bold tracking-wide">{state.orderNumber}</span>
          </span>
          <CopyButton text={state.orderNumber} label="Copy order number" />
        </div>
        <p className="mt-2 text-xs text-muted">Keep this number to track your order.</p>
      </div>

      <ol className="mt-10 space-y-4 rounded-3xl bg-sage-soft p-6">
        <li className="flex gap-3">
          <Phone className="mt-0.5 h-5 w-5 shrink-0 text-sage" aria-hidden="true" />
          <span>
            <strong>We'll call you on {state.phone}</strong> to confirm your order before we send it. Please keep your phone nearby.
          </span>
        </li>
        {state.estimateText && (
          <li className="flex gap-3">
            <Clock className="mt-0.5 h-5 w-5 shrink-0 text-sage" aria-hidden="true" />
            <span>Estimated delivery after confirmation: <strong>{state.estimateText}</strong></span>
          </li>
        )}
        <li className="flex gap-3">
          <Wallet className="mt-0.5 h-5 w-5 shrink-0 text-sage" aria-hidden="true" />
          <span>
            Pay {total !== null ? <strong>{formatRs(total)}</strong> : 'the total'} in cash when your order arrives.
          </span>
        </li>
      </ol>

      <section aria-labelledby="placed-items" className="mt-10 rounded-3xl border border-line bg-surface p-6">
        <h2 id="placed-items" className="text-lg font-semibold">Your order</h2>
        <ul className="mt-4 divide-y divide-line">
          {state.items.map((line) => (
            <li key={line.variantId} className="flex justify-between gap-4 py-3 text-sm">
              <span>
                {line.productName} <span className="text-muted">· {line.label} × {line.quantity}</span>
              </span>
              <span className="shrink-0 whitespace-nowrap font-medium">{formatRs(line.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-2 space-y-2 border-t border-line pt-4 text-sm">
          {state.discountTotal > 0 && (
            <div className="flex justify-between text-sage">
              <dt>Discount</dt>
              <dd>−{formatRs(state.discountTotal)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-muted">Delivery</dt>
            <dd>{state.delivery === null ? '—' : state.delivery === 0 ? 'Free' : formatRs(state.delivery)}</dd>
          </div>
          {total !== null && (
            <div className="flex justify-between text-base font-semibold">
              <dt>Total</dt>
              <dd>{formatRs(total)}</dd>
            </div>
          )}
        </dl>
      </section>

      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        <Link to={`/track-order?order=${encodeURIComponent(state.orderNumber)}`} className="btn-secondary gap-2 py-3">
          <PackageSearch className="h-4 w-4" aria-hidden="true" /> Track your order
        </Link>
        <Link to="/shop" className="btn-primary py-3">Continue shopping</Link>
      </div>
    </div>
  );
}
