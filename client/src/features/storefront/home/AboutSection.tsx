import { Mountain } from 'lucide-react';
import type { StoreHome } from '../../../api/storefront';

export default function AboutSection({ about }: { about: NonNullable<StoreHome['about']> }) {
  if (!about.title && !about.body) return null;
  return (
    <section aria-labelledby="about-heading" className="bg-ink text-canvas">
      <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 md:grid-cols-[auto_1fr] md:px-6 md:py-24">
        <span className="flex h-16 w-16 items-center justify-center rounded-2xl bg-canvas/10">
          <Mountain className="h-8 w-8" aria-hidden="true" />
        </span>
        <div className="max-w-3xl">
          {about.title && (
            <h2 id="about-heading" className="text-3xl font-semibold tracking-tight md:text-4xl">
              {about.title}
            </h2>
          )}
          {about.body && <p className="mt-5 whitespace-pre-line text-lg leading-relaxed text-canvas/80">{about.body}</p>}
        </div>
      </div>
    </section>
  );
}
