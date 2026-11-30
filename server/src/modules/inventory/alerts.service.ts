import mongoose from 'mongoose';
import AlertDismissal, { type AlertKind } from '../../models/AlertDismissal.js';
import Batch from '../../models/Batch.js';
import AppError from '../../utils/AppError.js';
import { addDays } from '../../utils/dates.js';
import { recordAudit, type ActorContext } from '../audit/audit.service.js';
import { inventoryRules } from '../settings/inventoryRules.js';
import { getExpiryAlerts, getLowStockAlerts, type ExpiryAlert, type LowStockAlert } from './inventory.service.js';
import type { DismissAlertInput } from './inventory.validation.js';

// B4: inventory alerts with IDs: open one, dismiss it (optionally for a few days), or bring it back.
// Dismissed alerts are hidden from the alert lists (and so from the dashboard), never from reports.

const ALERT_ID = /^(expiry-[a-f0-9]{24}-(expiring|stopped)|lowstock-[a-f0-9]{24})$/;

export function alertKind(alertId: string): AlertKind {
  if (!ALERT_ID.test(alertId)) throw new AppError('Alert not found', 404);
  return alertId.startsWith('expiry-') ? 'expiry' : 'low_stock';
}

type Dismissed = { at: Date; by: string; note?: string; until?: Date };

// Dismissals that still apply, by alert ID (snoozes that ran out no longer count)
async function activeDismissals(): Promise<Map<string, Dismissed>> {
  const now = new Date();
  const rows = await AlertDismissal.find().lean();
  return new Map(
    rows
      .filter((r) => !r.until || r.until > now)
      .map((r) => [r.alertId, { at: r.createdAt, by: String(r.dismissedBy), note: r.note, until: r.until }])
  );
}

// A dismissal whose alert has gone (batch sold out, stock topped up) is removed,
// so the same problem shows up again if it comes back
async function forgetResolved(currentIds: Set<string>, kind: AlertKind): Promise<void> {
  const rows = await AlertDismissal.find({ kind }).select('alertId').lean();
  const gone = rows.map((r) => r.alertId).filter((id) => !currentIds.has(id));
  if (gone.length) await AlertDismissal.deleteMany({ alertId: mongoose.trusted({ $in: gone }) });
}

function split<T extends { alertId: string }>(alerts: T[], dismissed: Map<string, Dismissed>, includeDismissed: boolean) {
  const shown = alerts
    .filter((a) => includeDismissed || !dismissed.has(a.alertId))
    .map((a) => ({ ...a, dismissed: dismissed.get(a.alertId) ?? null }));
  return { shown, hiddenCount: alerts.filter((a) => dismissed.has(a.alertId)).length };
}

export async function expiryAlertsWithDismissals(days: number, includeDismissed: boolean) {
  const [alerts, dismissed] = await Promise.all([getExpiryAlerts(days), activeDismissals()]);
  // Only forget expiry dismissals when looking at the full warning window (a shorter window hides some)
  if (days >= inventoryRules().expiryWarningDays) {
    await forgetResolved(new Set([...alerts.expiringSoon, ...alerts.stoppedSelling].map((a) => a.alertId)), 'expiry');
  }
  const soon = split(alerts.expiringSoon, dismissed, includeDismissed);
  const stopped = split(alerts.stoppedSelling, dismissed, includeDismissed);
  return { expiringSoon: soon.shown, stoppedSelling: stopped.shown, dismissedCount: soon.hiddenCount + stopped.hiddenCount };
}

export async function lowStockAlertsWithDismissals(includeDismissed: boolean) {
  const [alerts, dismissed] = await Promise.all([getLowStockAlerts(), activeDismissals()]);
  await forgetResolved(new Set(alerts.map((a) => a.alertId)), 'low_stock');
  const { shown, hiddenCount } = split(alerts, dismissed, includeDismissed);
  return { items: shown, dismissedCount: hiddenCount };
}

// Open one alert: what it is about, and whether it is dismissed
export async function getAlert(alertId: string) {
  const kind = alertKind(alertId);
  const dismissed = (await activeDismissals()).get(alertId) ?? null;

  if (kind === 'low_stock') {
    const alert = (await getLowStockAlerts()).find((a) => a.alertId === alertId);
    if (!alert) throw new AppError('This alert is no longer active (stock is above the threshold now)', 404);
    return { kind, alert, dismissed };
  }
  const batchId = alertId.split('-')[1]!;
  const batch = await Batch.findById(batchId).select('expiryDate').lean();
  if (!batch) throw new AppError('Alert not found', 404);
  const all = await getExpiryAlerts(Math.max(inventoryRules().expiryWarningDays, 1));
  const alert = [...all.expiringSoon, ...all.stoppedSelling].find((a: ExpiryAlert) => a.alertId === alertId);
  if (!alert) throw new AppError('This alert is no longer active (the batch is sold out, written off, or its stage changed)', 404);
  return { kind, alert, dismissed };
}

export async function dismissAlert(alertId: string, input: DismissAlertInput, actor: ActorContext) {
  const { kind, alert } = await getAlert(alertId); // only alerts that exist right now can be dismissed
  const until = input.snoozeDays ? addDays(new Date(), input.snoozeDays) : undefined;
  await AlertDismissal.findOneAndUpdate(
    { alertId },
    { $set: { alertId, kind, note: input.note, until, dismissedBy: actor.adminId } },
    { upsert: true }
  );
  await recordAudit({
    admin: actor.adminId,
    action: 'alert.dismiss',
    entityType: kind === 'expiry' ? 'Batch' : 'Variant',
    entityId: kind === 'expiry' ? (alert as ExpiryAlert).batchId : (alert as LowStockAlert).variantId,
    after: { alertId, note: input.note, snoozeDays: input.snoozeDays },
    ip: actor.ip,
  });
  return getAlert(alertId);
}

export async function restoreAlert(alertId: string, actor: ActorContext) {
  const kind = alertKind(alertId);
  const removed = await AlertDismissal.findOneAndDelete({ alertId }).lean();
  if (!removed) throw new AppError('This alert is not dismissed', 409);
  await recordAudit({
    admin: actor.adminId,
    action: 'alert.restore',
    entityType: kind === 'expiry' ? 'Batch' : 'Variant',
    entityId: alertId.split('-')[1],
    after: { alertId },
    ip: actor.ip,
  });
  return { alertId, restored: true };
}
