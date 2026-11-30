import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Phase 20C: PostEx tracking. PostEx is never called for real: fetch is replaced by a fake.
// All data below is FICTIONAL.
process.env.POSTEX_TOKEN = 'test-postex-token-FICTIONAL';
process.env.POSTEX_ENV = 'uat';

const { default: app } = await import('../src/app.js');
const { default: Admin } = await import('../src/models/Admin.js');
const { default: City } = await import('../src/models/City.js');
const { default: Order } = await import('../src/models/Order.js');
const { default: Setting, SETTINGS_ID } = await import('../src/models/Setting.js');
const { default: IntegrationLog } = await import('../src/models/IntegrationLog.js');
const fx = await import('./helpers/fixtures.js');
const { logCall } = await import('../src/modules/orders/order.service.js');
const { packOrder } = await import('../src/modules/orders/packing.service.js');
const { bookParcel } = await import('../src/modules/integrations/postex/postexBooking.service.js');
const tracking = await import('../src/modules/integrations/postex/postexTracking.service.js');
const { trackingEventOf } = await import('../src/constants/postexTracking.js');

type Call = { method: string; url: string; body?: Record<string, unknown> };
const calls: Call[] = [];
let parcelStatus: Record<string, string | 'error'>; // tracking number -> PostEx status
let trackingCount = 0;

beforeEach(() => {
  calls.length = 0;
  trackingCount = 0;
  parcelStatus = {};
  vi.stubGlobal('fetch', async (input: URL | string, init?: RequestInit) => {
    const url = String(input);
    calls.push({ method: init?.method ?? 'GET', url, body: init?.body ? JSON.parse(String(init.body)) : undefined });
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });

    if (url.includes('create-order')) return json({ statusCode: '200', statusMessage: 'ORDER HAS BEEN CREATED', dist: { trackingNumber: `2472042000${++trackingCount}` } });
    if (url.includes('save-shipper-advice')) return new Response('', { status: 200 });
    const track = url.match(/track-order\/([^/?]+)/);
    if (track) {
      const status = parcelStatus[decodeURIComponent(track[1]!)];
      if (status === 'error') return new Response('Service Unavailable', { status: 503 });
      if (!status) return json({ statusCode: '404', statusMessage: 'ORDER NOT FOUND' }, 404);
      return json({
        statusCode: '200',
        statusMessage: 'SUCCESSFULLY OPERATED',
        dist: {
          transactionStatus: status,
          transactionStatusHistory: [
            { transactionStatusMessage: "At Merchant's Warehouse", transactionStatusMessageCode: '0001' },
            { transactionStatusMessage: status === 'Attempted' ? 'Attempt Made: Customer not available' : status, transactionStatusMessageCode: '0003' },
          ],
        },
      });
    }
    return json({ statusCode: '404', statusMessage: 'NOT FOUND' }, 404);
  });
});

afterEach(() => vi.unstubAllGlobals());

async function storeAdmin() {
  return Admin.create({ name: 'Test Admin (FICTIONAL)', email: 'postex.tracking@example.com', passwordHash: await bcrypt.hash('test-password-123', 4) });
}

// One store per test (the database is emptied between tests)
let shop: { cityId: string; size: Awaited<ReturnType<typeof fx.createVariant>> } | undefined;
beforeEach(() => {
  shop = undefined;
});

// A packed order booked with PostEx (tracking 24720420001, 24720420002…)
async function bookedOrder() {
  if (!shop) {
    await storeAdmin();
    const store = await fx.createStore();
    await City.updateOne({ _id: store.city._id }, { $set: { postex: { name: 'LAHORE', delivers: true, manual: false, checkedAt: new Date() } } });
    await Setting.updateOne({ _id: SETTINGS_ID }, { $set: { 'postex.pickupAddressCode': '050' } });
    const size = await fx.createVariant(store.product._id, { price: 1000, weightGrams: 300 });
    await fx.receive(size, 'TEST-TRK-1', 20, 300);
    shop = { cityId: store.cityId, size };
  }
  const { orderNumber } = await fx.order([{ variant: shop.size, qty: 1 }], shop.cityId, fx.nextPhone());
  await logCall(orderNumber, { outcome: 'confirmed' }, fx.actor);
  await packOrder(orderNumber, {}, fx.actor);
  const { booking } = await bookParcel(orderNumber, fx.actor);
  return { orderNumber, trackingNumber: (booking as { trackingNumber: string }).trackingNumber };
}

