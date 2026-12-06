import { Check } from 'lucide-react';
import { PROGRESS_STEPS } from './trackingText';

// Placed → Confirmed → Packed → On the way → Delivered
export default function OrderProgress({ step }: { step: number }) {
  return (
    <ol className="grid grid-cols-5 gap-1" aria-label="Order progress">
      {PROGRESS_STEPS.map((label, i) => {
        const done = i < step || (i === step && i === PROGRESS_STEPS.length - 1);
        const current = i === step && !done;
        return (
          <li key={label} className="flex flex-col items-center text-center" aria-current={current ? 'step' : undefined}>
            <div className="relative flex w-full items-center justify-center">
              {i > 0 && <span className={`absolute right-1/2 top-1/2 h-0.5 w-full -translate-y-1/2 ${i <= step ? 'bg-sage' : 'bg-line'}`} aria-hidden="true" />}
              <span
                className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-semibold ${
                  done ? 'border-sage bg-sage text-canvas' : current ? 'border-sage bg-canvas text-sage ring-4 ring-sage/20' : 'border-line bg-canvas text-muted'
                }`}
              >
                {done ? <Check className="h-4 w-4" aria-hidden="true" /> : i + 1}
              </span>
            </div>
            <span className={`mt-2 text-[11px] leading-tight sm:text-xs ${i <= step ? 'font-semibold text-ink' : 'text-muted'}`}>
              {label}
              {done && <span className="sr-only"> (done)</span>}
              {current && <span className="sr-only"> (now)</span>}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
