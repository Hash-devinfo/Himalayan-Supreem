import { formatRs } from '../../../lib/format';
import type { ProductCardData } from '../../../api/storefront';

// What a product card shows: "Rs 2,400" or "From Rs 1,200", with the old price when on sale
export function cardPrice(p: ProductCardData) {
  if (p.minPrice === undefined) return null;
  const from = p.maxPrice !== undefined && p.maxPrice !== p.minPrice;
  const now = p.sale ? p.sale.minSalePrice : p.minPrice;
  const percentOff = p.sale && p.minPrice > 0 ? Math.round(((p.minPrice - p.sale.minSalePrice) / p.minPrice) * 100) : 0;
  return {
    text: `${from ? 'From ' : ''}${formatRs(now)}`,
    was: p.sale && p.sale.minSalePrice < p.minPrice ? formatRs(p.minPrice) : null,
    percentOff,
  };
}
