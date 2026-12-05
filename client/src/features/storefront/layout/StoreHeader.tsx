import { useState } from 'react';
import { NavLink } from 'react-router';
import { Menu, Search, X } from 'lucide-react';
import ThemeToggle from '../../../components/ui/ThemeToggle';
import Skeleton from '../../../components/ui/Skeleton';
import StoreBrand from './StoreBrand';
import CartButton from './CartButton';
import SearchForm from './SearchForm';
import MobileMenu from './MobileMenu';
import { useStoreCategories } from '../queries';

const iconButton =
  'inline-flex h-10 w-10 items-center justify-center rounded-full text-ink transition-colors hover:bg-sage-soft focus-visible:outline-2 focus-visible:outline-sage';

const navClass = ({ isActive }: { isActive: boolean }) =>
  `relative py-3 text-sm transition-colors hover:text-ink after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:rounded-full after:transition-colors ${
    isActive ? 'font-semibold text-ink after:bg-sage' : 'text-muted after:bg-transparent'
  }`;

export default function StoreHeader() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const { data: categories, isPending } = useStoreCategories();

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-canvas/90 backdrop-blur supports-[backdrop-filter]:bg-canvas/80">
      <div className="mx-auto flex max-w-7xl items-center gap-3 px-4 py-3 md:gap-6 md:px-6">
        <button type="button" onClick={() => setMenuOpen(true)} aria-label="Open menu" className={`${iconButton} -ml-2 md:hidden`}>
          <Menu className="h-5 w-5" aria-hidden="true" />
        </button>

        <StoreBrand />

        <SearchForm className="mx-auto hidden w-full max-w-md md:block" />

        <div className="ml-auto flex items-center gap-1 md:ml-0">
          <button
            type="button"
            onClick={() => setSearchOpen((v) => !v)}
            aria-label={searchOpen ? 'Close search' : 'Search'}
            aria-expanded={searchOpen}
            className={`${iconButton} md:hidden`}
          >
            {searchOpen ? <X className="h-5 w-5" aria-hidden="true" /> : <Search className="h-5 w-5" aria-hidden="true" />}
          </button>
          <span className="mr-1 hidden lg:block">
            <ThemeToggle />
          </span>
          <CartButton />
        </div>
      </div>

      {searchOpen && (
        <div className="border-t border-line px-4 py-3 md:hidden">
          <SearchForm autoFocus onSearched={() => setSearchOpen(false)} />
        </div>
      )}

      {/* Category menu (desktop and tablet) */}
      <nav aria-label="Categories" className="hidden border-t border-line md:block">
        <div className="mx-auto flex max-w-7xl items-center gap-7 overflow-x-auto px-6">
          <NavLink to="/shop" className={navClass}>
            All products
          </NavLink>
          {isPending
            ? [0, 1, 2].map((i) => <Skeleton key={i} className="h-4 w-20" />)
            : categories?.map((c) => (
                <NavLink key={c._id} to={`/category/${c.slug}`} className={navClass}>
                  {c.name}
                </NavLink>
              ))}
          <NavLink to="/track-order" className={`${navClass({ isActive: false })} ml-auto shrink-0`}>
            Track order
          </NavLink>
        </div>
      </nav>

      <MobileMenu open={menuOpen} onClose={() => setMenuOpen(false)} />
    </header>
  );
}
