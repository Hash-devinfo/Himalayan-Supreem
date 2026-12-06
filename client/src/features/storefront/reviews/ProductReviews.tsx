import { useState } from 'react';
import { BadgeCheck, MessageSquareQuote } from 'lucide-react';
import Pagination from '../../../components/ui/Pagination';
import { formatIsoDay } from '../../../lib/format';
import { useProductReviews } from '../queries';
import StarRating from '../products/StarRating';

// Published reviews on the product page. Only customers with a delivered order can write one.
export default function ProductReviews({ slug }: { slug: string }) {
  const [page, setPage] = useState(1);
  const { data, isPending, isError } = useProductReviews(slug, page);

  if (isPending || isError || !data) return null; // the page works without them

  const { summary } = data;

  return (
    <section aria-labelledby="reviews-heading" className="scroll-mt-36" id="reviews">
      <h2 id="reviews-heading" className="text-xl font-semibold tracking-tight">Customer reviews</h2>

      {summary.count === 0 ? (
        <div className="mt-4 flex items-center gap-4 rounded-2xl border border-dashed border-line p-6 text-sm text-muted">
          <MessageSquareQuote className="h-8 w-8 shrink-0 text-sage" aria-hidden="true" />
          <p>No reviews yet. Customers can review this product once their order has been delivered.</p>
        </div>
      ) : (
        <div className="mt-5 grid gap-8 md:grid-cols-[16rem_1fr]">
          <div>
            <p className="text-5xl font-bold">{summary.average?.toFixed(1)}</p>
            <div className="mt-2">
              <StarRating value={summary.average ?? 0} count={summary.count} size="md" />
            </div>
            <p className="mt-1 text-sm text-muted">
              Based on {summary.count} review{summary.count === 1 ? '' : 's'}
            </p>
            <ul className="mt-5 space-y-1.5">
              {(['5', '4', '3', '2', '1'] as const).map((stars) => {
                const count = summary.breakdown[stars] ?? 0;
                const percent = summary.count ? (count / summary.count) * 100 : 0;
                return (
                  <li key={stars} className="flex items-center gap-3 text-sm">
                    <span className="w-10 shrink-0 text-muted">{stars} star</span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-line" aria-hidden="true">
                      <span className="block h-full rounded-full bg-warning" style={{ width: `${percent}%` }} />
                    </span>
                    <span className="w-6 shrink-0 text-right tabular-nums text-muted">{count}</span>
                    <span className="sr-only">{count} reviews with {stars} stars</span>
                  </li>
                );
              })}
            </ul>
          </div>

          <div className={data && page !== data.page ? 'opacity-60' : ''}>
            <ul className="divide-y divide-line border-y border-line">
              {data.reviews.map((r, i) => (
                <li key={`${r.date}-${r.displayName}-${i}`} className="py-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <StarRating value={r.rating} count={1} single />
                    <span className="text-xs text-muted">{formatIsoDay(r.date)}</span>
                  </div>
                  {r.title && <p className="mt-2 font-semibold">{r.title}</p>}
                  {r.body && <p className="mt-1 whitespace-pre-line text-[15px] leading-relaxed text-ink/85">{r.body}</p>}
                  <p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                    <span className="font-semibold text-ink">{r.displayName}</span>
                    {r.verifiedPurchase && (
                      <span className="inline-flex items-center gap-1 text-sage">
                        <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" /> Verified purchase
                      </span>
                    )}
                    <span>Size: {r.variantLabel}</span>
                  </p>
                </li>
              ))}
            </ul>
            {data.totalPages > 1 && (
              <div className="mt-6">
                <Pagination page={data.page} pages={data.totalPages} total={data.total} noun="reviews" onPage={setPage} />
              </div>
            )}
          </div>
        </div>
      )}
    </section>
  );
}
