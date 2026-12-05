import { ChevronDown } from 'lucide-react';
import type { ProductDetail } from '../../../api/storefront';

// The written details as open/close sections. Empty ones are left out (nothing is invented).
export default function ProductDetails({ product }: { product: ProductDetail }) {
  const sections = [
    { title: 'Description', body: product.description },
    { title: 'How to use', body: product.usageDirections },
    { title: 'Ingredients', body: product.ingredients },
    { title: 'Allergens', body: product.allergens },
    { title: 'Storage', body: product.storageInstructions },
    { title: 'Origin', body: product.origin },
  ].filter((s) => s.body && s.body.trim());

  if (sections.length === 0) return null;

  return (
    <div className="divide-y divide-line border-y border-line">
      {sections.map((s, i) => (
        <details key={s.title} open={i === 0} className="group">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-4 font-semibold [&::-webkit-details-marker]:hidden">
            {s.title}
            <ChevronDown className="h-5 w-5 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden="true" />
          </summary>
          <p className="whitespace-pre-line pb-5 text-[15px] leading-relaxed text-ink/85">{s.body}</p>
        </details>
      ))}
    </div>
  );
}
