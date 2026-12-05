import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router';
import { Banknote, Download, Info, Search } from 'lucide-react';
import { codPendingApi, type CodPendingItem, type CodPendingQuery, type CourierFilter } from '../../../api/codPending';
import FormAlert from '../../../components/ui/FormAlert';
import RemitSelectedDialog from '../../../features/admin/cod/RemitSelectedDialog';
import { useCodPending } from '../../../features/admin/cod/queries';
import { EmptyState, ListSkeleton, PanelError } from '../../../features/admin/dashboard/DashboardPanel';
import { useDebouncedValue } from '../../../hooks/useDebouncedValue';
import { formatCount, formatIsoDay, formatRs } from '../../../lib/format';

const COURIER_FILTERS: CourierFilter[] = ['tcs', 'postex', 'leopards', 'none'];
const WAITING = [
  { value: '', label: 'Any time' },
  { value: '7', label: '7+ days' },
  { value: '14', label: '14+ days' },
  { value: '30', label: '30+ days' },
];

const waitingTone = (days: number | null) => (days === null ? 'text-muted' : days >= 14 ? 'text-danger' : days >= 7 ? 'text-warning' : 'text-muted');
const waitingText = (days: number | null) => (days === null ? '—' : days === 0 ? 'Today' : `${days} ${days === 1 ? 'day' : 'days'}`);

