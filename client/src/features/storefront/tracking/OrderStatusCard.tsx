import { useState } from 'react';
import { Link } from 'react-router';
import { CircleAlert, Clock, MessageCircle, Star, Truck, Wallet } from 'lucide-react';
import { ApiError } from '../../../api/client';
import type { CustomerOrder } from '../../../api/orderTracking';
import CopyButton from '../../../components/ui/CopyButton';
import { formatIsoDay, formatRs } from '../../../lib/format';
import { toast } from '../../../lib/toast';
import OrderProgress from './OrderProgress';
import CancelRequestDialog from './CancelRequestDialog';
import { COURIER_NAMES, progressStep, statusTone } from './trackingText';
import { useRequestCancellation } from '../queries';

const TONE_CLASS = {
  good: 'bg-sage-soft text-sage',
  progress: 'bg-sage-soft text-ink',
  attention: 'bg-warning-soft text-warning',
  ended: 'bg-line/60 text-ink',
} as const;

export default function OrderStatusCard({
  order,
  phone,
  onUpdated,
}: {
  order: CustomerOrder;
  phone: string; // as the customer typed it, needed again for the cancellation request
  onUpdated: (order: CustomerOrder) => void;
}) {
  const [cancelOpen, setCancelOpen] = useState(false);
  const [cancelError, setCancelError] = useState<string | null>(null);
  const cancel = useRequestCancellation();
  const step = progressStep(order.status);
  const tone = statusTone(order.status);
  const d = order.delivery;
  const unpaid = !['delivered', 'cancelled', 'returned', 'refund_pending', 'refunded'].includes(order.status);

  function sendCancellation(reason: string) {
    setCancelError(null);
    cancel.mutate(
      { orderNumber: order.orderNumber, phone, reason: reason || undefined },
      {
        onSuccess: (result) => {
          onUpdated(result.order);
          setCancelOpen(false);
          toast.success(result.message);
        },
        onError: (error) => setCancelError(error instanceof ApiError ? error.message : 'Your request could not be sent. Please try again.'),
      },
    );
  }

  return (
    <article className="space-y-8 rounded-3xl border border-line bg-surface p-5 sm:p-8" aria-labelledby="order-heading">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <p className="text-xs uppercase tracking-wider text-muted">Order</p>
          <h2 id="order-heading" className="text-2xl font-bold tracking-wide">{order.orderNumber}</h2>
          <p className="mt-1 text-sm text-muted">
            Placed {formatIsoDay(order.placedOn)} · {order.customer.name} · {order.customer.phone}
          </p>
        </div>
        <p className={`rounded-full px-4 py-2 text-sm font-semibold ${TONE_CLASS[tone]}`} role="status">
          {order.statusText}
        </p>
      </header>

      {step !== null && <OrderProgress step={step} />}

      {order.cancellation.requested && (
        <p className="flex gap-2 rounded-2xl bg-warning-soft p-4 text-sm text-warning">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          We've received your cancellation request and will contact you on WhatsApp.
        </p>
      )}
      {order.cancellation.declined && !order.cancellation.requested && (
        <p className="flex gap-2 rounded-2xl bg-line/50 p-4 text-sm">
          <CircleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
          Your cancellation request was looked at and the order is going ahead. Contact us if you have questions.
        </p>
      )}

      <section aria-label="Delivery" className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-2xl bg-canvas p-4 text-sm">
          <p className="flex items-center gap-2 font-semibold">
            <Truck className="h-4 w-4 text-sage" aria-hidden="true" /> Delivery to {order.city}
          </p>
          {d.courier && d.trackingNumber ? (
            <div className="mt-2">
              <p className="text-muted">{COURIER_NAMES[d.courier] ?? d.courier} tracking number</p>
              <p className="mt-0.5 inline-flex items-center gap-2">
                <strong className="text-base tabular-nums">{d.trackingNumber}</strong>
                <CopyButton text={d.trackingNumber} label="Copy tracking number" />
              </p>
            </div>
          ) : (
            <p className="mt-2 text-muted">The courier and tracking number appear here once we send your order.</p>
          )}
          {d.dispatchedOn && <p className="mt-1 text-muted">Sent on {formatIsoDay(d.dispatchedOn)}</p>}
          {d.deliveredOn && <p className="mt-1 text-muted">Delivered on {formatIsoDay(d.deliveredOn)}</p>}
        </div>
        <div className="space-y-2 rounded-2xl bg-canvas p-4 text-sm">
          {!d.deliveredOn && d.estimateText && (
            <p className="flex items-start gap-2">
              <Clock className="mt-0.5 h-4 w-4 shrink-0 text-sage" aria-hidden="true" />
              <span>Estimated delivery: <strong>{d.estimateText}</strong></span>
            </p>
          )}
          <p className="flex items-start gap-2">
            <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-sage" aria-hidden="true" />
            <span>
              Cash on delivery{unpaid && <>: pay <strong>{formatRs(order.pricing.total)}</strong> when it arrives</>}
            </span>
          </p>
        </div>
      </section>

      <section aria-labelledby="order-items">
        <h3 id="order-items" className="font-semibold">Items</h3>
        <ul className="mt-3 divide-y divide-line">
          {order.items.map((item, i) => (
            <li key={`${item.name}-${item.variantLabel}-${i}`} className="flex justify-between gap-4 py-2.5 text-sm">
              <span>
                {item.name} <span className="text-muted">· {item.variantLabel} × {item.qty}</span>
              </span>
              <span className="shrink-0 whitespace-nowrap font-medium">{formatRs(item.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <dl className="mt-2 space-y-1.5 border-t border-line pt-3 text-sm">
          {order.pricing.discountTotal > 0 && (
            <div className="flex justify-between text-sage">
              <dt>Discount</dt>
              <dd>−{formatRs(order.pricing.discountTotal)}</dd>
            </div>
          )}
          <div className="flex justify-between">
            <dt className="text-muted">Delivery</dt>
            <dd>{order.pricing.deliveryCharge === 0 ? 'Free' : formatRs(order.pricing.deliveryCharge)}</dd>
          </div>
          <div className="flex justify-between text-base font-semibold">
            <dt>Total</dt>
            <dd>{formatRs(order.pricing.total)}</dd>
          </div>
        </dl>
      </section>

      <footer className="flex flex-wrap gap-3 border-t border-line pt-6">
        {order.status === 'delivered' && (
          <Link to={`/review?order=${encodeURIComponent(order.orderNumber)}`} className="btn-primary gap-2">
            <Star className="h-4 w-4" aria-hidden="true" /> Review your products
          </Link>
        )}
        {order.support && (
          <a href={order.support.whatsappLink} target="_blank" rel="noopener noreferrer" className="btn-secondary gap-2">
            <MessageCircle className="h-4 w-4" aria-hidden="true" /> Questions? WhatsApp us
          </a>
        )}
        {order.cancellation.canRequest && (
          <button type="button" onClick={() => setCancelOpen(true)} className="ml-auto text-sm font-medium text-danger underline-offset-4 hover:underline">
            Ask to cancel this order
          </button>
        )}
      </footer>

      <CancelRequestDialog
        key={String(cancelOpen)}
        open={cancelOpen}
        orderNumber={order.orderNumber}
        sending={cancel.isPending}
        error={cancelError}
        onClose={() => setCancelOpen(false)}
        onSend={sendCancellation}
      />
    </article>
  );
}
