import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Phase 21: certificates. Cloudinary is replaced by a fake: no real upload happens.
// All certificates below are FICTIONAL.
const uploaded: string[] = [];
const deleted: string[] = [];
const fetched: { publicId: string; watermark: string }[] = [];
let counter = 0;
vi.mock('../src/providers/storage/cloudinary.js', async (importOriginal) => {
  const real = await importOriginal<typeof import('../src/providers/storage/cloudinary.js')>();
  return {
    ...real,
    uploadPrivateImage: async (_file: Buffer, options: { folder: string }) => {
      counter += 1;
      const publicId = `test/${options.folder}/cert${counter}`;
      uploaded.push(publicId);
      return { publicId, width: 2000, height: 2800, bytes: 4000, format: 'jpg' };
    },
    deletePrivateImage: async (publicId: string) => {
      deleted.push(publicId);
      return true;
    },
    fetchWatermarkedImage: async (publicId: string, options: { watermark: string }) => {
      fetched.push({ publicId, watermark: options.watermark });
      return { data: Buffer.from(`WATERMARKED ${publicId}`), contentType: 'image/jpeg' };
    },
  };
});

const { default: app } = await import('../src/app.js');
const { default: Admin } = await import('../src/models/Admin.js');
const { default: AuditLog } = await import('../src/models/AuditLog.js');
const { default: Batch } = await import('../src/models/Batch.js');
const { default: Certificate } = await import('../src/models/Certificate.js');
const { default: Product } = await import('../src/models/Product.js');
const fx = await import('./helpers/fixtures.js');
const { CERTIFICATE_WATERMARK, CERTIFICATE_VIEW_MINUTES } = await import('../src/constants/certificates.js');
const { certificateViewLink, isValidViewLink } = await import('../src/modules/certificates/certificateLink.js');
const { addDays, formatPktDate, startOfTodayPkt } = await import('../src/utils/dates.js');

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(100)]);
const SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"><script>alert(1)</script></svg>');
const dayFromToday = (days: number) => formatPktDate(addDays(startOfTodayPkt(), days));

beforeEach(() => {
  counter = 0;
  uploaded.length = 0;
  deleted.length = 0;
  fetched.length = 0;
});

async function loggedIn() {
  await Admin.create({ name: 'Test Admin (FICTIONAL)', email: 'certs.admin@example.com', passwordHash: await bcrypt.hash('test-password-123', 4) });
  const agent = request.agent(app);
  await agent.post('/api/admin/auth/login').send({ email: 'certs.admin@example.com', password: 'test-password-123' }).expect(200);
  return agent;
}

type Agent = ReturnType<typeof request.agent>;

// A certificate with an image, linked to the product
async function shownCertificate(agent: Agent, productId: string, fields: Record<string, unknown> = {}) {
  const created = await agent
    .post('/api/admin/certificates')
    .send({ title: 'TEST Lab report (FICTIONAL)', issuer: 'TEST Lab', certificateNumber: 'TEST-001', expiryDate: dayFromToday(365), ...fields })
    .expect(201);
  const id = created.body.certificate.id as string;
  await agent.post(`/api/admin/certificates/${id}/image`).attach('image', JPEG, 'cert.jpg').expect(200);
  await agent.put(`/api/admin/certificates/${id}/links`).send({ productIds: [productId] }).expect(200);
  return id;
}

