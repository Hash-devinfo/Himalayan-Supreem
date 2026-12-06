import { Plus } from 'lucide-react';
import type { StoreHome } from '../../../api/storefront';
import { SectionHeading } from './CategoryTiles';

export default function FaqSection({ faqs }: { faqs: NonNullable<StoreHome['faqs']> }) {
  if (faqs.length === 0) return null;
  return (
    <section aria-labelledby="faq-heading" className="mx-auto max-w-3xl px-4 md:px-6">
      <SectionHeading id="faq-heading" title="Questions and answers" />
      <div className="divide-y divide-line rounded-3xl border border-line bg-surface">
        {faqs.map((f, i) => (
          <details key={i} className="group px-5 sm:px-6">
            <summary className="flex cursor-pointer list-none items-center justify-between gap-4 py-5 font-semibold [&::-webkit-details-marker]:hidden">
              {f.question}
              <Plus className="h-5 w-5 shrink-0 text-muted transition-transform group-open:rotate-45" aria-hidden="true" />
            </summary>
            <p className="whitespace-pre-line pb-5 text-[15px] leading-relaxed text-ink/80">{f.answer}</p>
          </details>
        ))}
      </div>
    </section>
  );
}
