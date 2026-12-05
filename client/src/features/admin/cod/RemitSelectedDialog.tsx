import { useState, type FormEvent } from 'react';
import { Loader2 } from 'lucide-react';
import { ApiError } from '../../../api/client';
import type { CodPendingItem } from '../../../api/codPending';
import FormAlert from '../../../components/ui/FormAlert';
import Modal from '../../../components/ui/Modal';
import { formatCount, formatRs, pktDateString } from '../../../lib/format';
import { useBulkRemit } from './queries';

interface Props {
  orders: CodPendingItem[]; // the ticked orders
  onDone: (message: string) => void;
}

function RemitForm({ orders, onDone }: Props) {
  const today = pktDateString();
  const [reference, setReference] = useState('');
  const [date, setDate] = useState(today);
  const [received, setReceived] = useState('');
  const [errors, setErrors] = useState<{ reference?: string; received?: string }>({});
  const remit = useBulkRemit();

  const expected = orders.reduce((sum, o) => sum + o.amountCollected, 0);
  const couriers = [...new Set(orders.map((o) => o.courier))];
  const oneCourier = couriers.length === 1 && couriers[0] ? couriers[0] : undefined;
  const receivedNumber = Number(received);
  const difference = received.trim() && Number.isFinite(receivedNumber) ? expected - receivedNumber : null;

  function submit(e: FormEvent) {
    e.preventDefault();
    const found: typeof errors = {};
    if (reference.trim().length < 2) found.reference = 'Enter the payment reference from the courier statement';
    if (received.trim() && (!Number.isInteger(receivedNumber) || receivedNumber < 0)) found.received = 'Enter a whole number of rupees';
    setErrors(found);
    if (Object.keys(found).length) return;
    remit.mutate(
      {
        orders: orders.map((o) => o.orderNumber),
        reference: reference.trim(),
        remittedOn: date || undefined,
        ...(oneCourier ? { courier: oneCourier } : {}), // the server double-checks they are all from this courier
        ...(received.trim() ? { amountReceived: receivedNumber } : {}),
      },
      {
        onSuccess: (r) =>
          onDone(`Marked ${formatCount(r.count)} ${r.count === 1 ? 'order' : 'orders'} as paid (${formatRs(r.total)} collected from customers).`),
      },
    );
  }

  return (
    <form onSubmit={submit} noValidate className="space-y-4">
      {remit.isError && (
        <FormAlert tone="danger">{remit.error instanceof ApiError ? remit.error.message : 'Could not reach the server. Try again.'}</FormAlert>
      )}

      <dl className="space-y-1.5 rounded-lg bg-canvas p-3 text-sm">
        <div className="flex justify-between gap-3">
          <dt className="text-muted">Orders</dt>
          <dd className="tabular-nums">{formatCount(orders.length)}</dd>
        </div>
        <div className="flex justify-between gap-3">
          <dt className="text-muted">Courier</dt>
          <dd>{couriers.length === 1 ? orders[0].courierName : 'More than one'}</dd>
        </div>
        <div className="flex justify-between gap-3 font-medium">
          <dt>Collected from customers</dt>
          <dd className="tabular-nums">{formatRs(expected)}</dd>
        </div>
      </dl>
      {couriers.length > 1 && (
        <FormAlert tone="warning">
          These orders are from different couriers. A courier payment usually covers one courier only, so check your selection.
        </FormAlert>
      )}

      <div>
        <label htmlFor="bulk-remit-ref" className="block text-sm font-medium">
          Payment reference
        </label>
        <input
          id="bulk-remit-ref"
          value={reference}
          maxLength={100}
          onChange={(e) => setReference(e.target.value)}
          placeholder="e.g. bank transfer ID or statement number"
          aria-invalid={Boolean(errors.reference)}
          className={`input-field ${errors.reference ? 'border-danger' : ''}`}
        />
        {errors.reference && <p className="mt-1.5 text-xs text-danger">{errors.reference}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="bulk-remit-date" className="block text-sm font-medium">
            Paid on
          </label>
          <input id="bulk-remit-date" type="date" value={date} max={today} onChange={(e) => setDate(e.target.value)} className="input-field" />
        </div>
        <div>
          <label htmlFor="bulk-remit-received" className="block text-sm font-medium">
            Amount received (Rs) <span className="font-normal text-muted">(optional)</span>
          </label>
          <input
            id="bulk-remit-received"
            type="number"
            inputMode="numeric"
            min={0}
            step={1}
            value={received}
            onChange={(e) => setReceived(e.target.value)}
            aria-invalid={Boolean(errors.received)}
            className={`input-field ${errors.received ? 'border-danger' : ''}`}
          />
          {errors.received && <p className="mt-1.5 text-xs text-danger">{errors.received}</p>}
        </div>
      </div>
      {difference !== null && difference !== 0 && !errors.received && (
        <p className="text-xs text-muted">
          {difference > 0
            ? `${formatRs(difference)} less than collected: usually the courier's fees and charges.`
            : `${formatRs(-difference)} more than collected. Check the amount.`}
        </p>
      )}

      <div className="flex justify-end">
        <button type="submit" disabled={remit.isPending} className="btn-primary gap-2">
          {remit.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Mark as paid
        </button>
      </div>
    </form>
  );
}

export default function RemitSelectedDialog({ open, onClose, orders, onDone }: Props & { open: boolean; onClose: () => void }) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="The courier paid you"
      description="Record the courier's payment for the ticked orders. They leave this list and show as paid on each order."
    >
      <RemitForm orders={orders} onDone={onDone} />
    </Modal>
  );
}
