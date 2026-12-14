import { timingSafeEqual } from 'node:crypto';
import { Router, type NextFunction, type Request, type Response } from 'express';
import env from '../config/env.js';
import { isPostexConfigured } from '../providers/couriers/postex/postexClient.js';
import { runDailyInventoryCheckOnce, runPostexPaymentsOnce, runPostexTrackingOnce } from './scheduler.js';

// Public: /api/jobs. Called on a schedule by Vercel Cron Jobs (see vercel.json), never by people.
// Vercel sends "Authorization: Bearer <CRON_SECRET>". Without CRON_SECRET set, these routes stay off.
export const jobRoutes = Router();

function cronOnly(req: Request, res: Response, next: NextFunction): void {
  const secret = env.cronSecret;
  if (!secret) {
    res.status(404).json({ success: false, message: 'Not found' });
    return;
  }
  const given = Buffer.from(req.get('authorization') ?? '');
  const expected = Buffer.from(`Bearer ${secret}`);
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) {
    res.status(401).json({ success: false, message: 'Not allowed' });
    return;
  }
  next();
}

jobRoutes.use(cronOnly);

// The job runs before the answer is sent, so Vercel keeps the function alive until it is done.
// null = skipped because the same job was already running.

// Stop-selling dates, expiry, low stock, shortfall orders, abandoned carts
jobRoutes.get('/daily', async (_req: Request, res: Response) => {
  const summary = await runDailyInventoryCheckOnce('cron');
  res.json({ success: true, job: 'daily', skipped: summary === null, summary });
});

jobRoutes.get('/postex-tracking', async (_req: Request, res: Response) => {
  if (!isPostexConfigured()) {
    res.json({ success: true, job: 'postex-tracking', skipped: true, reason: 'PostEx is not set up' });
    return;
  }
  const summary = await runPostexTrackingOnce('cron');
  res.json({ success: true, job: 'postex-tracking', skipped: summary === null, summary });
});

jobRoutes.get('/postex-payments', async (_req: Request, res: Response) => {
  if (!isPostexConfigured()) {
    res.json({ success: true, job: 'postex-payments', skipped: true, reason: 'PostEx is not set up' });
    return;
  }
  const summary = await runPostexPaymentsOnce('cron');
  res.json({ success: true, job: 'postex-payments', skipped: summary === null, summary });
});
