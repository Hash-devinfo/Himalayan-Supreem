import { useEffect, useState } from 'react';
import { Link } from 'react-router';
import { createPortal } from 'react-dom';
import { ShoppingBag } from 'lucide-react';
import { ApiError } from '../../api/client';
import FormAlert from '../../components/ui/FormAlert';
import Skeleton from '../../components/ui/Skeleton';
import { formatRs } from '../../lib/format';
import { STORE_NAME } from '../../lib/store';
import { toast } from '../../lib/toast';
import { useCart, useCartAction, useStoreInfo } from '../../features/storefront/queries';
import CartLineItem from '../../features/storefront/cart/CartLineItem';
import CartSummary from '../../features/storefront/cart/CartSummary';
import PromoCodeForm from '../../features/storefront/cart/PromoCodeForm';

function errorText(error: unknown, fallback: string) {
  return error instanceof ApiError ? error.message : fallback;
}

export default function CartPage() {
  const { data: cart, isPending, isError, refetch } = useCart();
  const { data: store } = useStoreInfo();
  const action = useCartAction();
  const codeAction = useCartAction(); // separate, so a code error doesn't lock the item buttons
  const [busyLine, setBusyLine] = useState<string | null>(null);
  const [codeError, setCodeError] = useState<string | null>(null);

  useEffect(() => {
    document.title = `Your cart – ${STORE_NAME}`;
  }, []);

  function changeLine(variantId: string, change: { quantity: number } | 'remove') {
    setBusyLine(variantId);
    action.mutate(change === 'remove' ? { type: 'remove', variantId } : { type: 'quantity', variantId, quantity: change.quantity }, {
      onError: (error) => toast.error(errorText(error, 'Could not update your cart. Please try again.')),
      onSettled: () => setBusyLine(null),
    });
  }

  function applyCode(code: string) {
    setCodeError(null);
    codeAction.mutate({ type: 'applyCode', code }, { onError: (error) => setCodeError(errorText(error, 'This code could not be added.')) });
  }

  function removeCode() {
    codeAction.mutate({ type: 'removeCode' }, { onError: (error) => toast.error(errorText(error, 'Could not remove the code.')) });
  }

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 md:px-6 md:py-12">
      <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">Your cart</h1>

      {isPending ? (
        <div className="mt-8 grid gap-10 lg:grid-cols-[1fr_24rem]">
          <div className="space-y-5">
            {[0, 1].map((i) => (
              <div key={i} className="flex gap-4">
                <Skeleton className="h-28 w-28 rounded-2xl" />
                <div className="flex-1 space-y-2">
                  <Skeleton className="h-4 w-1/2" />
                  <Skeleton className="h-4 w-1/4" />
                </div>
              </div>
            ))}
          </div>
          <Skeleton className="h-80 rounded-3xl" />
        </div>
      ) : isError || !cart ? (
        <div className="mt-8 rounded-3xl border border-line p-10 text-center">
          <p className="font-semibold">We couldn't load your cart.</p>
          <button type="button" onClick={() => refetch()} className="btn-primary mt-4">Try again</button>
        </div>
      ) : cart.items.length === 0 ? (
        <div className="mt-8 flex flex-col items-center rounded-3xl border border-dashed border-line px-6 py-20 text-center">
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-sage-soft text-sage">
            <ShoppingBag className="h-8 w-8" aria-hidden="true" />
          </span>
          <h2 className="mt-5 text-xl font-semibold">Your cart is empty</h2>
          <p className="mt-1 text-muted">Find something you'll love.</p>
          <Link to="/shop" className="btn-primary mt-6 px-8">Start shopping</Link>
        </div>
      ) : (
        <>
          {cart.notices.length > 0 && (
            <FormAlert tone="warning" className="mt-6">
              <ul className="space-y-1">
                {cart.notices.map((n) => (
                  <li key={`${n.type}-${n.variantId}`}>{n.message}</li>
                ))}
              </ul>
            </FormAlert>
          )}

          <div className="mt-6 grid gap-10 pb-24 md:pb-0 lg:grid-cols-[1fr_24rem]">
            <section aria-label="Items in your cart">
              <ul className="divide-y divide-line border-y border-line">
                {cart.items.map((line) => (
                  <CartLineItem
                    key={line.variantId}
                    line={line}
                    busy={busyLine === line.variantId}
                    onQuantity={(quantity) => changeLine(line.variantId, { quantity })}
                    onRemove={() => changeLine(line.variantId, 'remove')}
                  />
                ))}
              </ul>
              <Link to="/shop" className="mt-5 inline-block text-sm font-semibold text-sage underline-offset-4 hover:underline">
                ← Continue shopping
              </Link>
            </section>

            <aside className="lg:sticky lg:top-36 lg:self-start">
              <CartSummary cart={cart} freeDeliveryThreshold={store?.freeDeliveryThreshold}>
                <PromoCodeForm promo={cart.promoCode} busy={codeAction.isPending} error={codeError} onApply={applyCode} onRemove={removeCode} />
              </CartSummary>
            </aside>
          </div>

          {/* Phone: total and checkout always in reach */}
          {createPortal(
            <div className="fixed inset-x-0 bottom-0 z-20 flex items-center gap-4 border-t border-line bg-canvas/95 px-4 py-3 backdrop-blur md:hidden">
              <div className="flex-1">
                <p className="text-xs text-muted">Subtotal</p>
                <p className="text-lg font-bold">{formatRs(cart.subtotal)}</p>
              </div>
              {cart.canCheckout ? (
                <Link to="/checkout" className="btn-primary px-8 py-3">Checkout</Link>
              ) : (
                <button type="button" disabled className="btn-primary px-8 py-3">Checkout</button>
              )}
            </div>,
            document.body,
          )}
        </>
      )}
    </div>
  );
}
