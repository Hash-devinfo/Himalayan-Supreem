import type { ProductListQuery, ProductSort } from '../../../api/storefront';

export const PAGE_SIZE = 24;

export const SORT_OPTIONS: { value: ProductSort; label: string; searchOnly?: boolean }[] = [
  { value: 'relevance', label: 'Best match', searchOnly: true },
  { value: 'featured', label: 'Featured' },
  { value: 'newest', label: 'Newest' },
  { value: 'best_selling', label: 'Best selling' },
  { value: 'top_rated', label: 'Top rated' },
  { value: 'price_asc', label: 'Price: low to high' },
  { value: 'price_desc', label: 'Price: high to low' },
  { value: 'name', label: 'Name: A to Z' },
];

const SORTS = new Set<string>(SORT_OPTIONS.map((o) => o.value));

function wholeNumber(text: string | null): number | undefined {
  if (!text || !/^\d+$/.test(text)) return undefined;
  return Number(text);
}

// The filters live in the page address (?size=250-g&inStock=1&page=2), so Back and shared links work
export function readListingParams(params: URLSearchParams) {
  const sort = params.get('sort');
  const page = wholeNumber(params.get('page'));
  return {
    minPrice: wholeNumber(params.get('minPrice')),
    maxPrice: wholeNumber(params.get('maxPrice')),
    size: params.get('size') || undefined,
    inStock: params.get('inStock') === '1' || undefined,
    sort: sort && SORTS.has(sort) ? (sort as ProductSort) : undefined,
    page: page && page > 0 ? page : 1,
  } satisfies ProductListQuery;
}

// Number of filters in use (shown on the phone "Filters" button)
export function activeFilterCount(f: ReturnType<typeof readListingParams>) {
  return [f.minPrice !== undefined || f.maxPrice !== undefined, Boolean(f.size), Boolean(f.inStock)].filter(Boolean).length;
}
