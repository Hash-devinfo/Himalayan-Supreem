import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CalendarClock, MessageCircle, PackageCheck, ShoppingBag, Truck, Wallet } from 'lucide-react';
import { ApiError } from '../../../api/client';
import type { ProductDetail } from '../../../api/storefront';
import { formatIsoDay, formatRs } from '../../../lib/format';
import { toast } from '../../../lib/toast';
import { useAddToCart, useStoreInfo } from '../queries';
import StarRating from '../products/StarRating';
import SizePicker from './SizePicker';
import QuantityStepper from './QuantityStepper';
import AddedToCartDialog, { type AddedItem } from './AddedToCartDialog';
import { MAX_QTY, STOCK_TEXT, whatsappOrderLink } from './productText';

// Name, price, size, quantity and the buttons. Also a bar fixed to the bottom on phones
// once the main button has scrolled away.
export default function BuyBox({ product }: { product: ProductDetail }) {
  const firstAvailable = product.variants.find((v) => v.inStock) ?? product.variants[0];
  const [variantId, setVariantId] = useState(firstAvailable?.id);
  const [qty, setQty] = useState(1);
  const [added, setAdded] = useState<AddedItem | null>(null);
  const addToCart = useAddToCart();
  const { data: store } = useStoreInfo();

  const variant = product.variants.find((v) => v.id === variantId);
  const onSale = variant?.salePrice !== undefined && variant.salePrice < variant.price;
  const unitPrice = variant ? (onSale ? variant.salePrice! : variant.price) : undefined;
  const percentOff = variant && onSale ? Math.round(((variant.price - variant.salePrice!) / variant.price) * 100) : 0;
  const canBuy = Boolean(variant?.inStock);

  // Show the phone bar only while the main button is off screen
  const mainButton = useRef<HTMLButtonElement>(null);
  const [barVisible, setBarVisible] = useState(false);
  useEffect(() => {
    const el = mainButton.current;
    if (!el) return;
    const observer = new IntersectionObserver(([entry]) => setBarVisible(!entry.isIntersecting && entry.boundingClientRect.top < 0));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  function add() {
    if (!variant || !canBuy) return;
    addToCart.mutate(
      { variantId: variant.id, quantity: qty },
      {
        onSuccess: () =>
          setAdded({ name: product.name, sizeLabel: variant.label, quantity: qty, image: product.images[0]?.thumbUrl }),
        onError: (error) =>
          toast.error(error instanceof ApiError ? error.message : 'Could not add to cart. Please try again.'),
      },
    );
  }

  const whatsappLink =
    store?.whatsappLink && variant
      ? whatsappOrderLink(store.whatsappLink, `Hi, I'd like to order: ${product.name} – ${variant.label} × ${qty}`)
      : null;

  return (
    <div className="space-y-6">
      <div>
        {product.category && <p className="text-xs font-semibold uppercase tracking-wider text-sage">{product.category.name}</p>}
        <h1 className="mt-2 text-3xl font-semibold leading-tight tracking-tight md:text-4xl">{product.name}</h1>
        <div className="mt-3">
          <StarRating value={product.ratingAvg} count={product.ratingCount} size="md" />
        </div>
      </div>

      {unitPrice !== undefined && (
        <div>
          <p className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
            <span className={`text-3xl font-bold ${onSale ? 'text-danger' : ''}`}>{formatRs(unitPrice)}</span>
            {onSale && (
              <>
                <span className="text-lg text-muted line-through">
                  <span className="sr-only">was </span>
                  {formatRs(variant!.price)}
                </span>
                <span className="rounded-full bg-danger-soft px-2.5 py-1 text-xs font-semibold text-danger">Save {percentOff}%</span>
              </>
            )}
          </p>
          {onSale && product.sale && (
            <p className="mt-1 text-sm text-muted">
              {product.sale.promotionName}
              {product.sale.endsOn && ` · ends ${formatIsoDay(product.sale.endsOn)}`}
            </p>
          )}
        </div>
      )}

      {product.shortDescription && <p className="text-[15px] leading-relaxed text-ink/85">{product.shortDescription}</p>}

      {product.variants.length > 0 ? (
        <SizePicker
          variants={product.variants}
          selectedId={variantId}
          onSelect={(id) => {
            setVariantId(id);
            setQty(1);
          }}
        />
      ) : (
        <p className="text-sm text-muted">This product isn't available to order yet.</p>
      )}

      {variant && (
        <p className={`flex items-center gap-2 text-sm font-semibold ${STOCK_TEXT[variant.stockState].className}`}>
          <span className="h-2 w-2 rounded-full bg-current" aria-hidden="true" />
          {STOCK_TEXT[variant.stockState].label}
        </p>
      )}

      <div className="flex flex-wrap gap-3">
        <QuantityStepper value={qty} max={MAX_QTY} onChange={setQty} disabled={!canBuy} />
        <button ref={mainButton} type="button" onClick={add} disabled={!canBuy || addToCart.isPending} className="btn-primary min-w-48 flex-1 gap-2 py-3.5 text-base">
          <ShoppingBag className="h-5 w-5" aria-hidden="true" />
          {!canBuy ? 'Sold out' : addToCart.isPending ? 'Adding…' : 'Add to cart'}
        </button>
      </div>

      {whatsappLink && (
        <a href={whatsappLink} target="_blank" rel="noopener noreferrer" className="btn-secondary w-full gap-2 py-3">
          <MessageCircle className="h-5 w-5" aria-hidden="true" />
          Order on WhatsApp
        </a>
      )}

      {variant?.batch && (
        <div className="rounded-2xl border border-line bg-surface p-4 text-sm">
          <p className="flex items-center gap-2 font-semibold">
            <CalendarClock className="h-4 w-4 text-sage" aria-hidden="true" />
            Best before {formatIsoDay(variant.batch.expiryDate)}
          </p>
          <p className="mt-1 text-muted">
            Batch {variant.batch.batchNumber}
            {variant.batch.origin && ` · Origin: ${variant.batch.origin}`}
          </p>
          <p className="mt-1 text-xs text-muted">The batch you're most likely to receive for this size.</p>
        </div>
      )}

      <ul className="grid gap-3 text-sm sm:grid-cols-3">
        <li className="flex items-center gap-2"><Wallet className="h-4 w-4 shrink-0 text-sage" aria-hidden="true" /> Cash on delivery</li>
        <li className="flex items-center gap-2"><Truck className="h-4 w-4 shrink-0 text-sage" aria-hidden="true" /> Delivery across Pakistan</li>
        <li className="flex items-center gap-2"><PackageCheck className="h-4 w-4 shrink-0 text-sage" aria-hidden="true" /> Track your order</li>
      </ul>

      {/* Phone: price and button stay in reach. Rendered at the end of <body>, so the
          spacing classes of this column don't move it. */}
      {createPortal(
        <div
          className={`fixed inset-x-0 bottom-0 z-20 border-t border-line bg-canvas/95 px-4 py-3 backdrop-blur transition-[translate,visibility] duration-200 md:hidden ${
            barVisible ? 'visible translate-y-0' : 'invisible translate-y-full'
          }`}
          aria-hidden={!barVisible}
        >
          <div className="flex items-center gap-3">
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold">{variant?.label}</p>
              {unitPrice !== undefined && (
                <p className={`text-base font-bold ${onSale ? 'text-danger' : ''}`}>{formatRs(unitPrice)}</p>
              )}
            </div>
            <button
              type="button"
              onClick={add}
              disabled={!canBuy || addToCart.isPending}
              tabIndex={barVisible ? 0 : -1}
              className="btn-primary gap-2 px-6 py-3"
            >
              <ShoppingBag className="h-4 w-4" aria-hidden="true" />
              {canBuy ? 'Add to cart' : 'Sold out'}
            </button>
          </div>
        </div>,
        document.body,
      )}

      <AddedToCartDialog item={added} cart={addToCart.data} onClose={() => setAdded(null)} />
    </div>
  );
}
