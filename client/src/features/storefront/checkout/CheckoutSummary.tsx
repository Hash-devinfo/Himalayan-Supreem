import { Link } from 'react-router';
import { Clock, MessageCircle, Truck } from 'lucide-react';
import type { CartView } from '../../../api/cart';
import type { DeliveryQuote } from '../../../api/delivery';
import { formatRs } from '../../../lib/format';

// Items, totals, delivery charge and the courier zone's estimate
export default function CheckoutSummary({
  cart,
  quote,
  quoteLoading,
  whatsappLink,
}: {
  cart: CartView;
  quote: DeliveryQuote | undefined;
  quoteLoading: boolean;
  whatsappLink: string | null | undefined;
}) {
  const delivery = quote?.available ? quote.charge : null;
  const total = delivery !== null ? cart.subtotal + delivery : null;

  return (
    <div className="space-y-5">
      <ul className="space-y-4">
        {cart.items
          .filter((l) => l.inStock)
          .map((line) => (
            <li key={line.variantId} className="flex items-center gap-3">
              <span className="relative shrink-0">
                {line.image ? (
                  <img src={line.image.url} alt="" className="h-14 w-14 rounded-xl object-cover" />
                ) : (
                  <span className="block h-14 w-14 rounded-xl bg-sage-soft" />
                )}
                <span className="absolute -right-2 -top-2 flex h-5 min-w-5 items-center justify-center rounded-full bg-ink px-1 text-[11px] font-semibold text-canvas">
                  {line.quantity}
                </span>
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-medium">{line.productName}</span>
                <span className="text-xs text-muted">{line.label}</span>
              </span>
              <span className="text-sm font-medium">{formatRs(line.lineTotal)}</span>
            </li>
          ))}
      </ul>

      <dl className="space-y-2.5 border-t border-line pt-5 text-sm">
        <div className="flex justify-between">
          <dt className="text-muted">Items</dt>
          <dd>{formatRs(cart.itemsTotal)}</dd>
        </div>
        {cart.discountTotal > 0 && (
          <div className="flex justify-between text-sage">
            <dt>Discount{cart.promoCode?.applied ? ` (${cart.promoCode.code})` : ''}</dt>
            <dd>−{formatRs(cart.discountTotal)}</dd>
          </div>
        )}
        <div className="flex justify-between">
          <dt className="text-muted">Delivery</dt>
          <dd className={quoteLoading ? 'animate-pulse text-muted' : ''}>
            {quote?.available ? (
              quote.freeDelivery ? (
                <span className="font-semibold text-sage">Free</span>
              ) : (
                formatRs(quote.charge)
              )
            ) : (
              <span className="text-muted">Choose your city</span>
            )}
          </dd>
        </div>
        <div className="flex justify-between border-t border-line pt-3 text-lg font-semibold">
          <dt>Total</dt>
          <dd>{total !== null ? formatRs(total) : formatRs(cart.subtotal) + ' + delivery'}</dd>
        </div>
      </dl>

      {quote?.available && (
        <div className="space-y-2 rounded-2xl bg-sage-soft p-4 text-sm">
          <p className="flex items-center gap-2">
            <Clock className="h-4 w-4 shrink-0 text-sage" aria-hidden="true" />
            <span>
              Estimated delivery: <strong>{quote.estimateText}</strong>
            </span>
          </p>
          {!quote.freeDelivery && quote.amountToFreeDelivery !== null && quote.amountToFreeDelivery > 0 && (
            <p className="flex items-center gap-2 text-muted">
              <Truck className="h-4 w-4 shrink-0 text-sage" aria-hidden="true" />
              Add {formatRs(quote.amountToFreeDelivery)} more for free delivery.{' '}
              <Link to="/cart" className="font-medium text-sage underline">Edit cart</Link>
            </p>
          )}
        </div>
      )}

      {quote && !quote.available && (
        <div className="space-y-2 rounded-2xl bg-warning-soft p-4 text-sm text-warning">
          <p>{quote.message}</p>
          {whatsappLink && (
            <a href={whatsappLink} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold underline">
              <MessageCircle className="h-4 w-4" aria-hidden="true" /> Ask us on WhatsApp
            </a>
          )}
        </div>
      )}
    </div>
  );
}