describe('Reading PostEx statuses', () => {
  it('understands PostEx words, whatever the spacing or capitals', () => {
    expect(trackingEventOf('PostEx WareHouse')).toBe('in_transit');
    expect(trackingEventOf('En-Route to PostEx warehouse')).toBe('in_transit');
    expect(trackingEventOf('Out For Delivery')).toBe('in_transit');
    expect(trackingEventOf('Attempted')).toBe('attempted');
    expect(trackingEventOf('Delivered')).toBe('delivered');
    expect(trackingEventOf('Out For Return')).toBe('returning');
    expect(trackingEventOf('Un-Assigned By Me')).toBe('cancelled');
    expect(trackingEventOf('Something New')).toBe('unknown');
  });
});

describe('Orders move forward by themselves', () => {
  it('picked up -> Shipped, then delivered -> Delivered with the COD collected', async () => {
    const { orderNumber, trackingNumber } = await bookedOrder();

    parcelStatus[trackingNumber] = 'Booked';
    let summary = await tracking.syncAllTracking();
    expect(summary).toMatchObject({ checked: 1, shipped: 0 });
    expect((await fx.findOrder(orderNumber))!.status).toBe('packing');

    parcelStatus[trackingNumber] = 'Picked By PostEx';
    summary = await tracking.syncAllTracking();
    expect(summary).toMatchObject({ checked: 1, shipped: 1 });
    let order = await fx.findOrder(orderNumber);
    expect(order!.status).toBe('shipped');
    expect(order!.fulfillment).toMatchObject({ courier: 'postex', trackingNumber });
    expect(order!.fulfillment.courierTracking).toMatchObject({ status: 'Picked By PostEx', event: 'in_transit' });
    expect(order!.fulfillment.courierTracking!.history).toEqual(["At Merchant's Warehouse", 'Picked By PostEx']);
    expect(order!.statusHistory.at(-1)!.note).toBe('Automatic (PostEx): Picked By PostEx');

    parcelStatus[trackingNumber] = 'Delivered';
    summary = await tracking.syncAllTracking();
    expect(summary).toMatchObject({ checked: 1, delivered: 1 });
    order = await fx.findOrder(orderNumber);
    expect(order!.status).toBe('delivered');
    expect(order!.payment).toMatchObject({ status: 'collected', amountCollected: order!.pricing.total });

    // Delivered orders are not checked again
    expect((await tracking.syncAllTracking()).checked).toBe(0);
  });

  it('delivered straight from Packing (missed the pickup update): Shipped then Delivered', async () => {
    const { orderNumber, trackingNumber } = await bookedOrder();
    parcelStatus[trackingNumber] = 'Delivered';
    await tracking.syncAllTracking();
    const order = await fx.findOrder(orderNumber);
    expect(order!.statusHistory.map((h) => h.status).slice(-2)).toEqual(['shipped', 'delivered']);
  });

  it('coming back -> Delivery failed; once returned it is an alert to restock, and no longer checked', async () => {
    const { orderNumber, trackingNumber } = await bookedOrder();
    parcelStatus[trackingNumber] = 'Out For Delivery';
    await tracking.syncAllTracking();

    parcelStatus[trackingNumber] = 'Out For Return';
    expect(await tracking.syncAllTracking()).toMatchObject({ deliveryFailed: 1 });
    const order = await fx.findOrder(orderNumber);
    expect(order!.status).toBe('delivery_failed');
    expect(order!.fulfillment.failureReason).toContain('Out For Return (PostEx)');

    parcelStatus[trackingNumber] = 'Returned';
    await tracking.syncAllTracking();
    const { items } = await tracking.attentionList();
    expect(items).toEqual([expect.objectContaining({ orderNumber, reason: 'returned' })]);
    expect((await tracking.syncAllTracking()).checked).toBe(0);
  });

  it('cancelled in the PostEx portal before pickup: the booking is freed', async () => {
    const { orderNumber, trackingNumber } = await bookedOrder();
    parcelStatus[trackingNumber] = 'Un-Assigned By Me';
    expect(await tracking.syncAllTracking()).toMatchObject({ bookingsCancelled: 1 });
    const order = await fx.findOrder(orderNumber);
    expect(order!.status).toBe('packing');
    expect(order!.fulfillment.booking).toMatchObject({ status: 'cancelled', error: 'Cancelled in the PostEx portal' });
  });
});

