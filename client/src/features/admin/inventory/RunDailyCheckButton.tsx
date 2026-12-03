import { Loader2, RefreshCcw } from 'lucide-react';
import { ApiError } from '../../../api/client';
import { inventoryApi, type DailyCheckSummary } from '../../../api/inventory';
import FormAlert from '../../../components/ui/FormAlert';
import { formatCount } from '../../../lib/format';
import { useStockMutation } from './queries';

// Plain-language result: only the things that actually happened
function resultText(s: DailyCheckSummary): string {
  const parts: string[] = [];
  if (s.expiredBatchesWrittenOff > 0)
    parts.push(`${formatCount(s.expiredBatchesWrittenOff)} expired ${s.expiredBatchesWrittenOff === 1 ? 'batch' : 'batches'} written off (${formatCount(s.unitsWrittenOff)} units)`);
  if (s.stoppedSelling > 0) parts.push(`${formatCount(s.stoppedSelling)} in their last week, no longer sold`);
  if (s.expiringSoon > 0) parts.push(`${formatCount(s.expiringSoon)} expiring soon`);
  if (s.lowStock > 0) parts.push(`${formatCount(s.lowStock)} ${s.lowStock === 1 ? 'size' : 'sizes'} low on stock`);
  if (s.ordersFlaggedShortfall > 0) parts.push(`${formatCount(s.ordersFlaggedShortfall)} ${s.ordersFlaggedShortfall === 1 ? 'order' : 'orders'} now short of stock`);
  return parts.length ? `Check done: ${parts.join(', ')}.` : 'Check done. Nothing needed changing.';
}

// The check runs by itself every night at 00:05. This runs it now, e.g. right after receiving stock.
export default function RunDailyCheckButton() {
  const run = useStockMutation(() => inventoryApi.runDailyCheck());

  return (
    <div className="space-y-2 sm:text-right">
      <button type="button" onClick={() => run.mutate(undefined)} disabled={run.isPending} className="btn-secondary gap-2 px-4 py-2">
        {run.isPending ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> : <RefreshCcw className="h-4 w-4" aria-hidden="true" />}
        {run.isPending ? 'Checking…' : 'Run stock check now'}
      </button>
      <div aria-live="polite" className="sm:text-left">
        {run.isSuccess && <FormAlert tone="success" className="">{resultText(run.data.summary)}</FormAlert>}
        {run.isError && <FormAlert tone="danger" className="">{run.error instanceof ApiError ? run.error.message : 'Could not reach the server. Try again.'}</FormAlert>}
      </div>
    </div>
  );
}
