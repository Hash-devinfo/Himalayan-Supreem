import { useEffect, useState, type ReactNode } from 'react';
import { Link, useParams, useSearchParams } from 'react-router';
import { ChevronRight, PackageOpen, SlidersHorizontal } from 'lucide-react';
import Pagination from '../../components/ui/Pagination';
import { ApiError } from '../../api/client';
import ProductGrid, { ProductGridSkeleton } from '../../features/storefront/products/ProductGrid';
import FilterPanel from '../../features/storefront/products/FilterPanel';
import FilterDrawer from '../../features/storefront/products/FilterDrawer';
import {
  activeFilterCount,
  PAGE_SIZE,
  readListingParams,
  SORT_OPTIONS,
} from '../../features/storefront/products/listingParams';
import { useProducts, useStoreCategory } from '../../features/storefront/queries';
import NotFoundPage from './NotFoundPage';
import { STORE_NAME } from '../../lib/store';

type Mode = 'all' | 'category' | 'search';

// One page for /shop, /category/:slug and /search?q=…
export default function ProductListingPage({ mode }: { mode: Mode }) {
  const { slug } = useParams();
  const [params, setParams] = useSearchParams();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const filters = readListingParams(params);
  const search = mode === 'search' ? (params.get('q') ?? '').trim() : '';

  const category = useStoreCategory(mode === 'category' ? slug : undefined);
  const products = useProducts({
    ...filters,
    category: mode === 'category' ? slug : undefined,
    search: search || undefined,
    limit: PAGE_SIZE,
  });

  const title =
    mode === 'search' ? (search ? `Results for “${search}”` : 'Search') : mode === 'category' ? (category.data?.name ?? '') : 'All products';

  useEffect(() => {
    document.title = title ? `${title} – ${STORE_NAME}` : STORE_NAME;
  }, [title]);

  if (mode === 'category' && category.error instanceof ApiError && category.error.status === 404) {
    return <NotFoundPage />;
  }

  function setParam(key: string, value: string | undefined, keepPage = false) {
    setParams((prev) => {
      const next = new URLSearchParams(prev);
      if (value) next.set(key, value);
      else next.delete(key);
      if (!keepPage) next.delete('page');
      return next;
    });
  }

  function goToPage(page: number) {
    setParam('page', page > 1 ? String(page) : undefined, true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  const data = products.data;
  const count = activeFilterCount(filters);
  const sortValue = filters.sort ?? (search ? 'relevance' : 'newest');

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 md:px-6 md:py-10">
      <nav aria-label="Breadcrumb" className="mb-4 text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-1">
          <li><Link to="/" className="hover:text-ink">Home</Link></li>
          <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" /></li>
          {mode === 'category' ? (
            <>
              <li><Link to="/shop" className="hover:text-ink">Shop</Link></li>
              <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" /></li>
              <li aria-current="page" className="text-ink">{category.data?.name ?? '…'}</li>
            </>
          ) : (
            <li aria-current="page" className="text-ink">{mode === 'search' ? 'Search' : 'Shop'}</li>
          )}
        </ol>
      </nav>

      <header className="mb-8">
        <h1 className="text-3xl font-semibold tracking-tight md:text-4xl">{title || ' '}</h1>
        {mode === 'category' && category.data?.description && (
          <p className="mt-3 max-w-2xl text-muted">{category.data.description}</p>
        )}
      </header>

      <div className="lg:grid lg:grid-cols-[15rem_1fr] lg:gap-10">
        <aside className="hidden lg:block" aria-label="Filters">
          <div className="sticky top-36">
            <FilterPanel showCategories />
          </div>
        </aside>

        <section aria-label="Products" aria-busy={products.isFetching}>
          <div className="mb-5 flex items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="btn-secondary gap-2 px-4 py-2 lg:hidden"
            >
              <SlidersHorizontal className="h-4 w-4" aria-hidden="true" />
              Filters{count > 0 && ` (${count})`}
            </button>
            <p className="hidden text-sm text-muted lg:block" aria-live="polite">
              {data ? `${data.total} product${data.total === 1 ? '' : 's'}` : ' '}
            </p>
            <label className="flex items-center gap-2 text-sm">
              <span className="hidden text-muted sm:inline">Sort by</span>
              <select
                value={sortValue}
                onChange={(e) => setParam('sort', e.target.value)}
                className="rounded-full border border-line bg-surface px-3 py-2 text-sm focus:border-sage focus:outline-none focus:ring-2 focus:ring-sage/25"
              >
                {SORT_OPTIONS.filter((o) => !o.searchOnly || search).map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            </label>
          </div>

          {mode === 'search' && !search ? (
            <EmptyState title="What are you looking for?" text="Type a product name in the search box above." />
          ) : products.isPending ? (
            <ProductGridSkeleton />
          ) : products.isError ? (
            <EmptyState
              title="We couldn't load the products"
              text="Please check your connection and try again."
              action={<button type="button" onClick={() => products.refetch()} className="btn-primary">Try again</button>}
            />
          ) : data && data.items.length === 0 ? (
            <EmptyState
              title={search ? `Nothing found for “${search}”` : 'No products match'}
              text={count > 0 ? 'Try removing a filter.' : search ? 'Check the spelling or try a shorter word.' : 'New products are coming soon.'}
              action={<Link to="/shop" className="btn-secondary">See all products</Link>}
            />
          ) : (
            data && (
              <div className={products.isPlaceholderData ? 'opacity-60 transition-opacity' : ''}>
                <ProductGrid products={data.items} />
                {data.totalPages > 1 && (
                  <div className="mt-10">
                    <Pagination page={data.page} pages={data.totalPages} total={data.total} noun="products" onPage={goToPage} />
                  </div>
                )}
              </div>
            )
          )}
        </section>
      </div>

      <FilterDrawer open={drawerOpen} onClose={() => setDrawerOpen(false)} total={data?.total} showCategories />
    </div>
  );
}

function EmptyState({ title, text, action }: { title: string; text: string; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-line px-6 py-16 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-sage-soft text-sage">
        <PackageOpen className="h-7 w-7" aria-hidden="true" />
      </span>
      <h2 className="mt-4 text-lg font-semibold">{title}</h2>
      <p className="mt-1 text-sm text-muted">{text}</p>
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}
