import bcrypt from 'bcryptjs';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// Phase 20D: PostEx fees and COD payments. PostEx is never called for real: fetch is replaced
// by a fake. All data below is FICTIONAL.
process.env.POSTEX_TOKEN = 'test-postex-token-FICTIONAL';
process.env.POSTEX_ENV = 'uat';

const { default: app } = await import('../src/app.js');
const { default: Admin } = await import('../src/models/Admin.js');
const { default: AuditLog } = await import('../src/models/AuditLog.js');
const { default: City } = await import('../src/models/City.js');
const { default: Order } = await import('../src/models/Order.js');
const { default: Setting, SETTINGS_ID } = await import('../src/models/Setting.js');
const fx = await import('./helpers/fixtures.js');
const { logCall } = await import('../src/modules/orders/order.service.js');
const { packOrder } = await import('../src/modules/orders/packing.service.js');
const { bookParcel } = await import('../src/modules/integrations/postex/postexBooking.service.js');
const tracking = await import('../src/modules/integrations/postex/postexTracking.service.js');
const payments = await import('../src/modules/integrations/postex/postexPayments.service.js');
const { profitReport } = await import('../src/modules/reports/profit.service.js');

type Call = { method: string; url: string };
type Parcel = { status: string; fee?: number; tax?: number; reversalFee?: number; reversalTax?: number };
type Payment = { settle: boolean; settlementDate?: string; cpr1?: string; cpr2?: string } | 'error';
const calls: Call[] = [];
let parcels: Record<string, Parcel>; // tracking number -> what PostEx's tracking says
let paid: Record<string, Payment>; // tracking number -> what PostEx's payment status says
let trackingCount = 0;

beforeEach(() => {
  calls.length = 0;
  trackingCount = 0;
  parcels = {};
  paid = {};
  vi.stubGlobal('fetch', async (input: URL | string, init?: RequestInit) => {
    const url = String(input);
    calls.push({ method: init?.method ?? 'GET', url });
    const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } });
    const ok = (dist: unknown) => json({ statusCode: '200', statusMessage: 'SUCCESSFULLY OPERATED', dist });

    if (url.includes('create-order')) return ok({ trackingNumber: `2472042100${++trackingCount}` });
    const track = url.match(/track-order\/([^/?]+)/);
    if (track) {
      const p = parcels[decodeURIComponent(track[1]!)];
      if (!p) return json({ statusCode: '404', statusMessage: 'ORDER NOT FOUND' }, 404);
      return ok({
        transactionStatus: p.status,
        transactionFee: p.fee ?? 0,
        transactionTax: p.tax ?? 0,
        reversalFee: p.reversalFee ?? 0,
        reversalTax: p.reversalTax ?? 0,
        transactionStatusHistory: [{ transactionStatusMessage: p.status, transactionStatusMessageCode: '0005' }],
      });
    }
    const pay = url.match(/payment-?status\/([^/?]+)/);
    if (pay) {
      const tn = decodeURIComponent(pay[1]!);
      const p = paid[tn];
      if (p === 'error') return new Response('Service Unavailable', { status: 503 });
      if (!p) return json({ statusCode: '404', statusMessage: 'ORDER NOT FOUND' }, 404);
      return ok({ trackingNumber: tn, settle: p.settle, settlementDate: p.settlementDate ?? null, cprNumber_1: p.cpr1 ?? null, cprNumber_2: p.cpr2 ?? null });
    }
    return json({ statusCode: '404', statusMessage: 'NOT FOUND' }, 404);
  });
});

afterEach(() => vi.unstubAllGlobals());

let shop: { cityId: string; size: Awaited<ReturnType<typeof fx.createVariant>> } | undefined;
beforeEach(() => {
  shop = undefined;
});

