import { useRef, useState } from 'react';
import { ImageOff } from 'lucide-react';
import type { StoreImage } from '../../../api/storefront';

// Main photo with thumbnails. On phones the photos also swipe sideways.
export default function ProductGallery({ images, name }: { images: StoreImage[]; name: string }) {
  const [active, setActive] = useState(0);
  const track = useRef<HTMLDivElement>(null);

  if (images.length === 0) {
    return (
      <div className="flex aspect-square items-center justify-center rounded-3xl bg-sage-soft text-muted">
        <ImageOff className="h-10 w-10" aria-hidden="true" />
        <span className="sr-only">No photo yet</span>
      </div>
    );
  }

  function show(index: number) {
    setActive(index);
    const el = track.current;
    if (el) el.scrollTo({ left: index * el.clientWidth, behavior: 'smooth' });
  }

  return (
    <div className="space-y-3">
      <div
        ref={track}
        onScroll={(e) => {
          const el = e.currentTarget;
          const index = Math.round(el.scrollLeft / el.clientWidth);
          if (index !== active) setActive(index);
        }}
        className="flex aspect-square snap-x snap-mandatory overflow-x-auto overflow-y-hidden rounded-3xl bg-sage-soft [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        aria-label={`${name} photos`}
        tabIndex={0}
      >
        {images.map((img, i) => (
          <img
            key={img.url}
            src={img.url}
            alt={img.alt}
            width={img.width}
            height={img.height}
            loading={i === 0 ? 'eager' : 'lazy'}
            className="h-full w-full shrink-0 snap-center object-cover"
          />
        ))}
      </div>

      {images.length > 1 && (
        <>
          {/* Dots on phones */}
          <div className="flex justify-center gap-1.5 sm:hidden" aria-hidden="true">
            {images.map((img, i) => (
              <span key={img.url} className={`h-1.5 rounded-full transition-all ${i === active ? 'w-5 bg-ink' : 'w-1.5 bg-line'}`} />
            ))}
          </div>
          {/* Thumbnails from small tablets up */}
          <ul className="hidden gap-3 sm:flex">
            {images.map((img, i) => (
              <li key={img.url}>
                <button
                  type="button"
                  onClick={() => show(i)}
                  aria-label={`Show photo ${i + 1}`}
                  aria-current={i === active}
                  className={`block h-20 w-20 overflow-hidden rounded-xl border-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sage ${
                    i === active ? 'border-ink' : 'border-transparent opacity-70 hover:opacity-100'
                  }`}
                >
                  <img src={img.thumbUrl} alt="" className="h-full w-full object-cover" />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}
