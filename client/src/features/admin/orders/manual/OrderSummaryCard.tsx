import { useQuery } from '@tanstack/react-query';
import { Loader2, Truck } from 'lucide-react';
import { ApiError } from '../../../../api/client';
import { deliveryApi, type DeliveryQuoteInput } from '../../../../api/delivery';
import { formatRs } from '../../../../lib/format';
import { Panel } from '../../dashboard/DashboardPanel';

interface Props {
  itemsTotal: number;
  discount: number;
  quoteInput: DeliveryQuoteInput | null; // null until there are items and a city
  confirmed: boolean;
  onConfirmedChange: (value: boolean) => void;
  submitting: boolean;
}

function Row({ label, value, strong }: { label: string; value: string; strong?: boolean }) {
  return (
    <div className={`flex items-baseline justify-between gap-3 ${strong ? 'text-base font-medium' : 'text-sm'}`}>
      <dt className={strong ? '' : 'text-muted'}>{label}</dt>
      <dd className="tabular-nums">{value}</dd>
    </div>
  );
}

// Totals, the delivery charge from the same rules as the website, and the create button
export default function OrderSummaryCard({ itemsTotal, discount, quoteInput, confirmed, onConfirmedChange, submitting }: Props) {
  const quote = useQuery({
    queryKey: ['delivery-quote', quoteInput],
    queryFn: () => deliveryApi.quote(quoteInput!),
    enabled: Boolean(quoteInput),
    staleTime: 30_000,
  });

  const q = quote.data?.quote;
  const delivery = quoteInput && q?.available ? q.charge : null;
  const total = itemsTotal - discount + (delivery ?? 0);

  let deliveryLine = 'Choose items and a city';
  if (quoteInput && quote.isFetching && !q) deliveryLine = 'Working it out…';
  else if (quoteInput && quote.isError) deliveryLine = '—';
  else if (q?.available) deliveryLine = q.freeDelivery ? 'Free' : formatRs(q.charge);
  else if (q && !q.available) deliveryLine = 'Not available';

  return (
    <Panel title="Summary">
      <div className="space-y-4 p-4">
        <dl className="space-y-2">
          <Row label="Items" value={formatRs(itemsTotal)} />
          {discount > 0 && <Row label="Discount" value={`− ${formatRs(discount)}`} />}
          <Row label="Delivery" value={deliveryLine} />
          <div className="border-t border-line pt-2">
            <Row label={delivery === null ? 'Total (before delivery)' : 'Total, cash on delivery'} value={formatRs(total)} strong />
          </div>
        </dl>

        {quoteInput && q?.available && (
          <p className="flex items-start gap-2 text-xs text-muted">
            <Truck className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>
              {q.zone} · {q.estimateText}
              {q.freeDelivery && ' · free delivery applied'}
              {q.amountToFreeDelivery !== null && q.amountToFreeDelivery > 0 && ` · ${formatRs(q.amountToFreeDelivery)} more for free delivery`}
            </span>
          </p>
        )}
        {quoteInput && q && !q.available && <p className="text-sm text-danger">{q.message}</p>}
        {quoteInput && quote.isError && (
          <p className="text-sm text-danger">{quote.error instanceof ApiError ? quote.error.message : 'Could not work out the delivery charge.'}</p>
        )}

        <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-line p-3 text-sm">
          <input type="checkbox" checked={confirmed} onChange={(e) => onConfirmedChange(e.target.checked)} className="mt-0.5 h-4 w-4 accent-sage" />
          <span>
            <span className="block font-medium">Customer already confirmed this order</span>
            <span className="mt-0.5 block text-xs text-muted">
              Tick this if you agreed the items, total and address with them while taking the order. It starts as Confirmed and counts as the
              confirmation call. Leave it empty to confirm by phone as usual.
            </span>
          </span>
        </label>

        <button type="submit" disabled={submitting} className="btn-primary w-full gap-2">
          {submitting && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {submitting ? 'Creating order…' : 'Create order'}
        </button>
        <p className="text-xs text-muted">Stock is reserved straight away, and the customer gets the usual order email if you add their email.</p>
      </div>
    </Panel>
  );
}