// A PostEx parcel, booked and taken through tracking to the given status
async function postexOrder(status: string, charges: Omit<Parcel, 'status'> = {}) {
  if (!shop) {
    await Admin.create({ name: 'Test Admin (FICTIONAL)', email: 'postex.payments@example.com', passwordHash: await bcrypt.hash('test-password-123', 4) });
    const store = await fx.createStore();
    await City.updateOne({ _id: store.city._id }, { $set: { postex: { name: 'LAHORE', delivers: true, manual: false, checkedAt: new Date() } } });
    await Setting.updateOne({ _id: SETTINGS_ID }, { $set: { 'postex.pickupAddressCode': '050' } });
    const size = await fx.createVariant(store.product._id, { price: 1000, weightGrams: 300 });
    await fx.receive(size, 'TEST-PAY-1', 20, 300);
    shop = { cityId: store.cityId, size };
  }
  const { orderNumber } = await fx.order([{ variant: shop.size, qty: 1 }], shop.cityId, fx.nextPhone());
  await logCall(orderNumber, { outcome: 'confirmed' }, fx.actor);
  await packOrder(orderNumber, {}, fx.actor);
  const { booking } = await bookParcel(orderNumber, fx.actor);
  const trackingNumber = (booking as { trackingNumber: string }).trackingNumber;
  parcels[trackingNumber] = { status, ...charges };
  await tracking.trackOne(orderNumber, fx.actor);
  return { orderNumber, trackingNumber };
}

describe("PostEx's fees go on the order", () => {
  it('fee + tax replace the typed courier fee; COD charge becomes 0; the profit report uses them', async () => {
    const { orderNumber } = await postexOrder('Delivered', { fee: 180.5, tax: 29.25 });
    const order = await fx.findOrder(orderNumber);
    expect(order!.status).toBe('delivered');
    expect(order!.fulfillment).toMatchObject({ courierFee: 210, codCharge: 0 });
    expect(order!.fulfillment.courierCharges).toMatchObject({ fee: 180.5, tax: 29.25, reversalFee: 0, reversalTax: 0 });

    const { summary, missingCosts } = await profitReport({ format: 'json' });
    expect(summary).toMatchObject({ deliveredOrders: 1, courierFees: 210, codCharges: 0 });
    expect(missingCosts.ordersWithoutCourierFee).toEqual([]);
  });

  it('nothing charged yet: a fee typed by hand is kept', async () => {
    const { orderNumber } = await postexOrder('Picked By PostEx');
    await Order.updateOne({ orderNumber }, { $set: { 'fulfillment.courierFee': 250 } });
    await tracking.trackOne(orderNumber, fx.actor);
    const order = await fx.findOrder(orderNumber);
    expect(order!.fulfillment.courierFee).toBe(250);
    expect(order!.fulfillment.courierCharges).toBeUndefined();
  });

  it('a returned parcel includes the return fee and tax', async () => {
    const { orderNumber } = await postexOrder('Returned', { fee: 180, tax: 30, reversalFee: 90, reversalTax: 15 });
    const order = await fx.findOrder(orderNumber);
    expect(order!.status).toBe('delivery_failed');
    expect(order!.fulfillment.courierFee).toBe(315);
  });
});

