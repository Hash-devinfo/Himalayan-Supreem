import { useEffect } from 'react';
import Skeleton from '../../components/ui/Skeleton';
import { STORE_NAME } from '../../lib/store';
import { useStoreCategories, useStoreHome, useStoreInfo } from '../../features/storefront/queries';
import HomeHero from '../../features/storefront/home/HomeHero';
import TrustStrip from '../../features/storefront/home/TrustStrip';
import CategoryTiles from '../../features/storefront/home/CategoryTiles';
import ProductRow from '../../features/storefront/home/ProductRow';
import AboutSection from '../../features/storefront/home/AboutSection';
import FaqSection from '../../features/storefront/home/FaqSection';
import LatestReviews from '../../features/storefront/home/LatestReviews';

// Built from Admin → Home page. Every section is hidden until it has content.
export default function HomePage() {
  const { data: home, isPending } = useStoreHome();
  const { data: store } = useStoreInfo();
  const { data: categories = [] } = useStoreCategories();
  const storeName = store?.name || STORE_NAME;

  useEffect(() => {
    document.title = storeName;
  }, [storeName]);

  if (isPending) {
    return (
      <div className="mx-auto max-w-7xl space-y-8 px-4 py-10 md:px-6">
        <Skeleton className="h-80 rounded-3xl" />
        <Skeleton className="h-40 rounded-3xl" />
      </div>
    );
  }

  return (
    <div className="space-y-16 pb-8 md:space-y-24">
      <div>
        <HomeHero hero={home?.hero} storeName={storeName} />
        <TrustStrip items={home?.trustItems ?? []} />
      </div>
      <CategoryTiles categories={categories} />
      <ProductRow id="featured-heading" title="Featured" query={{ featured: true, sort: 'featured', limit: 8 }} link={{ to: '/shop?sort=featured', label: 'See all' }} />
      <ProductRow id="best-heading" title="Best sellers" query={{ sort: 'best_selling', inStock: true, limit: 4 }} link={{ to: '/shop?sort=best_selling', label: 'See all' }} />
      <LatestReviews />
      {home?.about && <AboutSection about={home.about} />}
      <FaqSection faqs={home?.faqs ?? []} />
    </div>
  );
}
