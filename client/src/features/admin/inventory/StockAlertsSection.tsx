import { useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import { Ban, CalendarClock, CircleCheck, Eye, EyeOff, Loader2, PackageMinus, type LucideIcon } from 'lucide-react';
import { stockAlertsApi, type AlertDismissal, type DismissAlertInput } from '../../../api/alerts';
import { ApiError } from '../../../api/client';
import FormAlert from '../../../components/ui/FormAlert';
import Modal from '../../../components/ui/Modal';
import Skeleton from '../../../components/ui/Skeleton';
import { formatDate, formatIsoDay } from '../../../lib/format';
import { Panel, PanelError } from '../dashboard/DashboardPanel';
import { useInventoryRules } from '../settings/useInventoryRules';
import { useInventoryAlerts, useStockMutation } from './queries';

interface AlertRow {
  alertId: string;
  title: string;
  detail: string;
  value: string;
  to: string;
  dismissed: AlertDismissal | null;
}

const errorText = (error: unknown) => (error instanceof ApiError ? error.message : 'Could not reach the server. Try again.');

// Expiry alerts carry names but no product IDs, so they open a product search
const productSearch = (name: string) => `/admin/products?search=${encodeURIComponent(name)}`;

// ── Dismiss dialog ───────────────────────────────────

const HIDE_FOR = [
  { value: '', label: 'Until it changes' },
  { value: '7', label: '7 days' },
  { value: '14', label: '14 days' },
  { value: '30', label: '30 days' },
];

function DismissForm({ row, onDone }: { row: AlertRow; onDone: () => void }) {
  const [hideFor, setHideFor] = useState('');
  const [note, setNote] = useState('');
  const dismiss = useStockMutation((body: DismissAlertInput) => stockAlertsApi.dismiss(row.alertId, body));

  function submit(e: FormEvent) {
    e.preventDefault();
    dismiss.mutate(
      { ...(hideFor ? { snoozeDays: Number(hideFor) } : {}), ...(note.trim() ? { note: note.trim() } : {}) },
      { onSuccess: onDone },
    );
  }

  return (
    <form onSubmit={submit} className="space-y-4">
      {dismiss.isError && <FormAlert tone="danger">{errorText(dismiss.error)}</FormAlert>}
      <div className="rounded-lg bg-canvas p-3 text-sm">
        <p className="font-medium">{row.title}</p>
        <p className="mt-0.5 text-xs text-muted">{row.detail}</p>
      </div>
      <fieldset>
        <legend className="text-sm font-medium">Hide it</legend>
        <div className="mt-2 flex flex-wrap gap-2">
          {HIDE_FOR.map((o) => (
            <label
              key={o.value}
              className={`cursor-pointer rounded-full border px-3 py-1.5 text-sm transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-sage ${
                hideFor === o.value ? 'border-ink bg-ink text-canvas' : 'border-line bg-surface text-muted hover:border-ink hover:text-ink'
              }`}
            >
              <input type="radio" name="hide-for" value={o.value} checked={hideFor === o.value} onChange={() => setHideFor(o.value)} className="sr-only" />
              {o.label}
            </label>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">
          {hideFor
            ? `It comes back after ${hideFor} days if the problem is still there.`
            : 'It comes back by itself if the problem goes away and later returns.'}
        </p>
      </fieldset>
      <div>
        <label htmlFor="dismiss-note" className="block text-sm font-medium">
          Note <span className="font-normal text-muted">(optional)</span>
        </label>
        <input
          id="dismiss-note"
          value={note}
          maxLength={300}
          onChange={(e) => setNote(e.target.value)}
          placeholder="e.g. Reorder placed with supplier"
          className="input-field"
        />
      </div>
      <div className="flex justify-end">
        <button type="submit" disabled={dismiss.isPending} className="btn-primary gap-2">
          {dismiss.isPending && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          Hide alert
        </button>
      </div>
    </form>
  );
}

// ── One panel of alerts ──────────────────────────────

function AlertPanel({
  icon: Icon,
  tone,
  title,
  note,
  rows,
  empty,
  onDismiss,
}: {
  icon: LucideIcon;
  tone: 'danger' | 'warning';
  title: string;
  note?: string;
  rows: AlertRow[];
  empty: string;
  onDismiss: (row: AlertRow) => void;
}) {
  const restore = useStockMutation((alertId: string) => stockAlertsApi.restore(alertId));

  return (
    <Panel title={title} subtitle={note}>
      {restore.isError && (
        <div className="px-4 pt-3">
          <FormAlert tone="danger" className="">
            {errorText(restore.error)}
          </FormAlert>
        </div>
      )}
      {rows.length === 0 ? (
        <p className="flex items-center gap-2 px-4 py-6 text-sm text-muted">
          <CircleCheck className="h-4 w-4 text-sage" aria-hidden="true" />
          {empty}
        </p>
      ) : (
        <ul className="divide-y divide-line">
          {rows.map((row) => (
            <li key={row.alertId} className={`flex items-start gap-1 pr-2 ${row.dismissed ? 'opacity-60' : ''}`}>
              <Link to={row.to} className="flex min-w-0 flex-1 items-start justify-between gap-3 py-3 pl-4 text-sm transition-colors hover:bg-canvas">
                <span className="flex min-w-0 gap-2">
                  <Icon className={`mt-0.5 h-4 w-4 shrink-0 ${tone === 'danger' ? 'text-danger' : 'text-warning'}`} aria-hidden="true" />
                  <span className="min-w-0">
                    <span className="block truncate">{row.title}</span>
                    <span className="block truncate text-xs text-muted">{row.detail}</span>
                    {row.dismissed && (
                      <span className="mt-0.5 block text-xs text-muted">
                        Hidden {row.dismissed.until ? `until ${formatDate(row.dismissed.until)}` : 'until it changes'}
                        {row.dismissed.note ? ` · ${row.dismissed.note}` : ''}
                      </span>
                    )}
                  </span>
                </span>
                <span className="shrink-0 text-xs font-medium tabular-nums">{row.value}</span>
              </Link>
              {row.dismissed ? (
                <button
                  type="button"
                  onClick={() => restore.mutate(row.alertId)}
                  disabled={restore.isPending}
                  aria-label={`Show again: ${row.title}`}
                  title="Show again"
                  className="mt-2 rounded-md p-1.5 text-muted transition-colors hover:bg-sage-soft hover:text-ink disabled:opacity-40"
                >
                  <Eye className="h-4 w-4" aria-hidden="true" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onDismiss(row)}
                  aria-label={`Hide alert: ${row.title}`}
                  title="Hide this alert"
                  className="mt-2 rounded-md p-1.5 text-muted transition-colors hover:bg-sage-soft hover:text-ink"
                >
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                </button>
              )}
            </li>
          ))}
        </ul>
      )}
    </Panel>
  );
}

// ── The three alert panels on the Inventory page ─────

export default function StockAlertsSection() {
  const [showHidden, setShowHidden] = useState(false);
  const [dismissing, setDismissing] = useState<AlertRow | null>(null);
  const alerts = useInventoryAlerts(showHidden);
  const { rules } = useInventoryRules();

  if (alerts.isPending) {
    return (
      <div className="grid gap-6 lg:grid-cols-3">
        {[0, 1, 2].map((i) => (
          <Skeleton key={i} className="h-48 w-full rounded-2xl" />
        ))}
      </div>
    );
  }
  if (alerts.isError) {
    return (
      <div className="card">
        <PanelError error={alerts.error} onRetry={() => void alerts.refetch()} />
      </div>
    );
  }

  const { stoppedSelling, expiringSoon, lowStock, days, dismissedCount } = alerts.data;
  const shown = <T extends { dismissed: AlertDismissal | null }>(list: T[]) => list.filter((a) => !a.dismissed).length;

  return (
    <section className="space-y-3" aria-label="Stock alerts">
      {(dismissedCount > 0 || showHidden) && (
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setShowHidden((v) => !v)}
            aria-pressed={showHidden}
            className="inline-flex items-center gap-1.5 text-xs text-muted underline-offset-4 hover:text-ink hover:underline"
          >
            {showHidden ? <EyeOff className="h-3.5 w-3.5" aria-hidden="true" /> : <Eye className="h-3.5 w-3.5" aria-hidden="true" />}
            {showHidden ? 'Hide the hidden alerts' : `Show hidden alerts (${dismissedCount})`}
          </button>
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <AlertPanel
          icon={Ban}
          tone="danger"
          title={`Stopped selling (${shown(stoppedSelling)})`}
          note={
            rules
              ? `In their last ${rules.sellByCutoffDays} days before expiry, so customers can't buy them. Write them off.`
              : 'Past the sell-by cutoff. Write them off.'
          }
          empty="Nothing past its cutoff."
          onDismiss={setDismissing}
          rows={stoppedSelling.map((b) => ({
            alertId: b.alertId,
            title: `${b.product} · ${b.label}`,
            detail: `Batch ${b.batchNumber} · expires ${formatIsoDay(b.expiryDate)}`,
            value: `${b.quantityRemaining} left`,
            to: productSearch(b.product),
            dismissed: b.dismissed,
          }))}
        />
        <AlertPanel
          icon={CalendarClock}
          tone="warning"
          title={`Expiring within ${days} days (${shown(expiringSoon)})`}
          note="Sell these first, or plan a discount."
          empty={`Nothing expiring in the next ${days} days.`}
          onDismiss={setDismissing}
          rows={expiringSoon.map((b) => ({
            alertId: b.alertId,
            title: `${b.product} · ${b.label}`,
            detail: `Batch ${b.batchNumber} · stops selling ${formatIsoDay(b.stopsSellingOn)}`,
            value: `${b.daysToExpiry} days`,
            to: productSearch(b.product),
            dismissed: b.dismissed,
          }))}
        />
        <AlertPanel
          icon={PackageMinus}
          tone="warning"
          title={`Low stock (${shown(lowStock)})`}
          note="At or below the alert level. Reorder soon."
          empty="Every size is above its alert level."
          onDismiss={setDismissing}
          rows={lowStock.map((v) => ({
            alertId: v.alertId,
            title: `${v.product} · ${v.label}`,
            detail: `SKU ${v.sku} · alert at ${v.threshold}`,
            value: `${v.availableQty} left`,
            to: `/admin/inventory/${v.productId}/${v.variantId}`,
            dismissed: v.dismissed,
          }))}
        />
      </div>

      <Modal
        open={dismissing !== null}
        onClose={() => setDismissing(null)}
        title="Hide this alert?"
        description="It disappears from Inventory and the Dashboard. Stock reports still include it."
      >
        {dismissing && <DismissForm row={dismissing} onDone={() => setDismissing(null)} />}
      </Modal>
    </section>
  );
}
