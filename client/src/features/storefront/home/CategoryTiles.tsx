import { Link } from 'react-router';
import { ArrowRight, Leaf } from 'lucide-react';
import type { PublicCategory } from '../../../api/storefront';

// One tile per active category, with its photo (or a soft colour until a photo is added)
export default function CategoryTiles({ categories }: { categories: PublicCategory[] }) {
  if (categories.length === 0) return null;
  return (
    <section aria-labelledby="cats-heading" className="mx-auto max-w-7xl px-4 md:px-6">
      <SectionHeading id="cats-heading" title="Shop by category" link={{ to: '/shop', label: 'All products' }} />
      <ul className="grid grid-cols-2 gap-3 sm:gap-5 lg:grid-cols-3">
        {categories.map((c) => (
          <li key={c._id}>
            <Link to={`/category/${c.slug}`} className="group relative block aspect-[4/5] overflow-hidden rounded-3xl bg-sage-soft sm:aspect-[4/3]">
              {c.image ? (
                <img src={c.image.url} alt={c.image.alt} loading="lazy" className="h-full w-full object-cover transition-transform duration-700 group-hover:scale-105" />
              ) : (
                <span className="flex h-full items-center justify-center text-sage/40">
                  <Leaf className="h-16 w-16" aria-hidden="true" />
                </span>
              )}
              <span className="absolute inset-0 bg-gradient-to-t from-black/65 via-black/10 to-transparent" aria-hidden="true" />
              <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-4 text-white sm:p-6">
                <span>
                  <span className="block text-lg font-semibold sm:text-2xl">{c.name}</span>
                  {c.productCount > 0 && (
                    <span className="text-xs text-white/80 sm:text-sm">
                      {c.productCount} product{c.productCount === 1 ? '' : 's'}
                    </span>
                  )}
                </span>
                <span className="hidden h-10 w-10 shrink-0 items-center justify-center rounded-full bg-white/20 backdrop-blur transition-colors group-hover:bg-white group-hover:text-neutral-900 sm:flex">
                  <ArrowRight className="h-5 w-5" aria-hidden="true" />
                </span>
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function SectionHeading({ id, title, link }: { id: string; title: string; link?: { to: string; label: string } }) {
  return (
    <div className="mb-6 flex items-end justify-between gap-4 md:mb-8">
      <h2 id={id} className="text-2xl font-semibold tracking-tight md:text-3xl">{title}</h2>
      {link && (
        <Link to={link.to} className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-sage underline-offset-4 hover:underline">
          {link.label} <ArrowRight className="h-4 w-4" aria-hidden="true" />
        </Link>
      )}
    </div>
  );
}
