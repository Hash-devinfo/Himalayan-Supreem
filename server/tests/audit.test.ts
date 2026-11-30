import bcrypt from 'bcryptjs';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

// B2: reading the audit log. All data below is FICTIONAL.
const { default: app } = await import('../src/app.js');
const { default: Admin } = await import('../src/models/Admin.js');
const { default: AuditLog } = await import('../src/models/AuditLog.js');
const fx = await import('./helpers/fixtures.js');
const { logCall } = await import('../src/modules/orders/order.service.js');
const { addDays } = await import('../src/utils/dates.js');

async function loggedIn() {
  const admin = await Admin.create({ name: 'Test Admin (FICTIONAL)', email: 'audit.admin@example.com', passwordHash: await bcrypt.hash('test-password-123', 4) });
  const agent = request.agent(app);
  await agent.post('/api/admin/auth/login').send({ email: 'audit.admin@example.com', password: 'test-password-123' }).expect(200);
  return { agent, admin };
}

describe('Audit log viewer', () => {
  it('admin only; newest first, with readable names for the admin and the item', async () => {
    await request(app).get('/api/admin/audit').expect(401);
    const { agent, admin } = await loggedIn();
    const store = await fx.createStore();
    const size = await fx.createVariant(store.product._id);
    await fx.receive(size, 'TEST-AUD-1', 10, 300);
    const { orderNumber } = await fx.order([{ variant: size, qty: 1 }], store.cityId, fx.nextPhone());
    await logCall(orderNumber, { outcome: 'confirmed' }, { adminId: String(admin._id), ip: '127.0.0.1' });

    const res = await agent.get('/api/admin/audit').expect(200);
    expect(res.body.total).toBeGreaterThan(0);
    const times = res.body.items.map((i: { at: string }) => new Date(i.at).getTime());
    expect([...times].sort((a, b) => b - a)).toEqual(times);

    const call = res.body.items.find((i: { entityType: string; entityLabel: string }) => i.entityType === 'Order' && i.entityLabel === orderNumber);
    expect(call).toMatchObject({ entityLabel: orderNumber, admin: { name: 'Test Admin (FICTIONAL)' }, automatic: false });
  });

  it('filters: one action, an area ("order."), an order number, an admin, dates; pages', async () => {
    const { agent, admin } = await loggedIn();
    const store = await fx.createStore();
    const size = await fx.createVariant(store.product._id);
    await fx.receive(size, 'TEST-AUD-2', 10, 300);
    const a = await fx.order([{ variant: size, qty: 1 }], store.cityId, fx.nextPhone());
    const b = await fx.order([{ variant: size, qty: 1 }], store.cityId, fx.nextPhone());
    const actor = { adminId: String(admin._id) };
    await logCall(a.orderNumber, { outcome: 'confirmed' }, actor);
    await logCall(b.orderNumber, { outcome: 'confirmed' }, actor);

    const forA = await agent.get(`/api/admin/audit?order=${a.orderNumber.toLowerCase()}`).expect(200);
    expect(forA.body.items.length).toBeGreaterThan(0);
    expect(forA.body.items.every((i: { entityLabel: string }) => i.entityLabel === a.orderNumber)).toBe(true);
    await agent.get('/api/admin/audit?order=ORD-NOPE').expect(404);

    const action = forA.body.items[0].action as string;
    const exact = await agent.get(`/api/admin/audit?action=${action}`).expect(200);
    expect(exact.body.items.every((i: { action: string }) => i.action === action)).toBe(true);
    const area = await agent.get(`/api/admin/audit?action=${action.split('.')[0]}.`).expect(200);
    expect(area.body.total).toBeGreaterThanOrEqual(exact.body.total);
    await agent.get('/api/admin/audit?action=$where').expect(400); // only plain action names

    const byAdmin = await agent.get(`/api/admin/audit?adminId=${String(admin._id)}`).expect(200);
    expect(byAdmin.body.items.every((i: { admin: { id: string } }) => i.admin.id === String(admin._id))).toBe(true);

    const paged = await agent.get('/api/admin/audit?limit=1&page=2').expect(200);
    expect(paged.body).toMatchObject({ page: 2, limit: 1 });
    expect(paged.body.items).toHaveLength(1);

    // An old record is outside the default 30 days, inside a chosen range
    await AuditLog.collection.insertOne({ action: 'test.old', entityType: 'Job', createdAt: addDays(new Date(), -60) });
    expect((await agent.get('/api/admin/audit?action=test.old').expect(200)).body.total).toBe(0);
    const from = addDays(new Date(), -70).toISOString().slice(0, 10);
    expect((await agent.get(`/api/admin/audit?action=test.old&from=${from}`).expect(200)).body.total).toBe(1);
    await agent.get('/api/admin/audit?from=2026-12-31&to=2026-01-01').expect(400);
  });

  it('one record, filter lists, and CSV export', async () => {
    const { agent } = await loggedIn();
    await AuditLog.create({ action: 'test.export', entityType: 'Job', after: { note: '=HYPERLINK("x")' }, ip: 'automatic: PostEx tracking' });

    const list = await agent.get('/api/admin/audit?action=test.export').expect(200);
    const one = await agent.get(`/api/admin/audit/${list.body.items[0].id}`).expect(200);
    expect(one.body.entry).toMatchObject({ action: 'test.export', automatic: true, after: { note: '=HYPERLINK("x")' } });
    await agent.get('/api/admin/audit/0123456789abcdef01234567').expect(404);

    const options = await agent.get('/api/admin/audit/filters').expect(200);
    expect(options.body.actions).toEqual(expect.arrayContaining([{ action: 'test.export', count: 1 }]));
    expect(options.body.admins[0]).toMatchObject({ name: 'Test Admin (FICTIONAL)' });

    const csv = await agent.get('/api/admin/audit?action=test.export&format=csv').expect(200);
    expect(csv.headers['content-type']).toContain('text/csv');
    expect(csv.headers['content-disposition']).toContain('audit-log-');
    expect(csv.text).toContain('test.export');
    expect(csv.text).not.toContain(',=HYPERLINK'); // no spreadsheet formulas
  });

  it('there is no way to change or delete records', async () => {
    const { agent } = await loggedIn();
    const entry = await AuditLog.create({ action: 'test.keep', entityType: 'Job' });
    await agent.delete(`/api/admin/audit/${entry.id}`).expect(404);
    await agent.patch(`/api/admin/audit/${entry.id}`).send({ action: 'x' }).expect(404);
    await expect(AuditLog.deleteOne({ _id: entry._id })).rejects.toThrow(/cannot be changed or deleted/);
  });
});
