import type { Request, Response } from 'express';
import * as inventoryService from './inventory.service.js';
import * as alertsService from './alerts.service.js';
import { actorFrom } from '../../middleware/requireAdmin.js';
import { parseOrThrow } from '../../middleware/validate.js';
import {
  alertListQuerySchema,
  expiringQuerySchema,
  listBatchesQuerySchema,
  movementsQuerySchema,
  type AdjustStockInput,
  type DismissAlertInput,
  type ReceiveBatchInput,
  type UpdateBatchInput,
} from './inventory.validation.js';
import { runDailyInventoryCheckOnce } from '../../jobs/scheduler.js';
import { recordAudit } from '../audit/audit.service.js';
import AppError from '../../utils/AppError.js';

type VariantParams = { productId: string; variantId: string };
type BatchParams = VariantParams & { batchId: string };

// ── Batches of one size ───────────────────────────────

export async function listBatches(req: Request<VariantParams>, res: Response): Promise<void> {
  const { productId, variantId } = req.params;
  const query = parseOrThrow(listBatchesQuerySchema, req.query);
  const result = await inventoryService.listBatches(productId, variantId, query);
  res.json({ success: true, ...result });
}

export async function receiveBatch(req: Request<VariantParams>, res: Response): Promise<void> {
  const { productId, variantId } = req.params;
  const input = req.body as ReceiveBatchInput;
  const result = await inventoryService.receiveBatch(productId, variantId, input, actorFrom(req));
  res.status(201).json({ success: true, ...result });
}

export async function updateBatch(req: Request<BatchParams>, res: Response): Promise<void> {
  const { productId, variantId, batchId } = req.params;
  const input = req.body as UpdateBatchInput;
  const batch = await inventoryService.updateBatch(productId, variantId, batchId, input, actorFrom(req));
  res.json({ success: true, batch });
}

export async function adjustStock(req: Request<BatchParams>, res: Response): Promise<void> {
  const { productId, variantId, batchId } = req.params;
  const input = req.body as AdjustStockInput;
  const result = await inventoryService.adjustStock(productId, variantId, batchId, input, actorFrom(req));
  res.json({ success: true, ...result });
}

// ── Store-wide inventory ──────────────────────────────

export async function listMovements(req: Request, res: Response): Promise<void> {
  const query = parseOrThrow(movementsQuerySchema, req.query);
  const result = await inventoryService.listMovements(query);
  res.json({ success: true, ...result });
}

export async function expiryAlerts(req: Request, res: Response): Promise<void> {
  const { days, includeDismissed } = parseOrThrow(expiringQuerySchema, req.query);
  const alerts = await alertsService.expiryAlertsWithDismissals(days, includeDismissed);
  res.json({ success: true, days, ...alerts });
}

export async function lowStockAlerts(req: Request, res: Response): Promise<void> {
  const { includeDismissed } = parseOrThrow(alertListQuerySchema, req.query);
  res.json({ success: true, ...(await alertsService.lowStockAlertsWithDismissals(includeDismissed)) });
}

// ── One alert (B4): open, dismiss, bring back ─────────

type AlertParams = { alertId: string };

export async function getAlert(req: Request<AlertParams>, res: Response): Promise<void> {
  res.json({ success: true, ...(await alertsService.getAlert(req.params.alertId)) });
}

export async function dismissAlert(req: Request<AlertParams>, res: Response): Promise<void> {
  res.json({ success: true, ...(await alertsService.dismissAlert(req.params.alertId, req.body as DismissAlertInput, actorFrom(req))) });
}

export async function restoreAlert(req: Request<AlertParams>, res: Response): Promise<void> {
  res.json({ success: true, ...(await alertsService.restoreAlert(req.params.alertId, actorFrom(req))) });
}


// ── Run the daily check now (instead of waiting for 00:05) ──

export async function runDailyCheck(req: Request, res: Response): Promise<void> {
  const actor = actorFrom(req);
  const summary = await runDailyInventoryCheckOnce('admin');
  if (!summary) {
    throw new AppError('The daily inventory check is already running. Try again in a minute.', 409);
  }
  await recordAudit({ admin: actor.adminId, action: 'job.run_manually', entityType: 'Job', after: { job: 'daily-inventory' }, ip: actor.ip });
  res.json({ success: true, summary });
}