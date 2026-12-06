import type { ProductListQuery } from '../../../api/storefront';
import ProductGrid, { ProductGridSkeleton } from '../products/ProductGrid';
import { useProducts } from '../queries';
import { SectionHeading } from './CategoryTiles';

// A titled row of product cards. Hidden when the list is empty.
export default function ProductRow({
  id,
  title,
  query,
  link,
}: {
  id: string;
  title: string;
  query: ProductListQuery;
  link?: { to: string; label: string };
}) {
  const { data, isPending } = useProducts(query);
  if (!isPending && (!data || data.items.length === 0)) return null;

  return (
    <section aria-labelledby={id} className="mx-auto max-w-7xl px-4 md:px-6">
      <SectionHeading id={id} title={title} link={link} />
      {isPending ? <ProductGridSkeleton count={4} /> : <ProductGrid products={data!.items} />}
    </section>
  );
}
