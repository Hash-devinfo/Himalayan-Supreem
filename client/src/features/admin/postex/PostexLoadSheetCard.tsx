import { useState, type FormEvent } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { FileDown, Loader2 } from 'lucide-react';
import { ApiError } from '../../../api/client';
import { fetchLoadSheet } from '../../../api/postex';
import FormAlert from '../../../components/ui/FormAlert';
import { Panel } from '../dashboard/DashboardPanel';
import { POSTEX_KEY } from './queries';

const MAX = 100;

// Order numbers typed or pasted in any form: one per line, or separated by commas or spaces
function parseOrders(text: string): string[] {
  return [...new Set(text.split(/[\s,;]+/).map((o) => o.trim().toUpperCase()).filter(Boolean))];
}

// One PDF listing the parcels the PostEx rider takes, signed at pickup
export default function PostexLoadSheetCard({ configured }: { configured: boolean }) {
  const [mode, setMode] = useState<'all' | 'some'>('all');
  const [text, setText] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);
  const queryClient = useQueryClient();

  const sheet = useMutation({
    mutationFn: (orders?: string[]) => fetchLoadSheet(orders),
    onSettled: () => void queryClient.invalidateQueries({ queryKey: [...POSTEX_KEY, 'logs'] }),
  });

  function submit(e: FormEvent) {
    e.preventDefault();
    setDone(false);
    const orders = mode === 'some' ? parseOrders(text) : undefined;
    if (mode === 'some') {
      if (!orders?.length) return setError('Type at least one order number');
      if (orders.length > MAX) return setError(`At most ${MAX} orders on one load sheet`);
    }
    setError(null);
    // Open the tab now, while the click still counts, so the browser doesn't block it as a pop-up
    const tab = window.open('', '_blank');
    sheet.mutate(orders, {
      onSuccess: (blob) => {
        const url = URL.createObjectURL(blob);
        if (tab) tab.location.href = url;
        else window.location.href = url;
        window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
        setDone(true);
      },
      onError: () => tab?.close(),
    });
  }

  return (
    <Panel title="Load sheet" subtitle="Print it when the PostEx rider comes: it lists the parcels handed over, for the rider to sign.">
      <form onSubmit={submit} noValidate className="space-y-4 p-4">
        {sheet.isError && (
          <FormAlert tone="danger" className="">
            {sheet.error instanceof ApiError ? sheet.error.message : 'Could not make the load sheet. Try again.'}
          </FormAlert>
        )}
        {done && !sheet.isPending && (
          <FormAlert tone="success" className="">
            The load sheet opened in a new tab.
          </FormAlert>
        )}

        <fieldset className="space-y-2">
          <legend className="sr-only">Which parcels</legend>
          <label className="flex cursor-pointer items-start gap-3 text-sm">
            <input type="radio" name="load-sheet" checked={mode === 'all'} onChange={() => setMode('all')} className="mt-0.5 accent-sage" />
            <span>
              <span className="block font-medium">Every booked parcel waiting for pickup</span>
              <span className="block text-xs text-muted">All orders still in Packing with a PostEx booking.</span>
            </span>
          </label>
          <label className="flex cursor-pointer items-start gap-3 text-sm">
            <input type="radio" name="load-sheet" checked={mode === 'some'} onChange={() => setMode('some')} className="mt-0.5 accent-sage" />
            <span>
              <span className="block font-medium">Only some orders</span>
              <span className="block text-xs text-muted">When the rider takes part of them today.</span>
            </span>
          </label>
        </fieldset>

        {mode === 'some' && (
          <div>
            <label htmlFor="load-sheet-orders" className="block text-sm font-medium">
              Order numbers
            </label>
            <textarea
              id="load-sheet-orders"
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={'ORD-261205-0001\nORD-261205-0002'}
              aria-invalid={Boolean(error)}
              aria-describedby="load-sheet-help"
              className={`input-field font-mono text-sm ${error ? 'border-danger' : ''}`}
            />
            <p id="load-sheet-help" className="mt-1.5 text-xs text-muted">
              One per line, or separated by commas. {parseOrders(text).length > 0 && `${parseOrders(text).length} entered.`}
            </p>
            {error && <p className="mt-1.5 text-xs text-danger">{error}</p>}
          </div>
        )}

        <button type="submit" disabled={!configured || sheet.isPending} className="btn-primary gap-2">
          {sheet.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <FileDown className="h-4 w-4" aria-hidden="true" />}
          {sheet.isPending ? 'Making the load sheet…' : 'Print load sheet'}
        </button>
      </form>
    </Panel>
  );
}
