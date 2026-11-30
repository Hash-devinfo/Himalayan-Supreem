import bcrypt from 'bcryptjs';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

// B5: the store email, WhatsApp number and support hours can be removed again. All data below is FICTIONAL.
const { default: app } = await import('../src/app.js');
const { default: Admin } = await import('../src/models/Admin.js');
const { default: AuditLog } = await import('../src/models/AuditLog.js');

async function loggedIn() {
  await Admin.create({ name: 'Test Admin (FICTIONAL)', email: 'store.admin@example.com', passwordHash: await bcrypt.hash('test-password-123', 4) });
  const agent = request.agent(app);
  await agent.post('/api/admin/auth/login').send({ email: 'store.admin@example.com', password: 'test-password-123' }).expect(200);
  return agent;
}

const details = { email: 'test.store@example.com', whatsappNumber: '0300 1234567', supportHours: 'TEST hours (FICTIONAL)' };

describe('Store contact details', () => {
  it('set, then clear with null: gone from the website and recorded in the audit log', async () => {
    const agent = await loggedIn();
    await agent.patch('/api/admin/settings').send({ store: details }).expect(200);
    const shown = await request(app).get('/api/store').expect(200);
    expect(shown.body.store).toMatchObject({ email: 'test.store@example.com', supportHours: 'TEST hours (FICTIONAL)' });
    expect(shown.body.store.whatsappNumber).not.toBeNull();

    await agent.patch('/api/admin/settings').send({ store: { email: null, whatsappNumber: null, supportHours: null } }).expect(200);
    const cleared = await request(app).get('/api/store').expect(200);
    expect(cleared.body.store).toMatchObject({ email: null, whatsappNumber: null, whatsappLink: null, supportHours: null });

    const entry = await AuditLog.findOne({ action: 'settings.update', 'after.store.email': null }).sort({ _id: -1 }).lean();
    expect(entry?.before).toMatchObject({ 'store.email': 'test.store@example.com', 'store.supportHours': 'TEST hours (FICTIONAL)' });
    expect(entry?.after).toMatchObject({ 'store.email': null, 'store.whatsappNumber': null, 'store.supportHours': null });
  });

  it('an empty box also clears; clearing what is already empty changes nothing', async () => {
    const agent = await loggedIn();
    await agent.patch('/api/admin/settings').send({ store: details }).expect(200);
    await agent.patch('/api/admin/settings').send({ store: { email: '', whatsappNumber: '   ' } }).expect(200);
    const cleared = await request(app).get('/api/store').expect(200);
    expect(cleared.body.store).toMatchObject({ email: null, whatsappNumber: null, supportHours: 'TEST hours (FICTIONAL)' });

    const before = await AuditLog.countDocuments({ action: 'settings.update' });
    await agent.patch('/api/admin/settings').send({ store: { email: null, whatsappNumber: '' } }).expect(200);
    expect(await AuditLog.countDocuments({ action: 'settings.update' })).toBe(before);
  });

  it('wrong values are still refused; the store name cannot be cleared', async () => {
    const agent = await loggedIn();
    const badEmail = await agent.patch('/api/admin/settings').send({ store: { email: 'not-an-email' } }).expect(400);
    expect(JSON.stringify(badEmail.body)).toContain('valid email');
    const badPhone = await agent.patch('/api/admin/settings').send({ store: { whatsappNumber: '12345' } }).expect(400);
    expect(JSON.stringify(badPhone.body)).toContain('Pakistani mobile');
    await agent.patch('/api/admin/settings').send({ store: { name: null } }).expect(400);
    await request(app).patch('/api/admin/settings').send({ store: { email: null } }).expect(401);
  });
});