export default function CodPendingPage() {
  const [params, setParams] = useSearchParams();
  const [searchText, setSearchText] = useState(params.get('search') ?? '');
  const search = useDebouncedValue(searchText.trim(), 400);
  const [selected, setSelected] = useState<string[]>([]);
  const [remitOpen, setRemitOpen] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);

  const courierParam = params.get('courier');
  const courier = COURIER_FILTERS.includes(courierParam as CourierFilter) ? (courierParam as CourierFilter) : undefined;
  const waiting = WAITING.some((w) => w.value === params.get('waiting')) ? (params.get('waiting') ?? '') : '';

  const query: CodPendingQuery = {
    ...(courier ? { courier } : {}),
    ...(waiting ? { olderThanDays: Number(waiting) } : {}),
    ...(search ? { search } : {}),
  };
  const cod = useCodPending(query);
  // Courier totals for the chips come from an unfiltered list, so every courier keeps its count
  const all = useCodPending({});

  useEffect(() => {
    if (!notice) return;
    const id = window.setTimeout(() => setNotice(null), 8000);
    return () => window.clearTimeout(id);
  }, [notice]);

  function setParam(key: string, value: string | undefined) {
    setSelected([]);
    setParams((prev) => {
      const p = new URLSearchParams(prev);
      if (value) p.set(key, value);
      else p.delete(key);
      return p;
    });
  }

  const items = cod.data?.items ?? [];
  // Only orders still on screen can stay ticked (after paying, filtering or a refresh)
  const visibleSelected = selected.filter((n) => items.some((i) => i.orderNumber === n));
  const chosen: CodPendingItem[] = items.filter((i) => visibleSelected.includes(i.orderNumber));
  const chosenAmount = chosen.reduce((sum, i) => sum + i.amountCollected, 0);
  const allTicked = items.length > 0 && visibleSelected.length === items.length;

  const toggle = (orderNumber: string) =>
    setSelected((prev) => (prev.includes(orderNumber) ? prev.filter((n) => n !== orderNumber) : [...prev, orderNumber]));
  const toggleAll = () => setSelected(allTicked ? [] : items.map((i) => i.orderNumber));

  const chipCount = (c: CourierFilter | undefined) => {
    const rows = all.data?.byCourier ?? [];
    const match = c === undefined ? rows : rows.filter((r) => (c === 'none' ? r.courier === null : r.courier === c));
    return { orders: match.reduce((s, r) => s + r.orders, 0), amount: match.reduce((s, r) => s + r.amount, 0) };
  };
  const chipLabel = (c: CourierFilter | undefined) =>
    c === undefined ? 'All couriers' : c === 'none' ? 'No courier recorded' : (all.data?.byCourier.find((r) => r.courier === c)?.courierName ?? c.toUpperCase());
  const chips = [undefined, ...COURIER_FILTERS].filter((c) => c === undefined || c === courier || chipCount(c).orders > 0);

  return (
    <div className="mx-auto max-w-6xl space-y-5 pb-24">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-medium">COD to collect</h1>
          <p className="mt-1 text-sm text-muted">
            Delivered cash-on-delivery orders the courier has not paid you for yet. Oldest first, so you can chase those first.
          </p>
        </div>
        <a href={codPendingApi.csvUrl(query)} download className="btn-secondary gap-2 px-4 py-2">
          <Download className="h-4 w-4" aria-hidden="true" />
          Export CSV
        </a>
      </header>

      {notice && (
        <FormAlert tone="success" className="">
          {notice}
        </FormAlert>
      )}

      {/* Summary */}
      <section className="grid gap-3 sm:grid-cols-3" aria-label="Summary">
        <div className="card p-4">
          <p className="text-xs text-muted">Owed to you{courier || waiting || search ? ' (filtered)' : ''}</p>
          <p className="mt-1 text-2xl font-medium tabular-nums">{cod.data ? formatRs(cod.data.total.amount) : '—'}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-muted">Orders</p>
          <p className="mt-1 text-2xl font-medium tabular-nums">{cod.data ? formatCount(cod.data.total.orders) : '—'}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs text-muted">Waiting longest</p>
          <p className={`mt-1 text-2xl font-medium tabular-nums ${waitingTone(items[0]?.daysWaiting ?? null)}`}>
            {cod.data ? (items[0] ? waitingText(items[0].daysWaiting) : '—') : '—'}
          </p>
        </div>
      </section>

      {/* Filters */}
      <div className="space-y-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Filter by courier">
          {chips.map((c) => {
            const count = chipCount(c);
            const active = courier === c;
            return (
              <button
                key={c ?? 'all'}
                type="button"
                aria-pressed={active}
                onClick={() => setParam('courier', c)}
                className={`rounded-full border px-3 py-1.5 text-sm transition-colors ${
                  active ? 'border-ink bg-ink text-canvas' : 'border-line bg-surface text-muted hover:border-ink hover:text-ink'
                }`}
              >
                {chipLabel(c)}
                {all.data && (
                  <span className="ml-1.5 tabular-nums opacity-70">
                    {formatCount(count.orders)} · {formatRs(count.amount)}
                  </span>
                )}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <label htmlFor="cod-waiting" className="text-sm text-muted">
            Waiting
          </label>
          <select id="cod-waiting" value={waiting} onChange={(e) => setParam('waiting', e.target.value || undefined)} className="input-field mt-0 w-auto">
            {WAITING.map((w) => (
              <option key={w.value} value={w.value}>
                {w.label}
              </option>
            ))}
          </select>
          <div className="relative ml-auto w-full sm:w-72">
            <label htmlFor="cod-search" className="sr-only">
              Search by order or tracking number
            </label>
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden="true" />
            <input
              id="cod-search"
              type="search"
              value={searchText}
              onChange={(e) => {
                setSearchText(e.target.value);
                setSelected([]);
              }}
              placeholder="Order or tracking number"
              className="input-field mt-0 pl-10"
            />
          </div>
        </div>
      </div>

      {cod.data?.truncated && (
        <FormAlert tone="warning" className="">
          Only the oldest {formatCount(items.length)} orders are listed. Pick a courier or search to see the rest.
        </FormAlert>
      )}

      {/* The list */}
      <section className="card overflow-hidden" aria-label="Orders waiting for the courier's payment">
        {cod.isPending ? (
          <ListSkeleton rows={5} />
        ) : cod.isError ? (
          <PanelError error={cod.error} onRetry={() => void cod.refetch()} />
        ) : items.length === 0 ? (
          <EmptyState
            icon={Banknote}
            title={courier || waiting || search ? 'Nothing matches' : 'Nothing owed'}
            text={courier || waiting || search ? 'Try another filter.' : 'Every delivered COD order has been paid to you.'}
          />
        ) : (
          <div className={cod.isPlaceholderData ? 'opacity-60' : ''}>
            <table className="hidden w-full text-sm md:table">
              <thead className="border-b border-line bg-canvas text-left text-xs text-muted">
                <tr>
                  <th scope="col" className="w-10 px-4 py-2.5">
                    <input type="checkbox" checked={allTicked} onChange={toggleAll} aria-label="Tick every order on this list" className="h-4 w-4 accent-sage" />
                  </th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Order</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Courier</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Delivered</th>
                  <th scope="col" className="px-4 py-2.5 font-medium">Waiting</th>
                  <th scope="col" className="px-4 py-2.5 text-right font-medium">COD collected</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {items.map((i) => {
                  const ticked = visibleSelected.includes(i.orderNumber);
                  return (
                    <tr key={i.id} className={ticked ? 'bg-sage-soft/40' : ''}>
                      <td className="px-4 py-3">
                        <input
                          type="checkbox"
                          checked={ticked}
                          onChange={() => toggle(i.orderNumber)}
                          aria-label={`Tick order ${i.orderNumber}`}
                          className="h-4 w-4 accent-sage"
                        />
                      </td>
                      <td className="px-4 py-3">
                        <Link to={`/admin/orders/${i.orderNumber}`} className="font-medium underline-offset-4 hover:underline">
                          {i.orderNumber}
                        </Link>
                        <p className="mt-0.5 text-xs text-muted">
                          {i.customerName} · {i.city}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        {i.courierName}
                        {i.trackingNumber && <p className="mt-0.5 font-mono text-xs text-muted">{i.trackingNumber}</p>}
                      </td>
                      <td className="px-4 py-3 text-muted">{i.deliveredOn ? formatIsoDay(i.deliveredOn) : '—'}</td>
                      <td className={`px-4 py-3 ${waitingTone(i.daysWaiting)}`}>{waitingText(i.daysWaiting)}</td>
                      <td className="px-4 py-3 text-right tabular-nums">
                        {formatRs(i.amountCollected)}
                        {i.amountCollected !== i.orderTotal && <p className="mt-0.5 text-xs text-muted">of {formatRs(i.orderTotal)}</p>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            {/* Phones */}
            <div className="border-b border-line px-4 py-2.5 md:hidden">
              <label className="flex items-center gap-3 text-sm text-muted">
                <input type="checkbox" checked={allTicked} onChange={toggleAll} className="h-4 w-4 accent-sage" />
                Tick all {formatCount(items.length)}
              </label>
            </div>
            <ul className="divide-y divide-line md:hidden">
              {items.map((i) => {
                const ticked = visibleSelected.includes(i.orderNumber);
                return (
                  <li key={i.id} className={`flex items-start gap-3 px-4 py-3 ${ticked ? 'bg-sage-soft/40' : ''}`}>
                    <input
                      type="checkbox"
                      checked={ticked}
                      onChange={() => toggle(i.orderNumber)}
                      aria-label={`Tick order ${i.orderNumber}`}
                      className="mt-1 h-4 w-4 accent-sage"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-start justify-between gap-3">
                        <Link to={`/admin/orders/${i.orderNumber}`} className="text-sm font-medium underline-offset-4 hover:underline">
                          {i.orderNumber}
                        </Link>
                        <span className="text-sm tabular-nums">{formatRs(i.amountCollected)}</span>
                      </div>
                      <p className="mt-0.5 text-xs text-muted">
                        {i.courierName}
                        {i.trackingNumber ? ` · ${i.trackingNumber}` : ''}
                      </p>
                      <p className="mt-0.5 text-xs">
                        <span className="text-muted">Delivered {i.deliveredOn ? formatIsoDay(i.deliveredOn) : '—'} · </span>
                        <span className={waitingTone(i.daysWaiting)}>waiting {waitingText(i.daysWaiting).toLowerCase()}</span>
                      </p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </section>

      {cod.data?.note && (
        <p className="flex items-start gap-2 text-xs text-muted">
          <Info className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
          {cod.data.note}
        </p>
      )}

      {/* Action bar while orders are ticked */}
      {chosen.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur md:left-64">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
            <p className="text-sm">
              <span className="font-medium">{formatCount(chosen.length)}</span> ticked ·{' '}
              <span className="font-medium tabular-nums">{formatRs(chosenAmount)}</span>
            </p>
            <div className="flex gap-2">
              <button type="button" onClick={() => setSelected([])} className="btn-secondary px-3 py-2 text-sm">
                Clear
              </button>
              <button type="button" onClick={() => setRemitOpen(true)} className="btn-primary px-4 py-2 text-sm">
                Mark as paid
              </button>
            </div>
          </div>
        </div>
      )}

      <RemitSelectedDialog
        open={remitOpen}
        onClose={() => setRemitOpen(false)}
        orders={chosen}
        onDone={(message) => {
          setRemitOpen(false);
          setSelected([]);
          setNotice(message);
        }}
      />
    </div>
  );
}
