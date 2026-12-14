import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

// Vercel deployment: scheduled job routes (protected by CRON_SECRET) and the start-up check.
// The secret below is FICTIONAL and used only in this test.
process.env.CRON_SECRET = 'test-cron-secret-0123456789';

const { default: app } = await import('../src/app.js');
const { serverlessReady } = await import('../src/middleware/serverlessReady.js');
const { default: Batch } = await import('../src/models/Batch.js');
const fx = await import('./helpers/fixtures.js');

const AUTH = { Authorization: 'Bearer test-cron-secret-0123456789' };

describe('Scheduled jobs (/api/jobs)', () => {
  it('refused without the right secret', async () => {
    await request(app).get('/api/jobs/daily').expect(401);
    await request(app).get('/api/jobs/daily').set('Authorization', 'Bearer wrong').expect(401);
    await request(app).get('/api/jobs/daily').set('Authorization', 'test-cron-secret-0123456789').expect(401);
  });

  it('the daily job runs the inventory check and answers with its summary', async () => {
    const { product } = await fx.createStore();
    const variant = await fx.createVariant(product._id, { label: '250 g', price: 1000 });
    await fx.oldBatch(variant, 'TEST-EXPIRED', 5, -1); // already expired: the job writes it off
    const res = await request(app).get('/api/jobs/daily').set(AUTH).expect(200);
    expect(res.body).toMatchObject({ success: true, job: 'daily', skipped: false, summary: expect.any(Object) });
    const batch = await Batch.findOne({ batchNumber: 'TEST-EXPIRED' }).lean();
    expect(batch?.status).toBe('written_off');
  });

  it('PostEx jobs are skipped when PostEx is not set up', async () => {
    const tracking = await request(app).get('/api/jobs/postex-tracking').set(AUTH).expect(200);
    expect(tracking.body).toMatchObject({ skipped: true, reason: 'PostEx is not set up' });
    const payments = await request(app).get('/api/jobs/postex-payments').set(AUTH).expect(200);
    expect(payments.body).toMatchObject({ skipped: true });
  });
});

describe('Start-up check on Vercel', () => {
  it('connected: the request goes on', async () => {
    const next = vi.fn();
    const res = { status: vi.fn(), json: vi.fn() };
    await serverlessReady({} as never, res as never, next);
    expect(next).toHaveBeenCalledOnce();
    expect(res.status).not.toHaveBeenCalled();
  });
});
