import type { Request, Response } from 'express';
import { actorFrom } from '../../../middleware/requireAdmin.js';
import { parseOrThrow } from '../../../middleware/validate.js';
import * as postexService from './postex.service.js';
import { integrationLogQuerySchema, type CancelBookingInput, type LoadSheetInput, type MatchCityInput, type PostexSettingsInput, type ShipperAdviceInput } from './postex.validation.js';
import * as bookingService from './postexBooking.service.js';
import * as trackingService from './postexTracking.service.js';
import * as paymentService from './postexPayments.service.js';
import { runPostexPaymentsOnce, runPostexTrackingOnce } from '../../../jobs/scheduler.js';



export async function status(_req: Request, res: Response): Promise<void> {
  res.json({ success: true, postex: await postexService.postexStatus() });
}

export async function check(req: Request, res: Response): Promise<void> {
  res.json({ success: true, ...(await postexService.checkConnection(actorFrom(req))) });
}

export async function updateSettings(req: Request, res: Response): Promise<void> {
  res.json({ success: true, postex: await postexService.updatePostexSettings(req.body as PostexSettingsInput, actorFrom(req)) });
}

export async function syncCities(req: Request, res: Response): Promise<void> {
  res.json({ success: true, ...(await postexService.syncPostexCities(actorFrom(req))) });
}

export async function matchCity(req: Request<{ cityId: string }>, res: Response): Promise<void> {
  res.json({ success: true, ...(await postexService.matchCity(req.params.cityId, req.body as MatchCityInput, actorFrom(req))) });
}

export async function logs(req: Request, res: Response): Promise<void> {
  const query = parseOrThrow(integrationLogQuerySchema, req.query);
  res.json({ success: true, ...(await postexService.listIntegrationLogs(query)) });
}


// ── Bookings (20B) ────────────────────────────────────

type OrderParams = { id: string };

function sendPdf(res: Response, file: { pdf: Buffer; filename: string }): void {
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${file.filename}"`);
  res.setHeader('Cache-Control', 'no-store');
  res.send(file.pdf);
}

export async function book(req: Request<OrderParams>, res: Response): Promise<void> {
  res.json({ success: true, ...(await bookingService.bookParcel(req.params.id, actorFrom(req))) });
}

export async function cancelBooking(req: Request<OrderParams>, res: Response): Promise<void> {
  res.json({ success: true, ...(await bookingService.cancelBooking(req.params.id, req.body as CancelBookingInput, actorFrom(req))) });
}

export async function airwayBill(req: Request<OrderParams>, res: Response): Promise<void> {
  sendPdf(res, await bookingService.airwayBill(req.params.id));
}

export async function loadSheet(req: Request, res: Response): Promise<void> {
  sendPdf(res, await bookingService.loadSheet(req.body as LoadSheetInput, actorFrom(req)));
}

export async function citySuggestions(_req: Request, res: Response): Promise<void> {
  res.json({ success: true, ...(await bookingService.citySuggestions()) });
}


// ── Tracking (20C) ────────────────────────────────────

export async function track(req: Request<OrderParams>, res: Response): Promise<void> {
  res.json({ success: true, ...(await trackingService.trackOne(req.params.id, actorFrom(req))) });
}

export async function syncTracking(_req: Request, res: Response): Promise<void> {
  const summary = await runPostexTrackingOnce('admin');
  if (!summary) {
    res.status(409).json({ success: false, message: 'A PostEx tracking check is already running. Try again in a minute.' });
    return;
  }
  res.json({ success: true, summary });
}

export async function shipperAdvice(req: Request<OrderParams>, res: Response): Promise<void> {
  res.json({ success: true, ...(await trackingService.saveShipperAdvice(req.params.id, req.body as ShipperAdviceInput, actorFrom(req))) });
}

export async function attention(_req: Request, res: Response): Promise<void> {
  res.json({ success: true, ...(await trackingService.attentionList()) });
}
// ── Payments (20D) ────────────────────────────────────

export async function paymentStatus(req: Request<OrderParams>, res: Response): Promise<void> {
  res.json({ success: true, ...(await paymentService.paymentOne(req.params.id, actorFrom(req))) });
}

export async function syncPayments(_req: Request, res: Response): Promise<void> {
  const summary = await runPostexPaymentsOnce('admin');
  if (!summary) {
    res.status(409).json({ success: false, message: 'A PostEx payment check is already running. Try again in a minute.' });
    return;
  }
  res.json({ success: true, summary });
}
