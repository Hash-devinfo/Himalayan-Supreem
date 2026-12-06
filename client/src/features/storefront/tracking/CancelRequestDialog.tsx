import { useState, type FormEvent } from 'react';
import Modal from '../../../components/ui/Modal';
import FormAlert from '../../../components/ui/FormAlert';

export default function CancelRequestDialog({
  open,
  orderNumber,
  sending,
  error,
  onClose,
  onSend,
}: {
  open: boolean;
  orderNumber: string;
  sending: boolean;
  error: string | null;
  onClose: () => void;
  onSend: (reason: string) => void;
}) {
  const [reason, setReason] = useState('');

  function submit(event: FormEvent) {
    event.preventDefault();
    onSend(reason.trim());
  }

  return (
    <Modal open={open} onClose={onClose} title="Ask to cancel this order?" description={`Order ${orderNumber}`}>
      <form onSubmit={submit}>
        <p className="text-sm text-muted">We'll get your request and contact you on WhatsApp to confirm the cancellation.</p>
        {error && <FormAlert tone="danger" className="mt-4">{error}</FormAlert>}
        <label htmlFor="cancel-reason" className="mt-5 block text-sm font-semibold">
          Reason <span className="font-normal text-muted">(optional)</span>
        </label>
        <textarea
          id="cancel-reason"
          value={reason}
          onChange={(e) => setReason(e.target.value)}
          maxLength={500}
          rows={3}
          className="input-field resize-none"
        />
        <div className="mt-6 grid gap-2 sm:grid-cols-2">
          <button type="button" onClick={onClose} className="btn-secondary py-3">Keep my order</button>
          <button type="submit" disabled={sending} className="btn-danger py-3">
            {sending ? 'Sending…' : 'Send cancellation request'}
          </button>
        </div>
      </form>
    </Modal>
  );
}
