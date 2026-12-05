import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { FileDown, Loader2, PackageCheck, XCircle } from 'lucide-react';
import { ApiError } from '../../../api/client';
import type { OrderDetail } from '../../../api/orders';
import { postexApi } from '../../../api/postex';
import Badge from '../../../components/ui/Badge';
import FormAlert from '../../../components/ui/FormAlert';
import Modal from '../../../components/ui/Modal';
import { formatDateTime } from '../../../lib/format';
import { Panel } from '../dashboard/DashboardPanel';
import PostexFollowUp from './PostexFollowUp';
import { usePostexOrderMutation, usePostexStatus } from './queries';

const errorText = (error: unknown) => (error instanceof ApiError ? error.message : 'Could not reach the server. Try again.');

// ── Cancel the booking (before pickup) ───────────────

function CancelForm({ orderNumber, onDone }: { orderNumber: string; onDone: () => void }) {
  const [reason, setReason] = useState('');
  const [error, setError] = useState<string | null>(null);
  const cancel = usePostexOrderMutation((text: string) => postexApi.cancelBooking(orderNumber, text));

  function submit(e: FormEvent) {
    e.preventDefault();
    if (reason.trim().length < 3) return setError('Write a short reason');
    setError(null);
    cancel.mutate(reason.trim(), { onSuccess: onDone });
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {cancel.isError && <FormAlert tone="danger">{errorText(cancel.error)}</FormAlert>}
      <div>
        <label htmlFor="cancel-booking-reason" className="block text-sm font-medium">
          Reason
        </label>
        <input
          id="cancel-booking-reason"
          value={reason}
          maxLength={300}
          onChange={(e) => setReason(e.target.value)}
          placeholder="e.g. Customer changed the address"
          aria-invalid={Boolean(error)}
          className={`input-field ${error ? 'border-danger' : ''}`}
        />
        {error && <p className="mt-1.5 text-xs text-danger">{error}</p>}
      </div>
      <p className="text-xs text-muted">The order stays in Packing. You can book it again, or ship it with another courier.</p>
      <div className="flex justify-end">
        <button type="submit" disabled={cancel.isPending} className="btn-danger gap-2">
          {cancel.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Cancel booking
        </button>
      </div>
    </form>
  );
}

// ── The card ─────────────────────────────────────────


// Booking a PostEx parcel for an order in Packing, its label, and cancelling before pickup
export default function PostexOrderCard({ order }: { order: OrderDetail }) {
  const status = usePostexStatus();
  const book = usePostexOrderMutation(() => postexApi.book(order.orderNumber));
  const [cancelling, setCancelling] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const booking = order.fulfillment?.booking;
  const postex = status.data?.postex;
  const packing = order.status === 'packing';
  const booked = booking?.status === 'booked';
  const tracking = booked ? booking.trackingNumber : order.fulfillment?.courier === 'postex' ? order.fulfillment.trackingNumber : undefined;
  // "unknown" or a stuck "booking": pressing Book again first checks whether PostEx made the parcel
  const unsure = booking?.status === 'unknown' || booking?.status === 'booking';
  const canBook = packing && !booked && Boolean(postex?.readyToBook);

  if (postex && !postex.configured && !booking && order.fulfillment?.courier !== 'postex') return null;

  return (
    <Panel
      title="PostEx"
      action={
        postex?.configured ? <Badge tone={postex.mode === 'live' ? 'neutral' : 'info'}>{postex.mode === 'live' ? 'Live' : 'Test'}</Badge> : undefined
      }
    >
      <div className="space-y-3 p-4 text-sm">
        {notice && <FormAlert tone="success" className="">{notice}</FormAlert>}
        {book.isError && <FormAlert tone="danger" className="">{errorText(book.error)}</FormAlert>}

        {/* Where the booking stands */}
        {booked ? (
          <div>
            <p className="flex items-center gap-2 font-medium">
              <PackageCheck className="h-4 w-4 text-sage" aria-hidden="true" />
              Booked: <span className="font-mono">{booking.trackingNumber}</span>
            </p>
            <p className="mt-0.5 text-xs text-muted">
              {booking.bookedAt ? `On ${formatDateTime(booking.bookedAt)}` : ''}
              {booking.weightKg ? ` · ${booking.weightKg} kg` : ''}
            </p>
            {packing && (
              <p className="mt-2 text-xs text-muted">
                Print the airway bill and stick it on the parcel. When the PostEx rider picks it up, the order moves to Shipped by itself.
              </p>
            )}
          </div>
        ) : booking?.status === 'cancelled' ? (
          <p className="text-muted">
            Booking cancelled{booking.cancelledAt ? ` on ${formatDateTime(booking.cancelledAt)}` : ''}
            {booking.error ? `: ${booking.error}` : ''}.
          </p>
        ) : booking?.status === 'failed' ? (
          <FormAlert tone="danger" className="">
            PostEx refused the last booking{booking.error ? `: ${booking.error}` : '.'}
          </FormAlert>
        ) : unsure ? (
          <FormAlert tone="warning" className="">
            The last booking got no answer from PostEx{booking?.error ? ` (${booking.error})` : ''}. Press Book again: it first checks PostEx, so the parcel is
            never booked twice.
          </FormAlert>
        ) : (
          !tracking && packing && <p className="text-muted">Not booked yet.</p>
        )}

        {!booked && tracking && (
          <p>
            Tracking number <span className="font-mono">{tracking}</span>
          </p>
        )}

        {/* Why booking isn't possible yet */}
        {packing && !booked && postex && !postex.readyToBook && (
          <p className="text-xs text-muted">
            {!postex.configured ? 'PostEx is not set up on the server.' : 'Finish the PostEx setup first (pickup address and cities).'}{' '}
            <Link to="/admin/postex" className="underline underline-offset-4 hover:text-ink">
              Open PostEx
            </Link>
          </p>
        )}

        <div className="flex flex-wrap gap-2 pt-1">
          {packing && !booked && (
            <button
              type="button"
              onClick={() => {
                setNotice(null);
                book.mutate(undefined, {
                  onSuccess: (r) =>
                    setNotice(
                      r.foundEarlierBooking
                        ? `PostEx had already created this parcel: ${r.booking?.trackingNumber}. Nothing was booked twice.`
                        : `Booked with PostEx: ${r.booking?.trackingNumber}`,
                    ),
                });
              }}
              disabled={!canBook || book.isPending}
              className="btn-primary gap-2 px-3 py-1.5 text-sm"
            >
              {book.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              {book.isPending ? 'Booking…' : unsure || booking?.status === 'failed' || booking?.status === 'cancelled' ? 'Book again' : 'Book with PostEx'}
            </button>
          )}
          {tracking && (
            <a href={postexApi.airwayBillUrl(order.orderNumber)} target="_blank" rel="noopener" className="btn-secondary gap-2 px-3 py-1.5 text-sm">
              <FileDown className="h-4 w-4" aria-hidden="true" />
              Airway bill
            </a>
          )}
          {booked && packing && (
            <button type="button" onClick={() => setCancelling(true)} className="btn-secondary gap-2 px-3 py-1.5 text-sm text-danger">
              <XCircle className="h-4 w-4" aria-hidden="true" />
              Cancel booking
            </button>
          )}
        </div>
        {packing && !booked && (
          <p className="text-xs text-muted">Or ship with any courier by typing the tracking number (Ship button above).</p>
        )}

        <PostexFollowUp order={order} onNotice={setNotice} />
      </div>

      <Modal open={cancelling} onClose={() => setCancelling(false)} title="Cancel the PostEx booking?" description="Only before the rider picks the parcel up.">
        <CancelForm
          orderNumber={order.orderNumber}
          onDone={() => {
            setCancelling(false);
            setNotice('Booking cancelled.');
          }}
        />
      </Modal>
    </Panel>
  );
}
