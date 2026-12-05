import { useEffect, useRef } from 'react';
import { Link, NavLink } from 'react-router';
import { ChevronRight, MessageCircle, PackageSearch, X } from 'lucide-react';
import ThemeToggle from '../../../components/ui/ThemeToggle';
import StoreBrand from './StoreBrand';
import { useStoreCategories, useStoreInfo } from '../queries';

// Slide-in menu for phones. A native <dialog>, so focus stays inside and Escape closes it.
export default function MobileMenu({ open, onClose }: { open: boolean; onClose: () => void }) {
  const ref = useRef<HTMLDialogElement>(null);
  const { data: categories = [] } = useStoreCategories();
  const { data: store } = useStoreInfo();

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    if (!open && dialog.open) dialog.close();
  }, [open]);

  const rowClass = ({ isActive }: { isActive: boolean }) =>
    `flex items-center justify-between rounded-xl px-3 py-3 text-base transition-colors hover:bg-sage-soft ${
      isActive ? 'bg-sage-soft font-semibold' : ''
    }`;

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      onClick={(e) => e.target === ref.current && onClose()} // tap outside the panel
      aria-label="Menu"
      className="m-0 h-dvh max-h-none w-[min(22rem,88vw)] max-w-none bg-transparent p-0 backdrop:bg-ink/40 open:animate-[slide-in_0.25s_ease-out]"
    >
      <div className="flex h-full flex-col bg-canvas text-ink">
        <div className="flex items-center justify-between border-b border-line px-4 py-3">
          <StoreBrand onNavigate={onClose} />
          <button
            type="button"
            onClick={onClose}
            aria-label="Close menu"
            className="inline-flex h-10 w-10 items-center justify-center rounded-full hover:bg-sage-soft focus-visible:outline-2 focus-visible:outline-sage"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav aria-label="Shop" className="flex-1 overflow-y-auto px-3 py-4">
          <p className="px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-muted">Shop</p>
          <NavLink to="/shop" onClick={onClose} className={rowClass}>
            All products <ChevronRight className="h-4 w-4 text-muted" aria-hidden="true" />
          </NavLink>
          {categories.map((c) => (
            <NavLink key={c._id} to={`/category/${c.slug}`} onClick={onClose} className={rowClass}>
              {c.name} <ChevronRight className="h-4 w-4 text-muted" aria-hidden="true" />
            </NavLink>
          ))}

          <p className="mt-6 px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-muted">Help</p>
          <NavLink to="/track-order" onClick={onClose} className={rowClass}>
            <span className="inline-flex items-center gap-2">
              <PackageSearch className="h-4 w-4 text-sage" aria-hidden="true" /> Track your order
            </span>
          </NavLink>
          {store?.whatsappLink && (
            <a
              href={store.whatsappLink}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-2 rounded-xl px-3 py-3 text-base hover:bg-sage-soft"
            >
              <MessageCircle className="h-4 w-4 text-sage" aria-hidden="true" /> Chat on WhatsApp
            </a>
          )}
        </nav>

        <div className="flex items-center justify-between border-t border-line px-4 py-3 text-sm text-muted">
          <Link to="/cart" onClick={onClose} className="underline-offset-4 hover:underline">
            View cart
          </Link>
          <ThemeToggle />
        </div>
      </div>
    </dialog>
  );
}
