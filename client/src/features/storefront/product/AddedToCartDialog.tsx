import { Link } from 'react-router';
import { CircleCheck } from 'lucide-react';
import Modal from '../../../components/ui/Modal';
import { formatRs } from '../../../lib/format';
import type { CartView } from '../../../api/cart';

export interface AddedItem {
  name: string;
  sizeLabel: string;
  quantity: number;
  image?: string;
}

// Confirms what went into the cart and offers the next step
export default function AddedToCartDialog({
  item,
  cart,
  onClose,
}: {
  item: AddedItem | null;
  cart: CartView | undefined;
  onClose: () => void;
}) {
  return (
    <Modal open={item !== null} onClose={onClose} title="Added to your cart">
      {item && (
        <>
          <div className="flex items-center gap-4">
            {item.image ? (
              <img src={item.image} alt="" className="h-16 w-16 rounded-xl object-cover" />
            ) : (
              <span className="h-16 w-16 rounded-xl bg-sage-soft" />
            )}
            <div className="min-w-0 flex-1">
              <p className="font-semibold">{item.name}</p>
              <p className="text-sm text-muted">
                {item.sizeLabel} · Qty {item.quantity}
              </p>
            </div>
            <CircleCheck className="h-6 w-6 shrink-0 text-sage" aria-hidden="true" />
          </div>
          {cart && (
            <p className="mt-5 flex justify-between border-t border-line pt-4 text-sm">
              <span className="text-muted">
                Cart: {cart.itemCount} item{cart.itemCount === 1 ? '' : 's'}
              </span>
              <span className="font-semibold">{formatRs(cart.subtotal)}</span>
            </p>
          )}
          <div className="mt-5 grid gap-2 sm:grid-cols-2">
            <button type="button" onClick={onClose} className="btn-secondary py-3">
              Continue shopping
            </button>
            <Link to="/cart" className="btn-primary py-3">
              View cart
            </Link>
          </div>
        </>
      )}
    </Modal>
  );
}
