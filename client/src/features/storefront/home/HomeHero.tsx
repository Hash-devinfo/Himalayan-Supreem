import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import type { StoreHome } from '../../../api/storefront';
import SmartLink from './SmartLink';

// The banner. With a photo, the words sit on the photo; without one, on a soft colour.
// If nothing is written yet, only the store name and a shop link are shown (no invented text).
export default function HomeHero({ hero, storeName }: { hero: StoreHome['hero']; storeName: string }) {
  const headline = hero?.headline || storeName;
  const image = hero?.image;
  const hasButtons = Boolean(hero?.primaryButtonLink || hero?.secondaryButtonLink);

  return (
    <section className="relative overflow-hidden" aria-label="Welcome">
      {image ? (
        <>
          <img src={image.url} alt={image.alt} className="absolute inset-0 h-full w-full object-cover" fetchPriority="high" />
          <div className="absolute inset-0 bg-gradient-to-r from-black/70 via-black/40 to-black/10" aria-hidden="true" />
        </>
      ) : (
        <div className="absolute inset-0 bg-gradient-to-br from-sage-soft via-canvas to-sage-soft" aria-hidden="true" />
      )}

      <div className={`relative mx-auto flex max-w-7xl flex-col justify-center px-4 py-20 md:px-6 md:py-28 lg:min-h-[32rem] ${image ? 'text-white' : ''}`}>
        <div className="max-w-2xl animate-fade-up">
          <h1 className="text-4xl font-semibold leading-[1.1] tracking-tight sm:text-5xl lg:text-6xl">{headline}</h1>
          {hero?.subtext && <p className={`mt-5 max-w-xl text-lg leading-relaxed ${image ? 'text-white/85' : 'text-muted'}`}>{hero.subtext}</p>}
          <div className="mt-8 flex flex-wrap gap-3">
            {hasButtons ? (
              <>
                {hero?.primaryButtonLink && hero.primaryButtonText && (
                  <SmartLink
                    to={hero.primaryButtonLink}
                    className={`inline-flex items-center gap-2 rounded-full px-7 py-3.5 text-base font-semibold transition-transform hover:-translate-y-0.5 ${
                      image ? 'bg-white text-neutral-900' : 'bg-ink text-canvas'
                    }`}
                  >
                    {hero.primaryButtonText} <ArrowRight className="h-4 w-4" aria-hidden="true" />
                  </SmartLink>
                )}
                {hero?.secondaryButtonLink && hero.secondaryButtonText && (
                  <SmartLink
                    to={hero.secondaryButtonLink}
                    className={`inline-flex items-center rounded-full border px-7 py-3.5 text-base font-semibold transition-colors ${
                      image ? 'border-white/70 text-white hover:bg-white/10' : 'border-ink text-ink hover:bg-ink/5'
                    }`}
                  >
                    {hero.secondaryButtonText}
                  </SmartLink>
                )}
              </>
            ) : (
              <Link to="/shop" className="btn-primary gap-2 px-7 py-3.5 text-base">
                Browse products <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </Link>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