describe('Admin: certificates', () => {
  it('create, upload the image privately, link to a product, edit; every change audited', async () => {
    const { product } = await fx.createStore();
    const agent = await loggedIn();

    const created = await agent.post('/api/admin/certificates').send({ title: 'TEST Halal certificate (FICTIONAL)', expiryDate: dayFromToday(200) }).expect(201);
    const id = created.body.certificate.id as string;
    expect(created.body.certificate).toMatchObject({ state: 'no_image', hasImage: false, products: [] });

    await agent.post(`/api/admin/certificates/${id}/image`).attach('image', SVG, 'cert.svg').expect(400);
    const withImage = await agent.post(`/api/admin/certificates/${id}/image`).attach('image', JPEG, 'cert.jpg').expect(200);
    expect(withImage.body.certificate).toMatchObject({ state: 'shown', hasImage: true });
    expect(uploaded).toEqual(['test/certificates/cert1']);

    // A new image replaces the old one, which is deleted
    await agent.post(`/api/admin/certificates/${id}/image`).attach('image', JPEG, 'cert2.jpg').expect(200);
    expect(deleted).toEqual(['test/certificates/cert1']);

    const linked = await agent.put(`/api/admin/certificates/${id}/links`).send({ productIds: [String(product._id)] }).expect(200);
    expect(linked.body.certificate.products).toEqual([expect.objectContaining({ id: String(product._id) })]);
    expect((await Product.findById(product._id))!.certificates.map(String)).toEqual([id]);

    await agent.patch(`/api/admin/certificates/${id}`).send({ issuer: 'TEST Halal Board', issueDate: dayFromToday(300) }).expect(400); // issued after expiry
    const edited = await agent.patch(`/api/admin/certificates/${id}`).send({ issuer: 'TEST Halal Board' }).expect(200);
    expect(edited.body.certificate.issuer).toBe('TEST Halal Board');

    const actions = (await AuditLog.find({ entityType: 'Certificate' }).lean()).map((a) => a.action);
    expect(actions).toEqual(expect.arrayContaining(['certificate.create', 'certificate.image_set', 'certificate.image_replace', 'certificate.links', 'certificate.update']));

    // Unlinking: an empty list removes it from the product
    await agent.put(`/api/admin/certificates/${id}/links`).send({ productIds: [] }).expect(200);
    expect((await Product.findById(product._id))!.certificates).toEqual([]);
  });

  it('a batch has one certificate; linking another replaces it', async () => {
    const { product } = await fx.createStore();
    const size = await fx.createVariant(product._id);
    const batch = await fx.receive(size, 'TEST-CERT-1', 10, 300);
    const agent = await loggedIn();
    const a = (await agent.post('/api/admin/certificates').send({ title: 'TEST Report A' }).expect(201)).body.certificate.id;
    const b = (await agent.post('/api/admin/certificates').send({ title: 'TEST Report B' }).expect(201)).body.certificate.id;

    await agent.put(`/api/admin/certificates/${a}/links`).send({ batchIds: [batch.id] }).expect(200);
    await agent.put(`/api/admin/certificates/${b}/links`).send({ batchIds: [batch.id] }).expect(200);
    expect(String((await Batch.findById(batch.id))!.certificate)).toBe(b);
    await agent.put(`/api/admin/certificates/${a}/links`).send({ batchIds: ['0123456789abcdef01234567'] }).expect(404);
  });

  it('list by state and alerts: expiring soon, expired but still linked, linked without an image', async () => {
    const { product } = await fx.createStore();
    const agent = await loggedIn();
    const pid = String(product._id);
    await shownCertificate(agent, pid, { title: 'TEST Fine' });
    await shownCertificate(agent, pid, { title: 'TEST Expiring', expiryDate: dayFromToday(10) });
    const expired = await shownCertificate(agent, pid, { title: 'TEST Expired' });
    await Certificate.updateOne({ _id: expired }, { $set: { expiryDate: addDays(startOfTodayPkt(), -1) } });
    const noImage = (await agent.post('/api/admin/certificates').send({ title: 'TEST No image' }).expect(201)).body.certificate.id;
    await agent.put(`/api/admin/certificates/${noImage}/links`).send({ productIds: [pid] }).expect(200);

    const list = await agent.get('/api/admin/certificates').expect(200);
    expect(list.body.counts).toMatchObject({ all: 4, shown: 2, expiring: 1, expired: 1, no_image: 1, archived: 0 });
    const expiring = await agent.get('/api/admin/certificates?state=expiring').expect(200);
    expect(expiring.body.items.map((c: { title: string }) => c.title)).toEqual(['TEST Expiring']);

    const alerts = await agent.get('/api/admin/certificates/alerts').expect(200);
    expect(alerts.body).toMatchObject({
      alertDays: 30,
      count: 3,
      expiringSoon: [expect.objectContaining({ title: 'TEST Expiring' })],
      expiredButLinked: [expect.objectContaining({ title: 'TEST Expired' })],
      linkedWithoutImage: [expect.objectContaining({ title: 'TEST No image' })],
    });
  });

  it('admin preview shows the watermarked copy; admin routes need login', async () => {
    const { product } = await fx.createStore();
    await request(app).get('/api/admin/certificates').expect(401);
    const agent = await loggedIn();
    const id = await shownCertificate(agent, String(product._id));
    const preview = await agent.get(`/api/admin/certificates/${id}/preview`).expect(200);
    expect(preview.headers['content-disposition']).toBe('inline');
    expect(fetched.at(-1)).toMatchObject({ publicId: expect.stringMatching(/^test\/certificates\/cert\d+$/), watermark: CERTIFICATE_WATERMARK });
  });
});

