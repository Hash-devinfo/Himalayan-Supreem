import { Link } from 'react-router';
import { BadgeCheck, Quote } from 'lucide-react';
import { formatIsoDay } from '../../../lib/format';
import StarRating from '../products/StarRating';
import { useLatestReviews } from '../queries';
import { SectionHeading } from './CategoryTiles';

// The newest published reviews (only customers with a delivered order can write one).
// Shown as they are, good or bad; hidden while there are none.
export default function LatestReviews() {
  const { data: reviews } = useLatestReviews();
  if (!reviews || reviews.length === 0) return null;

  return (
    <section aria-labelledby="latest-reviews-heading" className="mx-auto max-w-7xl px-4 md:px-6">
      <SectionHeading id="latest-reviews-heading" title="What customers say" />
      <ul className="-mx-4 flex snap-x snap-mandatory gap-4 overflow-x-auto px-4 pb-2 [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-2 md:overflow-visible md:px-0 lg:grid-cols-3 [&::-webkit-scrollbar]:hidden">
        {reviews.map((r, i) => (
          <li key={`${r.product.slug}-${r.date}-${i}`} className="w-[85%] shrink-0 snap-start sm:w-[60%] md:w-auto">
            <figure className="flex h-full flex-col rounded-3xl border border-line bg-surface p-6">
              <div className="flex items-center justify-between gap-2">
                <StarRating value={r.rating} count={1} size="md" single />
                <Quote className="h-6 w-6 text-sage/30" aria-hidden="true" />
              </div>
              <blockquote className="mt-4 flex-1">
                {r.title && <p className="font-semibold">{r.title}</p>}
                {r.body && <p className="mt-1 line-clamp-5 whitespace-pre-line text-[15px] leading-relaxed text-ink/85">{r.body}</p>}
              </blockquote>
              <figcaption className="mt-5 border-t border-line pt-4 text-sm">
                <p className="flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-semibold">{r.displayName}</span>
                  {r.verifiedPurchase && (
                    <span className="inline-flex items-center gap-1 text-xs text-sage">
                      <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> Verified purchase
                    </span>
                  )}
                </p>
                <p className="mt-1 text-xs text-muted">
                  <Link to={`/products/${r.product.slug}`} className="font-medium text-ink underline-offset-2 hover:underline">
                    {r.product.name}
                  </Link>{' '}
                  · {r.variantLabel} · {formatIsoDay(r.date)}
                </p>
              </figcaption>
            </figure>
          </li>
        ))}
      </ul>
    </section>
  );
}
