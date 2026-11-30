import bcrypt from 'bcryptjs';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

// B3: COD collected by couriers and not yet paid to the store; marking many paid at once.
// All data below is FICTIONAL.
const { default: app } = await import('../src/app.js');
const { default: Admin } = await import('../src/models/Admin.js');
const { default: AuditLog } = await import('../src/models/AuditLog.js');
const { default: Order } = await import('../src/models/Order.js');
const fx = await import('./helpers/fixtures.js');
const { logCall } = await import('../src/modules/orders/order.service.js');
const { packOrder } = await import('../src/modules/orders/packing.service.js');
const { shipOrder, deliverOrder } = await import('../src/modules/orders/fulfillment.service.js');

let trackingCount = 0;

// A COD order delivered by the given courier
async function delivered(shop: { size: Awaited<ReturnType<typeof fx.createVariant>>; cityId: string }, courier: 'tcs' | 'leopards' | 'postex') {
  const { orderNumber } = await fx.order([{ variant: shop.size, qty: 1 }], shop.cityId, fx.nextPhone());
  await logCall(orderNumber, { outcome: 'confirmed' }, fx.actor);
  await packOrder(orderNumber, {}, fx.actor);
  await shipOrder(orderNumber, { courier, trackingNumber: `${courier.toUpperCase()}TEST${++trackingCount}` }, fx.actor);
  await deliverOrder(orderNumber, {}, fx.actor);
  return (await fx.findOrder(orderNumber))!;
}

async function setup() {
  const store = await fx.createStore();
  const size = await fx.createVariant(store.product._id, { price: 1000 });
  await fx.receive(size, 'TEST-COD-1', 50, 300);
  await Admin.create({ name: 'Test Admin (FICTIONAL)', email: 'cod.admin@example.com', passwordHash: await bcrypt.hash('test-password-123', 4) });
  const agent = request.agent(app);
  await agent.post('/api/admin/auth/login').send({ email: 'cod.admin@example.com', password: 'test-password-123' }).expect(200);
  return { agent, shop: { size, cityId: store.cityId } };
}

describe('COD not yet paid by the courier', () => {
  it('lists delivered COD orders still with the courier, oldest first, with totals per courier', async () => {
    const { agent, shop } = await setup();
    const t1 = await delivered(shop, 'tcs');
    const t2 = await delivered(shop, 'tcs');
    const l1 = await delivered(shop, 'leopards');
    await Order.updateOne({ _id: t2._id }, { $set: { 'fulfillment.deliveredAt': new Date(Date.now() - 10 * 86_400_000) } });

    await request(app).get('/api/admin/orders/cod-pending').expect(401);
    const res = await agent.get('/api/admin/orders/cod-pending').expect(200);
    expect(res.body.total).toEqual({ orders: 3, amount: t1.payment.amountCollected! * 3 });
    expect(res.body.items[0]).toMatchObject({ orderNumber: t2.orderNumber, courierName: 'TCS', daysWaiting: 10 }); // oldest first
    expect(res.body.byCourier).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ courier: 'tcs', courierName: 'TCS', orders: 2 }),
        expect.objectContaining({ courier: 'leopards', courierName: 'Leopards', orders: 1 }),
      ])
    );

    const tcs = await agent.get('/api/admin/orders/cod-pending?courier=tcs').expect(200);
    expect(tcs.body.items.map((i: { orderNumber: string }) => i.orderNumber).sort()).toEqual([t1.orderNumber, t2.orderNumber].sort());
    const old = await agent.get('/api/admin/orders/cod-pending?olderThanDays=7').expect(200);
    expect(old.body.items.map((i: { orderNumber: string }) => i.orderNumber)).toEqual([t2.orderNumber]);
    const byTracking = await agent.get(`/api/admin/orders/cod-pending?search=${l1.fulfillment.trackingNumber!.toLowerCase()}`).expect(200);
    expect(byTracking.body.items.map((i: { orderNumber: string }) => i.orderNumber)).toEqual([l1.orderNumber]);
    await agent.get('/api/admin/orders/cod-pending?courier=dhl').expect(400);
  });

  it('marks many orders paid at once, with the courier check and the amount actually received', async () => {
    const { agent, shop } = await setup();
    const a = await delivered(shop, 'tcs');
    const b = await delivered(shop, 'tcs');
    const l = await delivered(shop, 'leopards');
    const collected = a.payment.amountCollected! + b.payment.amountCollected!;

    // A Leopards order on a TCS payment sheet is refused, and nothing is marked
    const wrong = await agent.post('/api/admin/orders/remit').send({ orders: [a.orderNumber, l.orderNumber], reference: 'TEST-TCS-PAY-1', courier: 'tcs' }).expect(409);
    expect(wrong.body.message).toContain(`${l.orderNumber} was not sent with TCS`);
    expect((await fx.findOrder(a.orderNumber))!.payment.remittanceStatus).toBe('pending');

    const paid = await agent
      .post('/api/admin/orders/remit')
      .send({ orders: [a.orderNumber, b.orderNumber], reference: 'TEST-TCS-PAY-1', courier: 'tcs', amountReceived: collected - 300 })
      .expect(200);
    expect(paid.body).toMatchObject({ count: 2, total: collected, amountReceived: collected - 300, difference: 300 });

    const left = await agent.get('/api/admin/orders/cod-pending').expect(200);
    expect(left.body.items.map((i: { orderNumber: string }) => i.orderNumber)).toEqual([l.orderNumber]);
    const audit = await AuditLog.findOne({ action: 'order.remit' }).lean();
    expect(audit!.after).toMatchObject({ reference: 'TEST-TCS-PAY-1', courier: 'tcs', total: collected, amountReceived: collected - 300 });
  });

  it('CSV download', async () => {
    const { agent, shop } = await setup();
    const a = await delivered(shop, 'leopards');
    const csv = await agent.get('/api/admin/orders/cod-pending?format=csv').expect(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.headers['content-disposition']).toContain('cod-not-paid-');
    expect(csv.text).toContain(a.orderNumber);
    expect(csv.text).toContain('Leopards');
  });
});
