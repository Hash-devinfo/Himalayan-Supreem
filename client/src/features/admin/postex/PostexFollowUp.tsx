import { useState, type FormEvent } from 'react';
import { Banknote, Loader2, RefreshCw, Route } from 'lucide-react';
import { ApiError } from '../../../api/client';
import type { OrderDetail } from '../../../api/orders';
import { postexApi, type TrackResult } from '../../../api/postex';
import FormAlert from '../../../components/ui/FormAlert';
import Modal from '../../../components/ui/Modal';
import { formatDate, formatDateTime, formatRs } from '../../../lib/format';
import { toast } from '../../../lib/toast';
import { usePostexOrderMutation } from './queries';

const errorText = (error: unknown) => (error instanceof ApiError ? error.message : 'Could not reach the server. Try again.');
const COD_COLLECTED = ['delivered', 'refund_pending', 'refunded'];

const APPLIED_TEXT: Record<NonNullable<TrackResult['applied']>, string> = {
  shipped: 'PostEx picked it up: the order is now Shipped.',
  delivered: 'PostEx delivered it: the order is now Delivered.',
  delivery_failed: 'PostEx is returning it: the order is now Delivery failed.',
  booking_cancelled: 'The booking was cancelled in the PostEx portal.',
};

// ── Retry or return, after a failed delivery attempt ─