describe('Alerts and shipper advice', () => {
  it('a failed attempt is an alert until the admin tells PostEx to retry', async () => {
    const { orderNumber, trackingNumber } = await bookedOrder();
    parcelStatus[trackingNumber] = 'Attempted';
    await tracking.syncAllTracking();
    expect((await fx.findOrder(orderNumber))!.status).toBe('shipped'); // nothing decided yet

    let { items } = await tracking.attentionList();
    expect(items).toEqual([expect.objectContaining({ orderNumber, reason: 'attempted', detail: 'Attempt Made: Customer not available' })]);

    await tracking.saveShipperAdvice(orderNumber, { decision: 'retry', remarks: 'TEST customer home after 5pm' }, fx.actor);
    const advice = calls.find((c) => c.url.includes('save-shipper-advice'))!;
    expect(advice).toMatchObject({ method: 'PUT', body: { trackingNumber, statusId: 2, remarks: 'TEST customer home after 5pm' } });
    ({ items } = await tracking.attentionList());
    expect(items).toHaveLength(0);
    expect(await IntegrationLog.countDocuments({ action: 'shipper_advice', status: 'success' })).toBe(1);
  });

  it('unknown status, failed checks, no pickup and no movement are alerts; one failure does not stop the rest', async () => {
    const a = await bookedOrder();
    const b = await bookedOrder();
    parcelStatus[a.trackingNumber] = 'Picked By PostEx';
    parcelStatus[b.trackingNumber] = 'Picked By PostEx';
    await tracking.syncAllTracking();

    parcelStatus[a.trackingNumber] = 'Lost In Space';
    parcelStatus[b.trackingNumber] = 'error';
    const summary = await tracking.syncAllTracking();
    expect(summary).toMatchObject({ checked: 2, failed: 1 });

    let reasons = (await tracking.attentionList()).items.map((i) => `${i.orderNumber}:${i.reason}`);
    expect(reasons).toContain(`${a.orderNumber}:check_status`);
    expect(reasons).toContain(`${b.orderNumber}:tracking_error`);

    // Not picked up for days / no movement for a week (dates moved back)
    const c = await bookedOrder();
    await Order.updateOne({ orderNumber: c.orderNumber }, { $set: { 'fulfillment.booking.bookedAt': new Date(Date.now() - 4 * 86_400_000) } });
    await Order.updateOne({ orderNumber: a.orderNumber }, { $set: { 'fulfillment.courierTracking.changedAt': new Date(Date.now() - 8 * 86_400_000) } });
    reasons = (await tracking.attentionList()).items.map((i) => `${i.orderNumber}:${i.reason}`);
    expect(reasons).toContain(`${c.orderNumber}:not_picked_up`);
    expect(reasons).toContain(`${a.orderNumber}:no_movement`);

    // Successful checks are not written to the PostEx log (only failures)
    expect(await IntegrationLog.countDocuments({ action: 'sync_status', status: 'success' })).toBe(0);
    expect(await IntegrationLog.countDocuments({ action: 'sync_status', status: 'failed' })).toBeGreaterThan(0);
  });
});

describe('Admin API', () => {
  it('check one order, sync all, alerts, shipper advice; admin only', async () => {
    const { orderNumber, trackingNumber } = await bookedOrder();
    await request(app).post('/api/admin/integrations/postex/sync-tracking').expect(401);
    await request(app).get('/api/admin/integrations/postex/attention').expect(401);

    const agent = request.agent(app);
    await agent.post('/api/admin/auth/login').send({ email: 'postex.tracking@example.com', password: 'test-password-123' }).expect(200);

    parcelStatus[trackingNumber] = 'Out For Delivery';
    const one = await agent.post(`/api/admin/integrations/postex/orders/${orderNumber}/track`).expect(200);
    expect(one.body).toMatchObject({ postexStatus: 'Out For Delivery', applied: 'shipped', status: 'shipped' });

    parcelStatus[trackingNumber] = 'Attempted';
    const sync = await agent.post('/api/admin/integrations/postex/sync-tracking').expect(200);
    expect(sync.body.summary).toMatchObject({ checked: 1 });

    const alerts = await agent.get('/api/admin/integrations/postex/attention').expect(200);
    expect(alerts.body.items[0]).toMatchObject({ orderNumber, reason: 'attempted' });

    await agent.post(`/api/admin/integrations/postex/orders/${orderNumber}/shipper-advice`).send({ decision: 'maybe', remarks: 'x' }).expect(400);
    const advice = await agent
      .post(`/api/admin/integrations/postex/orders/${orderNumber}/shipper-advice`)
      .send({ decision: 'return', remarks: 'TEST customer refused on the phone' })
      .expect(200);
    expect(advice.body.advice.decision).toBe('return');
    expect(calls.find((c) => c.url.includes('save-shipper-advice'))!.body).toMatchObject({ statusId: 1 });
  });
});
