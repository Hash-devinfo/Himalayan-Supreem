import { CircleAlert, CircleCheck, X } from 'lucide-react';
import { toast, useToasts } from '../../lib/toast';

// Rendered once for the whole admin. Bottom of the screen on phones, bottom-right on wider screens.
export default function Toaster() {
  const items = useToasts();

  return (
    <div
      aria-live="polite"
      aria-relevant="additions"
      className="pointer-events-none fixed inset-x-0 bottom-0 z-50 flex flex-col items-center gap-2 p-4 sm:inset-x-auto sm:right-0 sm:items-end"
    >
      {items.map((t) => {
        const Icon = t.tone === 'success' ? CircleCheck : CircleAlert;
        return (
          <div
            key={t.id}
            role={t.tone === 'error' ? 'alert' : 'status'}
            className="pointer-events-auto flex w-full max-w-sm items-start gap-2 rounded-xl border border-line bg-surface px-3 py-2.5 text-sm shadow-lg motion-safe:animate-fade-up"
          >
            <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${t.tone === 'success' ? 'text-sage' : 'text-danger'}`} aria-hidden="true" />
            <span className="min-w-0 flex-1">{t.text}</span>
            <button
              type="button"
              onClick={() => toast.dismiss(t.id)}
              aria-label="Close message"
              className="-m-1 rounded-md p-1 text-muted transition-colors hover:text-ink"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        );
      })}
    </div>
  );
}
