import type { Request, Response } from 'express';
import * as orderService from './order.service.js';
import * as packingService from './packing.service.js';
import * as fulfillmentService from './fulfillment.service.js';
import * as manualOrderService from './manualOrder.service.js';
import * as codPendingService from './codPending.service.js';
import { codPendingQuerySchema } from './fulfillment.validation.js';
import { sendCsv } from '../../utils/csv.js';
import type { ManualOrderInput } from './manualOrder.validation.js';
import { actorFrom } from '../../middleware/requireAdmin.js';
import { parseOrThrow } from '../../middleware/validate.js';
import {
  listOrdersQuerySchema,
  type CancelOrderInput,
  type DeclineCancellationInput,
  type LogCallInput,
  type RecordCancellationRequestInput,
  type UpdateNotesInput,
} from './order.validation.js';
import type { PackOrderInput, UnpackOrderInput } from './packing.validation.js';
import type { DeliverOrderInput, FailDeliveryInput, RemitInput, ReturnOrderInput, ShipOrderInput } from './fulfillment.validation.js';
import * as contactService from './contact.service.js';
import * as invoiceService from './invoice.service.js';
import type { UpdateContactInput } from './contact.validation.js';
import { listCouriers } from '../../providers/couriers/index.js';

type IdParams = { id: string };

export async function list(req: Request, res: Response): Promise<void> {
  const query = parseOrThrow(listOrdersQuerySchema, req.query);
  res.json({ success: true, ...(await orderService.listOrders(query)) });
}

export async function get(req: Request<IdParams>, res: Response): Promise<void> {
  res.json({ success: true, ...(await orderService.getOrder(req.params.id)) });
}

export async function logCall(req: Request<IdParams>, res: Response): Promise<void> {
  const result = await orderService.logCall(req.params.id, req.body as LogCallInput, actorFrom(req));
  res.json({ success: true, ...result });
}

export async function cancel(req: Request<IdParams>, res: Response): Promise<void> {
  const result = await orderService.cancelOrder(req.params.id, req.body as CancelOrderInput, actorFrom(req));
  res.json({ success: true, ...result });
}

export async function updateNotes(req: Request<IdParams>, res: Response): Promise<void> {
  const result = await orderService.updateNotes(req.params.id, req.body as UpdateNotesInput, actorFrom(req));
  res.json({ success: true, ...result });
}



// ── Packing ───────────────────────────────────────────

export async function packingPlan(req: Request<IdParams>, res: Response): Promise<void> {
  res.json({ success: true, ...(await packingService.getPackingPlan(req.params.id)) });
}

export async function pack(req: Request<IdParams>, res: Response): Promise<void> {
  const result = await packingService.packOrder(req.params.id, (req.body ?? {}) as PackOrderInput, actorFrom(req));
  res.json({ success: true, ...result });
}

export async function unpack(req: Request<IdParams>, res: Response): Promise<void> {
  const result = await packingService.unpackOrder(req.params.id, req.body as UnpackOrderInput, actorFrom(req));
  res.json({ success: true, ...result });
}

export async function packingSlip(req: Request<IdParams>, res: Response): Promise<void> {
  res.json({ success: true, slip: await packingService.getPackingSlip(req.params.id) });
}




// ── Delivery ──────────────────────────────────────────

export async function ship(req: Request<IdParams>, res: Response): Promise<void> {
  const result = await fulfillmentService.shipOrder(req.params.id, req.body as ShipOrderInput, actorFrom(req));
  res.json({ success: true, ...result });
}

export async function deliver(req: Request<IdParams>, res: Response): Promise<void> {
  const result = await fulfillmentService.deliverOrder(req.params.id, (req.body ?? {}) as DeliverOrderInput, actorFrom(req));
  res.json({ success: true, ...result });
}

export async function failDelivery(req: Request<IdParams>, res: Response): Promise<void> {
  const result = await fulfillmentService.failDelivery(req.params.id, req.body as FailDeliveryInput, actorFrom(req));
  res.json({ success: true, ...result });
}

export async function returnOrder(req: Request<IdParams>, res: Response): Promise<void> {
  const result = await fulfillmentService.returnOrder(req.params.id, req.body as ReturnOrderInput, actorFrom(req));
  res.json({ success: true, ...result });
}

// B3: delivered COD orders the courier has not paid yet (?courier=tcs&olderThanDays=7&format=csv)
export async function codPending(req: Request, res: Response): Promise<void> {
  const query = parseOrThrow(codPendingQuerySchema, req.query);
  if (query.format === 'csv') return sendCsv(res, await codPendingService.codPendingCsv(query));
  res.json({ success: true, ...(await codPendingService.codPending(query)) });
}

export async function remit(req: Request, res: Response): Promise<void> {
  const result = await fulfillmentService.markRemitted(req.body as RemitInput, actorFrom(req));
  res.json({ success: true, ...result });
}


// ── Cancellation requests ─────────────────────────────

export async function recordCancellationRequest(req: Request<IdParams>, res: Response): Promise<void> {
  const result = await orderService.recordCancellationRequest(req.params.id, req.body as RecordCancellationRequestInput, actorFrom(req));
  res.json({ success: true, ...result });
}

export async function declineCancellationRequest(req: Request<IdParams>, res: Response): Promise<void> {
  const result = await orderService.declineCancellationRequest(req.params.id, req.body as DeclineCancellationInput, actorFrom(req));
  res.json({ success: true, ...result });
}


// ── Contact and address (12C) ─────────────────────────

export async function updateContact(req: Request<IdParams>, res: Response): Promise<void> {
  const result = await contactService.updateContact(req.params.id, req.body as UpdateContactInput, actorFrom(req));
  res.json({ success: true, ...result });
}

// ── Invoice (12C) ─────────────────────────────────────

export async function invoice(req: Request<IdParams>, res: Response): Promise<void> {
  res.json({ success: true, ...(await invoiceService.getInvoice(req.params.id)) });
}


// ── Manual order (13B) ────────────────────────────────

export async function createManual(req: Request, res: Response): Promise<void> {
  const result = await manualOrderService.createManualOrder(req.body as ManualOrderInput, actorFrom(req));
  res.status(201).json({ success: true, ...result });
}


// Admin: the couriers to choose from when dispatching
export function couriers(_req: Request, res: Response): void {
  res.json({ success: true, couriers: listCouriers() });
}