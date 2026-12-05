import { Link } from 'react-router';
import { ShoppingBag } from 'lucide-react';
import { useCart } from '../queries';

export default function CartButton() {
  const { data: cart } = useCart();
  const count = cart?.itemCount ?? 0;
  const label = count === 0 ? 'Cart, empty' : `Cart, ${count} item${count === 1 ? '' : 's'}`;

  return (
    <Link
      to="/cart"
      aria-label={label}
      className="relative inline-flex h-10 w-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-sage-soft focus-visible:outline-2 focus-visible:outline-sage"
    >
      <ShoppingBag className="h-5 w-5" aria-hidden="true" />
      {count > 0 && (
        <span className="absolute -right-0.5 -top-0.5 flex h-5 min-w-5 items-center justify-center rounded-full bg-sage px-1 text-[11px] font-semibold text-canvas">
          {count > 99 ? '99+' : count}
        </span>
      )}
    </Link>
  );
}
