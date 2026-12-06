import { useState, type FormEvent } from 'react';
import { CircleCheck } from 'lucide-react';
import { ApiError } from '../../../api/client';
import type { NewReview, ReviewAccess, ReviewOptions } from '../../../api/storeReviews';
import FormAlert from '../../../components/ui/FormAlert';
import { useSubmitReviews } from '../queries';
import StarPicker from './StarPicker';

type Draft = { rating: number; title: string; body: string };
const EMPTY_DRAFT: Draft = { rating: 0, title: '', body: '' };

// One card per product in the delivered order. Products that are left without stars are skipped.
export default function ReviewForm({
  access,
  options,
  onDone,
}: {
  access: ReviewAccess;
  options: ReviewOptions;
  onDone: (message: string) => void;
}) {
  const open = options.items.filter((i) => !i.reviewed);
  const [drafts, setDrafts] = useState<Record<string, Draft>>({});
  const [error, setError] = useState<string | null>(null);
  const submit = useSubmitReviews();

  function update(productId: string, change: Partial<Draft>) {
    setDrafts((d) => ({ ...d, [productId]: { ...(d[productId] ?? EMPTY_DRAFT), ...change } }));
  }

  function send(event: FormEvent) {
    event.preventDefault();
    setError(null);
    const reviews: NewReview[] = Object.entries(drafts)
      .filter(([, d]) => d.rating > 0)
      .map(([productId, d]) => ({ productId, rating: d.rating, title: d.title.trim() || undefined, body: d.body.trim() || undefined }));
    const textWithoutStars = Object.values(drafts).some((d) => d.rating === 0 && (d.title.trim() || d.body.trim()));
    if (reviews.length === 0 || textWithoutStars) {
      setError(textWithoutStars ? 'Choose a star rating for every product you wrote about.' : 'Choose a star rating for at least one product.');
      return;
    }
    submit.mutate(
      { ...access, reviews },
      {
        onSuccess: (result) => onDone(result.message),
        onError: (e) => setError(e instanceof ApiError ? e.message : 'Your review could not be sent. Please try again.'),
      },
    );
  }

  return (
    <form onSubmit={send} noValidate className="space-y-5">
      {error && <FormAlert tone="danger" className="mb-0">{error}</FormAlert>}

      {options.items.map((item) => {
        const d = drafts[item.productId];
        const missingStars = Boolean(error) && d !== undefined && d.rating === 0 && Boolean(d.title.trim() || d.body.trim());
        return (
          <fieldset key={item.productId} className="rounded-3xl border border-line bg-surface p-5 sm:p-6" disabled={item.reviewed}>
            <legend className="sr-only">{item.name}</legend>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <div>
                <p className="font-semibold">{item.name}</p>
                <p className="text-sm text-muted">{item.variantLabel}</p>
              </div>
              {item.reviewed && (
                <span className="inline-flex items-center gap-1.5 rounded-full bg-sage-soft px-3 py-1 text-xs font-semibold text-sage">
                  <CircleCheck className="h-3.5 w-3.5" aria-hidden="true" /> Reviewed
                </span>
              )}
            </div>

            {!item.reviewed && (
              <div className="mt-4 space-y-4">
                <StarPicker value={d?.rating ?? 0} onChange={(rating) => update(item.productId, { rating })} label={`Your rating for ${item.name}`} invalid={missingStars} />
                <div>
                  <label htmlFor={`title-${item.productId}`} className="text-sm font-semibold">
                    Title <span className="font-normal text-muted">(optional)</span>
                  </label>
                  <input
                    id={`title-${item.productId}`}
                    value={d?.title ?? ''}
                    onChange={(e) => update(item.productId, { title: e.target.value })}
                    maxLength={100}
                    placeholder="Sum it up in a few words"
                    className="input-field"
                  />
                </div>
                <div>
                  <label htmlFor={`body-${item.productId}`} className="text-sm font-semibold">
                    Your review <span className="font-normal text-muted">(optional)</span>
                  </label>
                  <textarea
                    id={`body-${item.productId}`}
                    value={d?.body ?? ''}
                    onChange={(e) => update(item.productId, { body: e.target.value })}
                    maxLength={2000}
                    rows={4}
                    placeholder="What did you like? How did you use it?"
                    className="input-field resize-y"
                  />
                  <p className="mt-1 text-right text-xs text-muted">{(d?.body ?? '').length}/2000</p>
                </div>
              </div>
            )}
          </fieldset>
        );
      })}

      {open.length > 0 && (
        <>
          <p className="text-xs text-muted">
            Reviews are checked before they appear on the website. We show your first name and the first letter of your last name.
          </p>
          <button type="submit" disabled={submit.isPending} className="btn-primary w-full py-3.5 text-base">
            {submit.isPending ? 'Sending…' : 'Send review'}
          </button>
        </>
      )}
    </form>
  );
}