function AdviceForm({ orderNumber, onDone }: { orderNumber: string; onDone: (text: string) => void }) {
  const [decision, setDecision] = useState<'retry' | 'return'>('retry');
  const [remarks, setRemarks] = useState('');
  const [error, setError] = useState<string | null>(null);
  const advice = usePostexOrderMutation((body: { decision: 'retry' | 'return'; remarks: string }) => postexApi.shipperAdvice(orderNumber, body));

  function submit(e: FormEvent) {
    e.preventDefault();
    if (remarks.trim().length < 3) return setError('Write a short note for PostEx');
    setError(null);
    advice.mutate(
      { decision, remarks: remarks.trim() },
      { onSuccess: () => onDone(decision === 'retry' ? 'Sent to PostEx: try delivering again.' : 'Sent to PostEx: return the parcel to you.') },
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {advice.isError && <FormAlert tone="danger">{errorText(advice.error)}</FormAlert>}
      <fieldset>
        <legend className="text-sm font-medium">What should PostEx do?</legend>
        <div className="mt-2 space-y-2">
          {(
            [
              ['retry', 'Try delivering again', 'You spoke to the customer and they will take it.'],
              ['return', 'Send it back to me', 'The customer refused or cannot be reached.'],
            ] as const
          ).map(([value, label, hint]) => (
            <label key={value} className="flex cursor-pointer items-start gap-3 rounded-lg border border-line p-3 text-sm has-[:checked]:border-ink">
              <input type="radio" name="advice" value={value} checked={decision === value} onChange={() => setDecision(value)} className="mt-0.5 accent-sage" />
              <span>
                <span className="block font-medium">{label}</span>
                <span className="block text-xs text-muted">{hint}</span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>
      <div>
        <label htmlFor="advice-remarks" className="block text-sm font-medium">
          Note for PostEx
        </label>
        <input
          id="advice-remarks"
          value={remarks}
          maxLength={300}
          onChange={(e) => setRemarks(e.target.value)}
          placeholder={decision === 'retry' ? 'e.g. Customer available after 5 pm' : 'e.g. Customer refused on the phone'}
          aria-invalid={Boolean(error)}
          className={`input-field ${error ? 'border-danger' : ''}`}
        />
        {error && <p className="mt-1.5 text-xs text-danger">{error}</p>}
      </div>
      <div className="flex justify-end">
        <button type="submit" disabled={advice.isPending} className="btn-primary gap-2">
          {advice.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Send to PostEx
        </button>
      </div>
    </form>
  );
}

// ── Tracking, advice and payment for a PostEx parcel ─

export default function PostexFollowUp({ order }: { order: OrderDetail }) {
  const f = order.fulfillment;
  const t = f?.courierTracking;
  const s = f?.courierSettlement;
  const c = f?.courierCharges;
  const [adviceOpen, setAdviceOpen] = useState(false);
  const track = usePostexOrderMutation(() => postexApi.track(order.orderNumber));
  const payment = usePostexOrderMutation(() => postexApi.paymentStatus(order.orderNumber));

  const booked = f?.booking?.status === 'booked' && order.status === 'packing';
  const sentWithPostex = f?.courier === 'postex' && Boolean(f.trackingNumber);
  const canTrack = booked || (sentWithPostex && ['shipped', 'delivery_failed'].includes(order.status));
  const canAdvise = sentWithPostex && ['shipped', 'delivery_failed'].includes(order.status) && t?.event === 'attempted';
  const delivered = sentWithPostex && COD_COLLECTED.includes(order.status);
  const remitted = order.payment.remittanceStatus === 'remitted';
  const chargesTotal = c ? Math.round(c.fee + c.tax + c.reversalFee + c.reversalTax) : 0;

  if (!canTrack && !delivered && !t) return null;

  return (
    <div className="space-y-4 border-t border-line pt-3">
      {/* Tracking */}
      <section aria-label="PostEx tracking" className="space-y-2">
        <h3 className="flex items-center gap-2 text-sm font-medium">
          <Route className="h-4 w-4 text-muted" aria-hidden="true" />
          Tracking
        </h3>
        {t?.status ? (
          <div>
            <p>
              PostEx says: <span className="font-medium">{t.status}</span>
            </p>
            <p className="text-xs text-muted">
              {t.checkedAt ? `Checked ${formatDateTime(t.checkedAt)}` : ''}
              {t.changedAt && t.changedAt !== t.checkedAt ? ` · changed ${formatDateTime(t.changedAt)}` : ''}
            </p>
          </div>
        ) : (
          <p className="text-xs text-muted">Not checked yet. It is checked by itself every 2 hours.</p>
        )}
        {t?.error && <p className="text-xs text-danger">Last check failed: {t.error}</p>}
        {t && t.history.length > 1 && (
          <details className="text-xs">
            <summary className="cursor-pointer text-muted">History ({t.history.length})</summary>
            <ol className="mt-1.5 space-y-1 border-l border-line pl-3">
              {[...t.history].reverse().map((h, i) => (
                <li key={`${i}-${h}`} className={i === 0 ? 'font-medium' : 'text-muted'}>
                  {h}
                </li>
              ))}
            </ol>
          </details>
        )}
        {t?.advice && (
          <p className="text-xs text-muted">
            You told PostEx to {t.advice.decision === 'retry' ? 'try again' : 'return it'} on {formatDateTime(t.advice.at)}: “{t.advice.remarks}”
          </p>
        )}
        {canAdvise && (
          <FormAlert tone="warning" className="">
            Delivery attempt failed. Call the customer, then tell PostEx what to do.
          </FormAlert>
        )}
        <div className="flex flex-wrap gap-2">
          {canTrack && (
            <button
              type="button"
              onClick={() =>
                track.mutate(undefined, {
                  onSuccess: (r) =>
                    r.error && !r.applied
                      ? toast.error(`Check failed: ${r.error}`)
                      : toast.success(r.applied ? APPLIED_TEXT[r.applied] : `PostEx says: ${r.postexStatus ?? 'no change'}.`),
                })
              }
              disabled={track.isPending}
              className="btn-secondary gap-2 px-3 py-1.5 text-sm"
            >
              {track.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-4 w-4" aria-hidden="true" />}
              Check status now
            </button>
          )}
          {canAdvise && (
            <button type="button" onClick={() => setAdviceOpen(true)} className="btn-primary px-3 py-1.5 text-sm">
              Retry or return
            </button>
          )}
        </div>
        {track.isError && <p className="text-xs text-danger">{errorText(track.error)}</p>}
      </section>

      {/* Payment and PostEx's charges */}
      {delivered && (
        <section aria-label="PostEx payment" className="space-y-2 border-t border-line pt-3">
          <h3 className="flex items-center gap-2 text-sm font-medium">
            <Banknote className="h-4 w-4 text-muted" aria-hidden="true" />
            COD payment
          </h3>
          {remitted ? (
            <p>
              Paid to you{order.payment.remittedAt ? ` on ${formatDate(order.payment.remittedAt)}` : ''}
              {order.payment.remittanceRef ? <span className="text-muted"> · {order.payment.remittanceRef}</span> : null}
            </p>
          ) : (
            <p className="text-muted">PostEx has not paid this COD yet. It is checked by itself each morning.</p>
          )}
          {s && (
            <p className="text-xs text-muted">
              {s.settled ? `PostEx settled it${s.settlementDate ? ` on ${formatDate(s.settlementDate)}` : ''}` : 'Not settled yet'}
              {s.receipts.length > 0 ? ` · receipts ${s.receipts.join(', ')}` : ''} · checked {formatDateTime(s.checkedAt)}
            </p>
          )}
          {s?.error && <p className="text-xs text-danger">Last check failed: {s.error}</p>}
          {chargesTotal > 0 && (
            <p className="text-xs text-muted">
              PostEx charges: {formatRs(chargesTotal)} (fee {formatRs(c!.fee)}, tax {formatRs(c!.tax)}
              {c!.reversalFee + c!.reversalTax > 0 ? `, return ${formatRs(c!.reversalFee + c!.reversalTax)}` : ''}). Used in the profit report.
            </p>
          )}
          {!remitted && (
            <button
              type="button"
              onClick={() =>
                payment.mutate(undefined, {
                  onSuccess: (r) =>
                    r.error
                      ? toast.error(`Payment check failed: ${r.error}`)
                      : toast.success(r.remitted ? 'PostEx has paid: the COD is now marked as paid to you.' : 'PostEx has not paid this one yet.'),
                })
              }
              disabled={payment.isPending}
              className="btn-secondary gap-2 px-3 py-1.5 text-sm"
            >
              {payment.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-4 w-4" aria-hidden="true" />}
              Check payment now
            </button>
          )}
          {payment.isError && <p className="text-xs text-danger">{errorText(payment.error)}</p>}
        </section>
      )}

      <Modal open={adviceOpen} onClose={() => setAdviceOpen(false)} title="Tell PostEx what to do" description={`Parcel ${f?.trackingNumber ?? ''}`}>
        <AdviceForm
          orderNumber={order.orderNumber}
          onDone={(text) => {
            setAdviceOpen(false);
            toast.success(text);
          }}
        />
      </Modal>
    </div>
  );
}
