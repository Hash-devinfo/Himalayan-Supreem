import cron, { type ScheduledTask } from 'node-cron';
import { PKT_TIME_ZONE } from '../utils/dates.js';
import { runDailyInventoryCheck, type DailyInventorySummary } from './dailyInventory.job.js';
import { PAYMENT_SYNC_CRON, TRACKING_SYNC_CRON } from '../constants/postexTracking.js';
import { isPostexConfigured } from '../providers/couriers/postex/postexClient.js';
import { syncAllTracking, type TrackingSyncSummary } from '../modules/integrations/postex/postexTracking.service.js';
import { syncAllPayments, type PaymentSyncSummary } from '../modules/integrations/postex/postexPayments.service.js';
// Shared by the schedule and the "run now" admin route, so two runs never overlap.
let running = false;

// Returns the summary, or null if a run was already in progress.
// Errors are re-thrown so the admin route can report them; the schedule logs them.
export async function runDailyInventoryCheckOnce(trigger: string): Promise<DailyInventorySummary | null> {
  if (running) {
    console.log(`[jobs] Daily inventory check skipped (${trigger}): already running`);
    return null;
  }
  running = true;
  try {
    const summary = await runDailyInventoryCheck();
    console.log(`[jobs] Daily inventory check done (${trigger}):`, summary);
    return summary;
  } finally {
    running = false;
  }
}

function runInBackground(trigger: string): void {
  runDailyInventoryCheckOnce(trigger).catch((error: unknown) => {
    console.error(`[jobs] Daily inventory check failed (${trigger}):`, error);
  });
}
// PostEx tracking (20C): same idea, its own flag
let trackingRunning = false;

export async function runPostexTrackingOnce(trigger: string): Promise<TrackingSyncSummary | null> {
  if (trackingRunning) {
    console.log(`[jobs] PostEx tracking skipped (${trigger}): already running`);
    return null;
  }
  trackingRunning = true;
  try {
    const summary = await syncAllTracking();
    console.log(`[jobs] PostEx tracking done (${trigger}):`, summary);
    return summary;
  } finally {
    trackingRunning = false;
  }
}

// PostEx payments (20D): its own flag too
let paymentsRunning = false;

export async function runPostexPaymentsOnce(trigger: string): Promise<PaymentSyncSummary | null> {
  if (paymentsRunning) {
    console.log(`[jobs] PostEx payment check skipped (${trigger}): already running`);
    return null;
  }
  paymentsRunning = true;
  try {
    const summary = await syncAllPayments();
    console.log(`[jobs] PostEx payment check done (${trigger}):`, summary);
    return summary;
  } finally {
    paymentsRunning = false;
  }
}

const tasks: ScheduledTask[] = [];

export function startScheduler(): void {
  // 00:05 every day, Pakistan time: just after the date changes,
  // so batches reaching their stop-selling date come off sale first thing.
  const task = cron.schedule(
    '5 0 * * *',
    () => runInBackground('schedule'),
    { timezone: PKT_TIME_ZONE, name: 'daily-inventory', noOverlap: true }
  );
  tasks.push(task);

  // Also run once at startup, to catch up if the server was down at midnight.
  runInBackground('startup');

   if (isPostexConfigured()) {
    tasks.push(
      cron.schedule(
        TRACKING_SYNC_CRON,
        () => {
          runPostexTrackingOnce('schedule').catch((error: unknown) => console.error('[jobs] PostEx tracking failed (schedule):', error));
        },
        { timezone: PKT_TIME_ZONE, name: 'postex-tracking', noOverlap: true }
      )
    );
    // PostEx payments once a day (20D)
    tasks.push(
      cron.schedule(
        PAYMENT_SYNC_CRON,
        () => {
          runPostexPaymentsOnce('schedule').catch((error: unknown) => console.error('[jobs] PostEx payment check failed (schedule):', error));
        },
        { timezone: PKT_TIME_ZONE, name: 'postex-payments', noOverlap: true }
      )
    );
  }

  console.log(`[jobs] Scheduler started: daily inventory check at 00:05 PKT${isPostexConfigured() ? '; PostEx tracking every 2 hours; PostEx payments daily at 06:40' : ''}`);
}

export function stopScheduler(): void {
  for (const task of tasks) {
    void task.stop();
  }
  tasks.length = 0;
}