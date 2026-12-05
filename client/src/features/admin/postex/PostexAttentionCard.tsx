import { useState } from 'react';
import { Link } from 'react-router';
import { AlertTriangle, Banknote, CircleCheck, Loader2, RefreshCw, Truck } from 'lucide-react';
import { ApiError } from '../../../api/client';
import { postexApi, type AttentionItem, type AttentionReason, type PaymentSyncSummary, type TrackingSyncSummary } from '../../../api/postex';
import FormAlert from '../../../components/ui/FormAlert';
import { formatCount } from '../../../lib/format';
import { ListSkeleton, Panel, PanelError } from '../dashboard/DashboardPanel';
import { usePostexAttention, usePostexSync } from './queries';

const errorText = (error: unknown) => (error instanceof ApiError ? error.message : 'Could not reach the server. Try again.');

// The most urgent first: the customer is waiting, then money, then checks
const ORDER: AttentionReason[] = [
  'attempted',
  'returned',
  'under_review',
  'not_picked_up',
  'no_movement',
  'check_status',
  'payment_overdue',
  'tracking_error',
  'payment_error',
];
const PAYMENT: AttentionReason[] = ['payment_overdue', 'payment_error'];
const URGENT: AttentionReason[] = ['attempted', 'returned'];

function trackingText(s: TrackingSyncSummary): string {
  const parts = [
    s.shipped && `${s.shipped} now Shipped`,
    s.delivered && `${s.delivered} Delivered`,
    s.deliveryFailed && `${s.deliveryFailed} delivery failed`,
    s.bookingsCancelled && `${s.bookingsCancelled} bookings cancelled in the portal`,
    s.failed && `${s.failed} checks failed`,
  ].filter(Boolean);
  return s.checked === 0
    ? 'No open PostEx parcels to check.'
    : `Checked ${formatCount(s.checked)} ${s.checked === 1 ? 'parcel' : 'parcels'}${parts.length ? `: ${parts.join(', ')}` : '. Nothing changed'}.`;
}

function paymentText(s: PaymentSyncSummary): string {
  if (s.checked === 0) return 'No delivered PostEx parcels are waiting for payment.';
  return `Checked ${formatCount(s.checked)}: ${formatCount(s.settled)} paid by PostEx${s.failed ? `, ${s.failed} checks failed` : ''}.`;
}

function Row({ item }: { item: AttentionItem }) {
  const Icon = PAYMENT.includes(item.reason) ? Banknote : URGENT.includes(item.reason) ? AlertTriangle : Truck;
  const tone = URGENT.includes(item.reason) || item.reason.endsWith('_error') ? 'text-danger' : 'text-warning';
  return (
    <li>
      <Link to={`/admin/orders/${item.orderNumber}`} className="flex items-start gap-3 px-4 py-3 transition-colors hover:bg-canvas">
        <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${tone}`} aria-hidden="true" />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-baseline justify-between gap-x-3">
            <span className="text-sm font-medium">{item.orderNumber}</span>
            <span className="text-xs text-muted">
              {item.status}
              {item.postexStatus ? ` · PostEx: ${item.postexStatus}` : ''}
            </span>
          </span>
          <span className="mt-0.5 block text-sm">{item.message}</span>
          <span className="mt-0.5 block truncate text-xs text-muted">
            {item.customerName}
            {item.trackingNumber ? ` · ${item.trackingNumber}` : ''}
            {item.detail ? ` · ${item.detail}` : ''}
          </span>
        </span>
      </Link>
    </li>
  );
}

export default function PostexAttentionCard({ configured }: { configured: boolean }) {
  const attention = usePostexAttention(configured);
  const tracking = usePostexSync(() => postexApi.syncTracking());
  const payments = usePostexSync(() => postexApi.syncPayments());
  const [message, setMessage] = useState<string | null>(null);

  const items = [...(attention.data?.items ?? [])].sort((a, b) => ORDER.indexOf(a.reason) - ORDER.indexOf(b.reason));

  return (
    <Panel
      title={`Needs attention${attention.data ? ` (${formatCount(attention.data.count)})` : ''}`}
      subtitle="Tracking is checked every 2 hours and payments each morning. Orders move to Shipped, Delivered and Paid by themselves."
    >
      <div className="space-y-3 p-4">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            disabled={!configured || tracking.isPending}
            onClick={() => {
              setMessage(null);
              tracking.mutate(undefined, { onSuccess: (r) => setMessage(trackingText(r.summary)) });
            }}
            className="btn-secondary gap-2 px-3 py-1.5 text-sm"
          >
            {tracking.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RefreshCw className="h-4 w-4" aria-hidden="true" />}
            {tracking.isPending ? 'Checking parcels…' : 'Check tracking now'}
          </button>
          <button
            type="button"
            disabled={!configured || payments.isPending}
            onClick={() => {
              setMessage(null);
              payments.mutate(undefined, { onSuccess: (r) => setMessage(paymentText(r.summary)) });
            }}
            className="btn-secondary gap-2 px-3 py-1.5 text-sm"
          >
            {payments.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <Banknote className="h-4 w-4" aria-hidden="true" />}
            {payments.isPending ? 'Checking payments…' : 'Check payments now'}
          </button>
        </div>
        <div aria-live="polite">
          {message && <FormAlert tone="success" className="">{message}</FormAlert>}
          {tracking.isError && <FormAlert tone="danger" className="">{errorText(tracking.error)}</FormAlert>}
          {payments.isError && <FormAlert tone="danger" className="">{errorText(payments.error)}</FormAlert>}
        </div>
        {(tracking.isPending || payments.isPending) && (
          <p className="text-xs text-muted">This can take a minute with many parcels: PostEx is asked about each one in turn.</p>
        )}
      </div>

      {!configured ? (
        <p className="border-t border-line px-4 py-4 text-sm text-muted">Add the PostEx token on the server first.</p>
      ) : attention.isPending ? (
        <ListSkeleton rows={3} />
      ) : attention.isError ? (
        <PanelError error={attention.error} onRetry={() => void attention.refetch()} />
      ) : items.length === 0 ? (
        <p className="flex items-center gap-2 border-t border-line px-4 py-4 text-sm text-muted">
          <CircleCheck className="h-4 w-4 text-sage" aria-hidden="true" />
          Nothing needs you. Every PostEx parcel is moving and paid on time.
        </p>
      ) : (
        <ul className="divide-y divide-line border-t border-line">
          {items.map((item, i) => (
            <Row key={`${item.orderNumber}-${item.reason}-${i}`} item={item} />
          ))}
        </ul>
      )}
    </Panel>
  );
}
