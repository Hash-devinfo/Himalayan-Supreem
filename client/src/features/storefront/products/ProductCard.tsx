import { Link } from 'react-router';
import { ImageOff } from 'lucide-react';
import type { ProductCardData } from '../../../api/storefront';
import StarRating from './StarRating';
import { cardPrice } from './productPrice';

export default function ProductCard({ product }: { product: ProductCardData }) {
  const price = cardPrice(product);
  const to = `/products/${product.slug}`;

  return (
    <article className="group relative flex w-full flex-col overflow-hidden rounded-2xl border border-line bg-surface transition-shadow hover:shadow-lg hover:shadow-ink/5">
      <div className="relative aspect-square overflow-hidden bg-sage-soft">
        {product.image ? (
          <img
            src={product.image.url}
            alt={product.image.alt}
            loading="lazy"
            className={`h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 ${product.inStock ? '' : 'opacity-60'}`}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-muted">
            <ImageOff className="h-8 w-8" aria-hidden="true" />
          </div>
        )}
        <div className="absolute left-3 top-3 flex flex-col items-start gap-1.5">
          {price && price.percentOff > 0 && product.inStock && (
            <span className="rounded-full bg-danger px-2.5 py-1 text-xs font-semibold text-canvas">Save {price.percentOff}%</span>
          )}
          {!product.inStock && (
            <span className="rounded-full bg-ink/80 px-2.5 py-1 text-xs font-semibold text-canvas">Out of stock</span>
          )}
        </div>
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-4">
        {product.category && <p className="text-xs font-medium uppercase tracking-wider text-sage">{product.category.name}</p>}
        <h3 className="font-semibold leading-snug">
          {/* The link covers the whole card */}
          <Link to={to} className="after:absolute after:inset-0 focus-visible:outline-none group-focus-within:underline">
            {product.name}
          </Link>
        </h3>
        <StarRating value={product.ratingAvg} count={product.ratingCount} />
        {product.shortDescription && <p className="line-clamp-2 text-sm text-muted">{product.shortDescription}</p>}
        {price && (
          <p className="mt-auto flex flex-wrap items-baseline gap-x-2 pt-2">
            <span className={`text-base font-bold ${price.was ? 'text-danger' : ''}`}>{price.text}</span>
            {price.was && (
              <span className="text-sm text-muted line-through">
                <span className="sr-only">was </span>
                {price.was}
              </span>
            )}
          </p>
        )}
      </div>
    </article>
  );
}
