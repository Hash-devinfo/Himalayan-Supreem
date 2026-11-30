import bcrypt from 'bcryptjs';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

// B4: inventory alerts with IDs: open, dismiss (or snooze), bring back. All data FICTIONAL.
const { default: app } = await import('../src/app.js');
const { default: Admin } = await import('../src/models/Admin.js');
const { default: AlertDismissal } = await import('../src/models/AlertDismissal.js');
const { default: AuditLog } = await import('../src/models/AuditLog.js');
const { default: Batch } = await import('../src/models/Batch.js');
const fx = await import('./helpers/fixtures.js');
const { addDays, startOfTodayPkt } = await import('../src/utils/dates.js');

async function setup() {
  const store = await fx.createStore();
  await Admin.create({ name: 'Test Admin (FICTIONAL)', email: 'alerts.admin@example.com', passwordHash: await bcrypt.hash('test-password-123', 4) });
  const agent = request.agent(app);
  await agent.post('/api/admin/auth/login').send({ email: 'alerts.admin@example.com', password: 'test-password-123' }).expect(200);
  return { agent, store };
}

describe('Expiry alerts with IDs', () => {
  it('each alert has an ID and the product, size and batch to open; dismiss hides it, restore brings it back', async () => {
    const { agent, store } = await setup();
    const size = await fx.createVariant(store.product._id);
    const batch = await fx.receive(size, 'TEST-ALERT-1', 20, 30); // expires in 30 days: inside the 60-day warning

    let res = await agent.get('/api/admin/inventory/alerts/expiry').expect(200);
    const alert = res.body.expiringSoon[0];
    expect(alert).toMatchObject({
      alertId: `expiry-${batch.id}-expiring`,
      batchId: batch.id,
      productId: String(store.product._id),
      variantId: size.id,
      dismissed: null,
    });

    const opened = await agent.get(`/api/admin/inventory/alerts/${alert.alertId}`).expect(200);
    expect(opened.body).toMatchObject({ kind: 'expiry', alert: { batchNumber: 'TEST-ALERT-1' }, dismissed: null });

    await agent.post(`/api/admin/inventory/alerts/${alert.alertId}/dismiss`).send({ note: 'TEST put on a discount' }).expect(200);
    res = await agent.get('/api/admin/inventory/alerts/expiry').expect(200);
    expect(res.body).toMatchObject({ expiringSoon: [], dismissedCount: 1 });
    res = await agent.get('/api/admin/inventory/alerts/expiry?includeDismissed=true').expect(200);
    expect(res.body.expiringSoon[0].dismissed).toMatchObject({ note: 'TEST put on a discount' });

    await agent.delete(`/api/admin/inventory/alerts/${alert.alertId}/dismiss`).expect(200);
    await agent.delete(`/api/admin/inventory/alerts/${alert.alertId}/dismiss`).expect(409);
    res = await agent.get('/api/admin/inventory/alerts/expiry').expect(200);
    expect(res.body.expiringSoon).toHaveLength(1);

    const actions = (await AuditLog.find({ action: /^alert\./ }).lean()).map((a) => a.action);
    expect(actions).toEqual(['alert.dismiss', 'alert.restore']);
  });

  it('when the batch stops selling it is a new alert, so it shows again even if "expiring soon" was dismissed', async () => {
    const { agent, store } = await setup();
    const size = await fx.createVariant(store.product._id);
    const batch = await fx.receive(size, 'TEST-ALERT-2', 20, 30);
    await agent.post(`/api/admin/inventory/alerts/expiry-${batch.id}-expiring/dismiss`).send({}).expect(200);

    await Batch.updateOne({ _id: batch.id }, { $set: { expiryDate: addDays(startOfTodayPkt(), 3) } }); // within the 7-day stop
    const res = await agent.get('/api/admin/inventory/alerts/expiry').expect(200);
    expect(res.body.stoppedSelling.map((a: { alertId: string }) => a.alertId)).toEqual([`expiry-${batch.id}-stopped`]);
    // The old dismissal is forgotten
    expect(await AlertDismissal.countDocuments({ alertId: `expiry-${batch.id}-expiring` })).toBe(0);
  });

  it('a snoozed alert comes back after its days', async () => {
    const { agent, store } = await setup();
    const size = await fx.createVariant(store.product._id);
    const batch = await fx.receive(size, 'TEST-ALERT-3', 20, 30);
    const alertId = `expiry-${batch.id}-expiring`;

    const dismissed = await agent.post(`/api/admin/inventory/alerts/${alertId}/dismiss`).send({ snoozeDays: 7 }).expect(200);
    expect(new Date(dismissed.body.dismissed.until).getTime()).toBeGreaterThan(Date.now() + 6 * 86_400_000);
    expect((await agent.get('/api/admin/inventory/alerts/expiry').expect(200)).body.expiringSoon).toHaveLength(0);

    await AlertDismissal.updateOne({ alertId }, { $set: { until: new Date(Date.now() - 1000) } });
    expect((await agent.get('/api/admin/inventory/alerts/expiry').expect(200)).body.expiringSoon).toHaveLength(1);
    await agent.post(`/api/admin/inventory/alerts/${alertId}/dismiss`).send({ snoozeDays: 0 }).expect(400);
  });
});

