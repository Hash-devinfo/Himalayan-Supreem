import type { StockState } from '../../../api/storefront';

export const STOCK_TEXT: Record<StockState, { label: string; className: string }> = {
  in_stock: { label: 'In stock', className: 'text-sage' },
  low: { label: 'Only a few left', className: 'text-warning' },
  out_of_stock: { label: 'Out of stock', className: 'text-danger' },
};

// How many of one size a customer can pick on the product page. The server has the final word.
export const MAX_QTY = 10;

// wa.me link with the order text already typed in
export function whatsappOrderLink(baseLink: string, text: string): string {
  return `${baseLink}?text=${encodeURIComponent(text)}`;
}

// Certificate view links come from the API as /api/certificates/…; the browser loads them as they are
export function isLinkExpired(expiresAt: string): boolean {
  return new Date(expiresAt).getTime() - 30_000 < Date.now(); // 30 s safety margin
}
