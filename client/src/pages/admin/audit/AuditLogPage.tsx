import { useState } from 'react';
import { useSearchParams } from 'react-router';
import { History, Search, X } from 'lucide-react';
import { auditApi, type AuditQuery } from '../../../api/audit';
import Pagination from '../../../components/ui/Pagination';
import AuditEntryItem from '../../../features/admin/audit/AuditEntryItem';
import { actionLabel, areaLabel, areaOf } from '../../../features/admin/audit/auditText';
import { useAuditFilters, useAuditLog } from '../../../features/admin/audit/queries';
import { EmptyState, ListSkeleton, PanelError } from '../../../features/admin/dashboard/DashboardPanel';
import DateRangeBar from '../../../features/admin/reports/DateRangeBar';
import { presets, type DateRange } from '../../../features/admin/reports/reportUtils';
import { formatCount } from '../../../lib/format';

const PAGE_SIZE = 50;

export default function AuditLogPage() {
  const [params, setParams] = useSearchParams();
  const fallback = presets()[2]!.range; // last 30 days
  const range: DateRange = { from: params.get('from') ?? fallback.from, to: params.get('to') ?? fallback.to };
  const area = params.get('area') ?? '';
  const action = params.get('action') ?? '';
  const adminId = params.get('admin') ?? '';
  const order = params.get('order') ?? '';
  const page = Math.max(1, Number(params.get('page')) || 1);
  const [orderText, setOrderText] = useState(order);

  // Changing any filter goes back to page 1
  function update(changes: Record<string, string | undefined>) {
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      for (const [key, value] of Object.entries(changes)) {
        if (value) p.set(key, value);
        else p.delete(key);
      }
      if (!('page' in changes)) p.delete('page');
      return p;
    });
  }

  const query: AuditQuery = {
    from: range.from,
    to: range.to,
    ...(action ? { action } : area ? { action: `${area}.` } : {}),
    ...(adminId ? { adminId } : {}),
    ...(order ? { order } : {}),
    page,
    limit: PAGE_SIZE,
  };
  const log = useAuditLog(query);
  const filters = useAuditFilters();

  // Areas (order, product, ...) and the actions inside the chosen one, with record counts
  const allActions = filters.data?.actions ?? [];
  const areas = [...new Set(allActions.map((a) => areaOf(a.action)))].map((name) => ({
    name,
    count: allActions.filter((a) => areaOf(a.action) === name).reduce((s, a) => s + a.count, 0),
  }));
  const areaActions = allActions.filter((a) => areaOf(a.action) === area);
  const admins = filters.data?.admins ?? [];
  const filtered = Boolean(area || action || adminId || order);

  return (
    <div className="mx-auto max-w-6xl space-y-5">
      <header>
        <h1 className="text-2xl font-medium">Activity log</h1>
        <p className="mt-1 text-sm text-muted">
          A permanent record of important changes: prices, stock, orders, refunds, settings and more. Nothing here can be edited or deleted.
        </p>
      </header>

      <DateRangeBar range={range} onChange={(r) => update({ from: r.from, to: r.to })} csvUrl={auditApi.csvUrl(query)} />

      <div className="flex flex-wrap items-end gap-3">
        <div>
          <label htmlFor="audit-area" className="block text-xs text-muted">
            Area
          </label>
          <select
            id="audit-area"
            value={area}
            onChange={(e) => update({ area: e.target.value || undefined, action: undefined })}
            className="input-field mt-1 w-auto py-2"
          >
            <option value="">Everything</option>
            {areas.map((a) => (
              <option key={a.name} value={a.name}>
                {areaLabel(a.name)} ({formatCount(a.count)})
              </option>
            ))}
          </select>
        </div>
        {area && areaActions.length > 1 && (
          <div>
            <label htmlFor="audit-action" className="block text-xs text-muted">
              Action
            </label>
            <select
              id="audit-action"
              value={action}
              onChange={(e) => update({ action: e.target.value || undefined })}
              className="input-field mt-1 w-auto py-2"
            >
              <option value="">All {areaLabel(area).toLowerCase()} actions</option>
              {areaActions.map((a) => (
                <option key={a.action} value={a.action}>
                  {actionLabel(a.action)} ({formatCount(a.count)})
                </option>
              ))}
            </select>
          </div>
        )}
        {admins.length > 1 && (
          <div>
            <label htmlFor="audit-admin" className="block text-xs text-muted">
              Admin
            </label>
            <select id="audit-admin" value={adminId} onChange={(e) => update({ admin: e.target.value || undefined })} className="input-field mt-1 w-auto py-2">
              <option value="">Any admin</option>
              {admins.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name}
                </option>
              ))}
            </select>
          </div>
        )}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            update({ order: orderText.trim().toUpperCase() || undefined });
          }}
          className="ml-auto w-full sm:w-72"
          role="search"
        >
          <label htmlFor="audit-order" className="block text-xs text-muted">
            One order's history
          </label>
          <div className="relative mt-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              id="audit-order"
              type="search"
              value={orderText}
              onChange={(e) => setOrderText(e.target.value)}
              placeholder="Order number, then Enter"
              className="input-field mt-0 py-2 pl-10"
            />
          </div>
        </form>
      </div>

      {filtered && (
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <span className="text-muted">Showing:</span>
          {order && <span className="rounded-full bg-sage-soft px-2.5 py-0.5">Order {order}</span>}
          {area && <span className="rounded-full bg-sage-soft px-2.5 py-0.5">{action ? actionLabel(action) : areaLabel(area)}</span>}
          {adminId && <span className="rounded-full bg-sage-soft px-2.5 py-0.5">{admins.find((a) => a.id === adminId)?.name ?? 'One admin'}</span>}
          <button
            type="button"
            onClick={() => {
              setOrderText('');
              update({ area: undefined, action: undefined, admin: undefined, order: undefined });
            }}
            className="inline-flex items-center gap-1 text-xs text-muted underline-offset-4 hover:text-ink hover:underline"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
            Clear filters
          </button>
        </div>
      )}

      <section className="card overflow-hidden" aria-label="Activity records">
        {log.isPending ? (
          <ListSkeleton rows={6} />
        ) : log.isError ? (
          <PanelError error={log.error} onRetry={() => void log.refetch()} />
        ) : log.data.items.length === 0 ? (
          <EmptyState icon={History} title="No activity" text={filtered ? 'Nothing matches these filters in this date range.' : 'Nothing was recorded in this date range.'} />
        ) : (
          <div className={log.isPlaceholderData ? 'opacity-60' : ''}>
            <ul className="divide-y divide-line">
              {log.data.items.map((entry) => (
                <AuditEntryItem key={entry.id} entry={entry} />
              ))}
            </ul>
            {log.data.totalPages > 1 && (
              <div className="border-t border-line px-4 py-3">
                <Pagination page={log.data.page} pages={log.data.totalPages} total={log.data.total} noun="records" onPage={(p) => update({ page: String(p) })} />
              </div>
            )}
          </div>
        )}
      </section>
    </div>
  );
}