describe('Customers: view only', () => {
  it('the product page lists shown certificates with a short-lived view link; the picture is watermarked and never cached', async () => {
    const { product } = await fx.createStore();
    const agent = await loggedIn();
    const id = await shownCertificate(agent, String(product._id));

    const page = await request(app).get('/api/products/test-almonds').expect(200);
    const cert = page.body.product?.certificates?.[0] ?? page.body.certificates?.[0];
    expect(cert).toMatchObject({ id, title: 'TEST Lab report (FICTIONAL)', issuer: 'TEST Lab', certificateNumber: 'TEST-001' });
    expect(cert).not.toHaveProperty('notes');
    expect(JSON.stringify(page.body)).not.toContain('test/certificates'); // the stored file's name never reaches customers

    const image = await request(app).get(cert.viewUrl).expect(200);
    expect(image.headers['content-type']).toContain('image/jpeg');
    expect(image.headers['content-disposition']).toBe('inline');
    expect(image.headers['cache-control']).toContain('no-store');
    expect(fetched.at(-1)!.watermark).toBe(CERTIFICATE_WATERMARK);

    // A changed or missing code does not work
    await request(app).get(cert.viewUrl.replace(/sig=[^&]+/, 'sig=forged')).expect(403);
    await request(app).get(`/api/certificates/${id}/view`).expect(403);
    // A fresh link can be asked for (the page's link stops working after a few minutes)
    const fresh = await request(app).get(`/api/certificates/${id}/link`).expect(200);
    expect(fresh.body.viewUrl).toContain(`/api/certificates/${id}/view?exp=`);
  });

  it('view links stop working after the set minutes', () => {
    const now = Date.now();
    const { viewUrl } = certificateViewLink('0123456789abcdef01234567', now);
    const params = new URL(viewUrl, 'http://x').searchParams;
    expect(isValidViewLink('0123456789abcdef01234567', params.get('exp'), params.get('sig'), now + 60_000)).toBe(true);
    expect(isValidViewLink('0123456789abcdef01234567', params.get('exp'), params.get('sig'), now + (CERTIFICATE_VIEW_MINUTES + 1) * 60_000)).toBe(false);
    expect(isValidViewLink('fedcba9876543210fedcba98', params.get('exp'), params.get('sig'), now)).toBe(false); // another certificate
  });

  it('expired, archived, or on an unpublished product: not shown and cannot be viewed', async () => {
    const { product } = await fx.createStore();
    const agent = await loggedIn();
    const id = await shownCertificate(agent, String(product._id));
    const { viewUrl } = certificateViewLink(id);

    await agent.patch(`/api/admin/certificates/${id}/status`).send({ status: 'archived' }).expect(200);
    expect((await request(app).get('/api/products/test-almonds').expect(200)).body.product?.certificates ?? []).toEqual([]);
    await request(app).get(viewUrl).expect(404);
    await agent.patch(`/api/admin/certificates/${id}/status`).send({ status: 'active' }).expect(200);
    await request(app).get(viewUrl).expect(200);

    await Certificate.updateOne({ _id: id }, { $set: { expiryDate: addDays(startOfTodayPkt(), -1) } });
    await request(app).get(viewUrl).expect(404);
    await Certificate.updateOne({ _id: id }, { $set: { expiryDate: addDays(startOfTodayPkt(), 100) } });

    await Product.updateOne({ _id: product._id }, { $set: { status: 'unpublished' } });
    await request(app).get(`/api/certificates/${id}/link`).expect(404);
  });

  it("a batch's certificate shows while that batch has stock", async () => {
    const { product } = await fx.createStore();
    const size = await fx.createVariant(product._id);
    const batch = await fx.receive(size, 'TEST-CERT-2', 10, 300);
    const agent = await loggedIn();
    const created = await agent.post('/api/admin/certificates').send({ title: 'TEST Batch report' }).expect(201);
    const id = created.body.certificate.id as string;
    await agent.post(`/api/admin/certificates/${id}/image`).attach('image', JPEG, 'cert.jpg').expect(200);
    await agent.put(`/api/admin/certificates/${id}/links`).send({ batchIds: [batch.id] }).expect(200);

    const titles = async () => {
      const body = (await request(app).get('/api/products/test-almonds').expect(200)).body;
      return ((body.product ?? body).certificates as { title: string }[]).map((c) => c.title);
    };
    expect(await titles()).toEqual(['TEST Batch report']);
    await Batch.updateOne({ _id: batch.id }, { $set: { quantityRemaining: 0 } });
    expect(await titles()).toEqual([]);
  });
});
