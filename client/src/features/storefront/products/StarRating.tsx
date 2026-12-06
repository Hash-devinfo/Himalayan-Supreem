import { Star } from 'lucide-react';

// Five stars filled to the average, with the number of reviews. Hidden when there are none.
export default function StarRating({
  value,
  count,
  size = 'sm',
  single = false,
}: {
  value: number;
  count: number;
  size?: 'sm' | 'md';
  single?: boolean; // one review's own rating: no count shown
}) {
  if (count === 0) return null;
  const icon = size === 'sm' ? 'h-3.5 w-3.5' : 'h-4 w-4';
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-muted">
      <span className="relative inline-flex" aria-hidden="true">
        <span className="flex text-line">
          {[0, 1, 2, 3, 4].map((i) => <Star key={i} className={`${icon} fill-current`} />)}
        </span>
        <span className="absolute inset-0 flex overflow-hidden text-warning" style={{ width: `${(value / 5) * 100}%` }}>
          {[0, 1, 2, 3, 4].map((i) => <Star key={i} className={`${icon} shrink-0 fill-current`} />)}
        </span>
      </span>
      {single ? (
        <span className="sr-only">Rated {value} out of 5</span>
      ) : (
        <>
          <span aria-hidden="true">({count})</span>
          <span className="sr-only">Rated {value.toFixed(1)} out of 5 from {count} reviews</span>
        </>
      )}
    </span>
  );
}