describe('COD payments from PostEx', () => {
  it('not paid yet: still waiting; paid: marked as paid by the courier, with the date and receipt', async () => {
    const { orderNumber, trackingNumber } = await postexOrder('Delivered', { fee: 200 });

    paid[trackingNumber] = { settle: false };
    expect(await payments.syncAllPayments()).toMatchObject({ checked: 1, settled: 0 });
    let order = await fx.findOrder(orderNumber);
    expect(order!.payment.remittanceStatus).toBe('pending');
    expect(order!.fulfillment.courierSettlement).toMatchObject({ settled: false });

    paid[trackingNumber] = { settle: true, settlementDate: '2026-11-27T01:28:21.000+0500', cpr1: 'CPR-TEST-1', cpr2: 'CPR-TEST-2' };
    expect(await payments.syncAllPayments()).toMatchObject({ checked: 1, settled: 1 });
    order = await fx.findOrder(orderNumber);
    expect(order!.payment).toMatchObject({ remittanceStatus: 'remitted', remittanceRef: 'PostEx CPR-TEST-2' });
    expect(order!.payment.remittedAt!.toISOString()).toBe('2026-11-26T20:28:21.000Z');
    expect(order!.fulfillment.courierSettlement).toMatchObject({ settled: true, receipts: ['CPR-TEST-1', 'CPR-TEST-2'] });
    expect(await AuditLog.countDocuments({ action: 'order.remit', 'after.source': 'PostEx payment status' })).toBe(1);

    // Paid orders are not checked again
    expect((await payments.syncAllPayments()).checked).toBe(0);
    // UAT spelling of the address, as in the PostEx guide
    expect(calls.some((c) => c.url.includes('/order/v1/paymentstatus/'))).toBe(true);
  });

  it('only delivered PostEx parcels are checked; a failed check is an alert; late payment is an alert', async () => {
    const a = await postexOrder('Delivered', { fee: 200 });
    const b = await postexOrder('Delivered', { fee: 200 });
    await postexOrder('Out For Delivery'); // not delivered: not checked

    paid[a.trackingNumber] = { settle: false };
    paid[b.trackingNumber] = 'error';
    expect(await payments.syncAllPayments()).toMatchObject({ checked: 2, failed: 1 });

    let reasons = (await tracking.attentionList()).items.map((i) => `${i.orderNumber}:${i.reason}`);
    expect(reasons).toContain(`${b.orderNumber}:payment_error`);
    expect(reasons).not.toContain(`${a.orderNumber}:payment_overdue`);

    await Order.updateOne({ orderNumber: a.orderNumber }, { $set: { 'fulfillment.deliveredAt': new Date(Date.now() - 15 * 86_400_000) } });
    reasons = (await tracking.attentionList()).items.map((i) => `${i.orderNumber}:${i.reason}`);
    expect(reasons).toContain(`${a.orderNumber}:payment_overdue`);

    paid[a.trackingNumber] = { settle: true, cpr1: 'CPR-TEST-9' };
    await payments.syncAllPayments();
    reasons = (await tracking.attentionList()).items.map((i) => `${i.orderNumber}:${i.reason}`);
    expect(reasons).not.toContain(`${a.orderNumber}:payment_overdue`);
  });

  it('reads PostEx dates with or without a colon in the time zone', () => {
    expect(payments.postexDate('2026-11-27T01:28:21.000+0500')!.toISOString()).toBe('2026-11-26T20:28:21.000Z');
    expect(payments.postexDate('2026-11-27T01:28:21+05:00')!.toISOString()).toBe('2026-11-26T20:28:21.000Z');
    expect(payments.postexDate('')).toBeUndefined();
    expect(payments.postexDate('not a date')).toBeUndefined();
  });
});

describe('Admin API', () => {
  it('check one order, sync all; admin only; only delivered orders', async () => {
    const delivered = await postexOrder('Delivered', { fee: 200 });
    const onTheWay = await postexOrder('Out For Delivery');
    await request(app).post('/api/admin/integrations/postex/sync-payments').expect(401);

    const agent = request.agent(app);
    await agent.post('/api/admin/auth/login').send({ email: 'postex.payments@example.com', password: 'test-password-123' }).expect(200);

    paid[delivered.trackingNumber] = { settle: true, cpr1: 'CPR-TEST-5' };
    const one = await agent.post(`/api/admin/integrations/postex/orders/${delivered.orderNumber}/payment-status`).expect(200);
    expect(one.body).toMatchObject({ settled: true, remitted: true, payment: { remittanceStatus: 'remitted', remittanceRef: 'PostEx CPR-TEST-5' } });

    await agent.post(`/api/admin/integrations/postex/orders/${onTheWay.orderNumber}/payment-status`).expect(409);
    const sync = await agent.post('/api/admin/integrations/postex/sync-payments').expect(200);
    expect(sync.body.summary).toMatchObject({ checked: 0 });
  });
});