describe('Low-stock alerts with IDs', () => {
  it('dismissed while low; topping up forgets it, so a new shortage shows again', async () => {
    const { agent, store } = await setup();
    const size = await fx.createVariant(store.product._id);
    const batch = await fx.receive(size, 'TEST-LOW-1', 3, 300); // 3 left, threshold 5
    const alertId = `lowstock-${size.id}`;

    let res = await agent.get('/api/admin/inventory/alerts/low-stock').expect(200);
    expect(res.body.items[0]).toMatchObject({ alertId, variantId: size.id, availableQty: 3 });
    await agent.post(`/api/admin/inventory/alerts/${alertId}/dismiss`).send({ note: 'TEST reorder placed' }).expect(200);
    res = await agent.get('/api/admin/inventory/alerts/low-stock').expect(200);
    expect(res.body).toMatchObject({ items: [], dismissedCount: 1 });

    // Topped up: no longer low, the dismissal is forgotten
    await agent
      .post(`/api/admin/products/${String(store.product._id)}/variants/${size.id}/batches/${batch.id}/adjust`)
      .send({ type: 'adjusted_in', quantity: 10, reason: 'TEST counted again' })
      .expect(200);
    await agent.get('/api/admin/inventory/alerts/low-stock').expect(200);
    expect(await AlertDismissal.countDocuments({ alertId })).toBe(0);
    await agent.get(`/api/admin/inventory/alerts/${alertId}`).expect(404);

    // Low again: the alert shows again
    await agent
      .post(`/api/admin/products/${String(store.product._id)}/variants/${size.id}/batches/${batch.id}/adjust`)
      .send({ type: 'damaged', quantity: 11, reason: 'TEST broken jars' })
      .expect(200);
    res = await agent.get('/api/admin/inventory/alerts/low-stock').expect(200);
    expect(res.body.items.map((i: { alertId: string }) => i.alertId)).toEqual([alertId]);
  });

  it('unknown or malformed IDs, and admin only', async () => {
    const { agent } = await setup();
    await request(app).get('/api/admin/inventory/alerts/expiry').expect(401);
    await agent.get('/api/admin/inventory/alerts/lowstock-0123456789abcdef01234567').expect(404);
    await agent.get('/api/admin/inventory/alerts/expiry-0123456789abcdef01234567-expiring').expect(404);
    await agent.get('/api/admin/inventory/alerts/whatever').expect(404);
    await agent.post('/api/admin/inventory/alerts/whatever/dismiss').send({}).expect(404);
  });
});
