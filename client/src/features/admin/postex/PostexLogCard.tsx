import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { CircleCheck, CircleX, ScrollText, Search } from 'lucide-react';
import { INTEGRATION_ACTIONS, type IntegrationAction, type IntegrationLogQuery } from '../../../api/postex';
import { ACTION_LABELS } from './postexText';
import Pagination from '../../../components/ui/Pagination';
import { formatDateTime } from '../../../lib/format';
import { EmptyState, ListSkeleton, Panel, PanelError } from '../dashboard/DashboardPanel';
import { useIntegrationLogs } from './queries';


const PAGE_SIZE = 20;

// Every call to PostEx (kept 180 days): what was asked, what came back, how long it took
export default function PostexLogCard() {
  const [query, setQuery] = useState<IntegrationLogQuery>({ page: 1, limit: PAGE_SIZE });
  const [orderText, setOrderText] = useState('');
  const logs = useIntegrationLogs(query);

  const set = (changes: Partial<IntegrationLogQuery>) => setQuery((prev) => ({ ...prev, ...changes, page: changes.page ?? 1 }));

  function submit(e: FormEvent) {
    e.preventDefault();
    set({ order: orderText.trim().toUpperCase() || undefined });
  }

  return (
    <Panel title="PostEx call log" subtitle="Every request to PostEx for the last 180 days. Useful when a booking or check fails.">
      <div className="flex flex-wrap items-end gap-3 p-4">
        <div>
          <label htmlFor="log-action" className="block text-xs text-muted">
            Action
          </label>
          <select
            id="log-action"
            value={query.action ?? ''}
            onChange={(e) => set({ action: (e.target.value || undefined) as IntegrationAction | undefined })}
            className="input-field mt-1 w-auto py-2"
          >
            <option value="">All actions</option>
            {INTEGRATION_ACTIONS.map((a) => (
              <option key={a} value={a}>
                {ACTION_LABELS[a]}
              </option>
            ))}
          </select>
        </div>
        <div>
          <label htmlFor="log-status" className="block text-xs text-muted">
            Result
          </label>
          <select
            id="log-status"
            value={query.status ?? ''}
            onChange={(e) => set({ status: (e.target.value || undefined) as IntegrationLogQuery['status'] })}
            className="input-field mt-1 w-auto py-2"
          >
            <option value="">Any</option>
            <option value="failed">Failed only</option>
            <option value="success">Worked only</option>
          </select>
        </div>
        <form onSubmit={submit} role="search" className="ml-auto w-full sm:w-64">
          <label htmlFor="log-order" className="block text-xs text-muted">
            Order
          </label>
          <div className="relative mt-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              id="log-order"
              type="search"
              value={orderText}
              onChange={(e) => {
                setOrderText(e.target.value);
                if (!e.target.value) set({ order: undefined });
              }}
              placeholder="Order number, then Enter"
              className="input-field mt-0 py-2 pl-10"
            />
          </div>
        </form>
      </div>

      {logs.isPending ? (
        <ListSkeleton rows={5} />
      ) : logs.isError ? (
        <PanelError error={logs.error} onRetry={() => void logs.refetch()} />
      ) : logs.data.items.length === 0 ? (
        <EmptyState icon={ScrollText} title="No calls" text={query.action || query.status || query.order ? 'Nothing matches these filters.' : 'Nothing has been sent to PostEx yet.'} />
      ) : (
        <div className={logs.isPlaceholderData ? 'opacity-60' : ''}>
          <ul className="divide-y divide-line border-t border-line">
            {logs.data.items.map((log) => (
              <li key={log._id} className="flex items-start gap-3 px-4 py-3">
                {log.status === 'success' ? (
                  <CircleCheck className="mt-0.5 h-4 w-4 shrink-0 text-sage" aria-label="Worked" />
                ) : (
                  <CircleX className="mt-0.5 h-4 w-4 shrink-0 text-danger" aria-label="Failed" />
                )}
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                    <p className="text-sm font-medium">
                      {ACTION_LABELS[log.action] ?? log.action}
                      {log.orderNumber && (
                        <>
                          {' · '}
                          <Link to={`/admin/orders/${log.orderNumber}`} className="font-normal underline-offset-4 hover:underline">
                            {log.orderNumber}
                          </Link>
                        </>
                      )}
                    </p>
                    <p className="text-xs tabular-nums text-muted">
                      {formatDateTime(log.createdAt)} · {(log.durationMs / 1000).toFixed(1)} s
                      {log.httpStatus ? ` · HTTP ${log.httpStatus}` : ''}
                      {log.attempt > 1 ? ` · attempt ${log.attempt}` : ''}
                    </p>
                  </div>
                  {log.requestSummary && <p className="mt-0.5 break-words text-xs text-muted">Sent: {log.requestSummary}</p>}
                  {log.responseSummary && <p className="mt-0.5 break-words text-xs text-muted">Reply: {log.responseSummary}</p>}
                  {log.error && <p className="mt-0.5 break-words text-xs text-danger">{log.error}</p>}
                </div>
              </li>
            ))}
          </ul>
          {logs.data.totalPages > 1 && (
            <div className="border-t border-line px-4 py-3">
              <Pagination page={logs.data.page} pages={logs.data.totalPages} total={logs.data.total} noun="calls" onPage={(page) => set({ page })} />
            </div>
          )}
        </div>
      )}
    </Panel>
  );
}
