import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Lock, Truck } from 'lucide-react';
import type { CartView } from '../../../api/cart';
import { formatRs } from '../../../lib/format';

// Totals, free-delivery progress and the checkout button. Delivery is worked out at checkout from the city.
export default function CartSummary({
  cart,
  freeDeliveryThreshold,
  children,
}: {
  cart: CartView;
  freeDeliveryThreshold: number | null | undefined;
  children?: ReactNode; // the discount code box
}) {
  const remaining = freeDeliveryThreshold ? Math.max(freeDeliveryThreshold - cart.subtotal, 0) : null;
  const progress = freeDeliveryThreshold ? Math.min((cart.subtotal / freeDeliveryThreshold) * 100, 100) : 0;

  return (
    <div className="space-y-5 rounded-3xl border border-line bg-surface p-5 sm:p-6">
      <h2 className="text-lg font-semibold">Order summary</h2>

      {remaining !== null && (
        <div className="rounded-2xl bg-sage-soft p-4 text-sm">
          <p className="flex items-center gap-2 font-medium">
            <Truck className="h-4 w-4 text-sage" aria-hidden="true" />
            {remaining > 0 ? (
              <span>
                Add <strong>{formatRs(remaining)}</strong> more for free delivery
              </span>
            ) : (
              <span>Your order gets free delivery</span>
            )}
          </p>
          <div
            className="mt-3 h-1.5 overflow-hidden rounded-full bg-surface"
            role="progressbar"
            aria-label="Progress to free delivery"
            aria-valuenow={Math.round(progress)}
            aria-valuemin={0}
            aria-valuemax={100}
          >
            <div className="h-full rounded-full bg-sage transition-[width] duration-500" style={{ width: `${progress}%` }} />
          </div>
        </div>
      )}

      {children}

      <dl className="space-y-2.5 border-t border-line pt-5 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted">Items ({cart.itemCount})</dt>
          <dd>{formatRs(cart.itemsTotal)}</dd>
        </div>
        {cart.discountTotal > 0 && (
          <div className="flex justify-between text-sage">
            <dt>Discount</dt>
            <dd>−{formatRs(cart.discountTotal)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt className="text-muted">Delivery</dt>
          <dd className="text-muted">Worked out at checkout</dd>
        </div>
        <div className="flex justify-between border-t border-line pt-3 text-base font-semibold">
          <dt>Subtotal</dt>
          <dd>{formatRs(cart.subtotal)}</dd>
        </div>
      </dl>

      {cart.canCheckout ? (
        <Link to="/checkout" className="btn-primary w-full gap-2 py-3.5 text-base">
          <Lock className="h-4 w-4" aria-hidden="true" />
          Checkout
        </Link>
      ) : (
        <button type="button" disabled className="btn-primary w-full py-3.5 text-base">
          Checkout
        </button>
      )}
      {cart.canCheckout ? (
        <p className="text-center text-xs text-muted">Pay cash when your order arrives.</p>
      ) : (
        <p className="text-center text-xs text-danger">Remove the items that are out of stock to check out.</p>
      )}
    </div>
  );
}
