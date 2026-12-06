import { useEffect } from 'react';
import { Link, useParams } from 'react-router';
import { Check, ChevronRight } from 'lucide-react';
import { ApiError } from '../../api/client';
import Skeleton from '../../components/ui/Skeleton';
import { STORE_NAME } from '../../lib/store';
import { useProduct, useRelatedProducts } from '../../features/storefront/queries';
import ProductGallery from '../../features/storefront/product/ProductGallery';
import BuyBox from '../../features/storefront/product/BuyBox';
import ProductDetails from '../../features/storefront/product/ProductDetails';
import CertificateList from '../../features/storefront/product/CertificateViewer';
import ProductGrid from '../../features/storefront/products/ProductGrid';
import ProductReviews from '../../features/storefront/reviews/ProductReviews';
import NotFoundPage from './NotFoundPage';

export default function ProductPage() {
  const { slug } = useParams();
  const { data: product, isPending, error, refetch } = useProduct(slug);
  const related = useRelatedProducts(slug);

  useEffect(() => {
    if (product) document.title = `${product.seo?.title || product.name} – ${STORE_NAME}`;
  }, [product]);

  if (error instanceof ApiError && error.status === 404) return <NotFoundPage />;

  if (error) {
    return (
      <div className="mx-auto max-w-7xl px-4 py-24 text-center md:px-6">
        <h1 className="text-2xl font-semibold">We couldn't load this product</h1>
        <p className="mt-2 text-muted">Please check your connection and try again.</p>
        <button type="button" onClick={() => refetch()} className="btn-primary mt-6">Try again</button>
      </div>
    );
  }

  if (isPending || !product) return <ProductPageSkeleton />;

  return (
    <div className="mx-auto max-w-7xl px-4 py-6 md:px-6 md:py-10">
      <nav aria-label="Breadcrumb" className="mb-6 text-sm text-muted">
        <ol className="flex flex-wrap items-center gap-1">
          <li><Link to="/" className="hover:text-ink">Home</Link></li>
          <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" /></li>
          {product.category ? (
            <li><Link to={`/category/${product.category.slug}`} className="hover:text-ink">{product.category.name}</Link></li>
          ) : (
            <li><Link to="/shop" className="hover:text-ink">Shop</Link></li>
          )}
          <li aria-hidden="true"><ChevronRight className="h-3.5 w-3.5" /></li>
          <li aria-current="page" className="max-w-[50vw] truncate text-ink">{product.name}</li>
        </ol>
      </nav>

      <div className="grid gap-8 md:grid-cols-2 lg:gap-14">
        <div className="md:sticky md:top-36 md:self-start">
          <ProductGallery images={product.images} name={product.name} />
        </div>
        {/* key: a different product starts with its own size and quantity */}
        <BuyBox key={product.id} product={product} />
      </div>

      <div className="mt-14 grid gap-12 lg:grid-cols-[1fr_22rem] lg:gap-14">
        <div className="space-y-12">
          <ProductDetails product={product} />
          <CertificateList certificates={product.certificates} />
          <ProductReviews slug={product.slug} />
        </div>
        {product.claims.length > 0 && (
          <aside aria-labelledby="claims-heading" className="h-fit rounded-3xl bg-sage-soft p-6">
            <h2 id="claims-heading" className="text-lg font-semibold">Why you'll like it</h2>
            <ul className="mt-4 space-y-3">
              {product.claims.map((claim) => (
                <li key={claim} className="flex gap-3 text-[15px]">
                  <Check className="mt-0.5 h-5 w-5 shrink-0 text-sage" aria-hidden="true" />
                  {claim}
                </li>
              ))}
            </ul>
          </aside>
        )}
      </div>

      {related.data && related.data.length > 0 && (
        <section aria-labelledby="related-heading" className="mt-20">
          <div className="mb-6 flex items-end justify-between gap-4">
            <h2 id="related-heading" className="text-2xl font-semibold tracking-tight">You may also like</h2>
            {product.category && (
              <Link to={`/category/${product.category.slug}`} className="text-sm font-semibold text-sage underline-offset-4 hover:underline">
                See all
              </Link>
            )}
          </div>
          <ProductGrid products={related.data} />
        </section>
      )}
    </div>
  );
}

function ProductPageSkeleton() {
  return (
    <div className="mx-auto max-w-7xl px-4 py-10 md:px-6" aria-busy="true" aria-label="Loading product">
      <div className="grid gap-8 md:grid-cols-2 lg:gap-14">
        <Skeleton className="aspect-square rounded-3xl" />
        <div className="space-y-4">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-10 w-3/4" />
          <Skeleton className="h-8 w-32" />
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-14 w-full rounded-full" />
        </div>
      </div>
    </div>
  );
}
