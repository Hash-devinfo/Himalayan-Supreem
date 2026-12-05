import bcrypt from 'bcryptjs';
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// Storefront server work: store info, home page content, banner and category photos.
// Cloudinary is replaced by a fake that remembers uploads and deletes. All data below is FICTIONAL.
const uploaded: string[] = [];
const deleted: string[] = [];
let counter = 0;
vi.mock('../src/providers/storage/cloudinary.js', async (importOriginal) => {
  const real = await importOriginal<typeof import('../src/providers/storage/cloudinary.js')>();
  return {
    ...real,
    isImageStorageConfigured: () => true,
    uploadImage: async (_file: Buffer, options: { folder: string }) => {
      counter += 1;
      const publicId = `test/${options.folder}/photo${counter}`;
      uploaded.push(publicId);
      return { publicId, url: `https://img.test/${publicId}-large`, thumbUrl: `https://img.test/${publicId}-small`, width: 1600, height: 900, bytes: 1000, format: 'jpg' };
    },
    deleteImage: async (publicId: string) => {
      deleted.push(publicId);
      return true;
    },
  };
});

const { default: app } = await import('../src/app.js');
const { default: Admin } = await import('../src/models/Admin.js');
const { default: AuditLog } = await import('../src/models/AuditLog.js');
const { default: Product } = await import('../src/models/Product.js');
const { default: Category } = await import('../src/models/Category.js');
const fx = await import('./helpers/fixtures.js');

const JPEG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(100)]);
const SVG = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"></svg>');

async function loggedIn() {
  await Admin.create({ name: 'Test Admin (FICTIONAL)', email: 'front.admin@example.com', passwordHash: await bcrypt.hash('test-password-123', 4) });
  const agent = request.agent(app);
  await agent.post('/api/admin/auth/login').send({ email: 'front.admin@example.com', password: 'test-password-123' }).expect(200);
  return agent;
}

beforeEach(() => {
  uploaded.length = 0;
  deleted.length = 0;
});

describe('GET /api/store', () => {
  it('only the public details: no risk rules, inventory rules, templates, costs or PostEx settings', async () => {
    const agent = await loggedIn();
    await agent
      .patch('/api/admin/settings')
      .send({
        store: { email: 'test.store@example.com', whatsappNumber: '0300 1234567', supportHours: 'TEST 9 to 5' },
        freeDeliveryThreshold: 5000,
        defaultPackagingCost: 40,
        inventory: { sellByCutoffDays: 7 },
        risk: { dailyOrderLimit: 3 },
      })
      .expect(200);
    await agent.patch('/api/admin/settings/storefront').send({ socialLinks: { instagram: 'https://www.instagram.com/test.store' } }).expect(200);

    const { body } = await request(app).get('/api/store').expect(200);
    expect(Object.keys(body.store).sort()).toEqual(
      ['email', 'freeDeliveryThreshold', 'logo', 'name', 'paymentMethods', 'socialLinks', 'supportHours', 'whatsappLink', 'whatsappNumber'].sort()
    );
    expect(body.store).toMatchObject({
      email: 'test.store@example.com',
      whatsappLink: 'https://wa.me/923001234567',
      freeDeliveryThreshold: 5000,
      paymentMethods: [{ method: 'cod', label: 'Cash on delivery' }],
      socialLinks: { facebook: null, instagram: 'https://www.instagram.com/test.store', tiktok: null, youtube: null },
    });
    const text = JSON.stringify(body);
    for (const secret of ['dailyOrderLimit', 'sellByCutoff', 'defaultPackagingCost', 'templates', 'orderPrefix', 'postex', 'publicId']) {
      expect(text).not.toContain(secret);
    }
  });

  it('no free delivery set: null', async () => {
    const { body } = await request(app).get('/api/store').expect(200);
    expect(body.store.freeDeliveryThreshold).toBeNull();
  });
});

describe('Home page content (storefront)', () => {
  it('nothing written yet: the public home is empty, the admin sees empty boxes', async () => {
    const agent = await loggedIn();
    const pub = await request(app).get('/api/store/home').expect(200);
    expect(pub.body.home).toEqual({});
    const admin = await agent.get('/api/admin/settings/storefront').expect(200);
    expect(admin.body.storefront).toMatchObject({ announcement: '', hero: { headline: '', image: null }, trustItems: [], faqs: [], socialLinks: { facebook: '' } });
    await request(app).get('/api/admin/settings/storefront').expect(401);
  });

  it('save, show only the filled-in parts, clear with an empty text; every change audited', async () => {
    const agent = await loggedIn();
    await agent
      .patch('/api/admin/settings/storefront')
      .send({
        announcement: 'TEST announcement',
        hero: { headline: 'TEST headline', primaryButtonText: 'TEST Shop', primaryButtonLink: '/products' },
        trustItems: [{ icon: 'cod', title: 'TEST COD', text: 'TEST pay at the door' }, { icon: 'delivery', title: 'TEST delivery' }],
        faqs: [{ question: 'TEST Q1?', answer: 'TEST A1' }, { question: 'TEST Q2?', answer: 'TEST A2' }],
        socialLinks: { facebook: 'https://facebook.com/test.store', youtube: 'https://youtu.be/test' },
      })
      .expect(200);

    const { body } = await request(app).get('/api/store/home').expect(200);
    expect(body.home).toEqual({
      announcement: 'TEST announcement',
      hero: { headline: 'TEST headline', primaryButtonText: 'TEST Shop', primaryButtonLink: '/products' },
      trustItems: [{ icon: 'cod', title: 'TEST COD', text: 'TEST pay at the door' }, { icon: 'delivery', title: 'TEST delivery' }],
      faqs: [{ question: 'TEST Q1?', answer: 'TEST A1' }, { question: 'TEST Q2?', answer: 'TEST A2' }],
      socialLinks: { facebook: 'https://facebook.com/test.store', youtube: 'https://youtu.be/test' },
    });

    // Only the hero headline changes; the other hero texts stay. The FAQ list is replaced in the new order.
    await agent
      .patch('/api/admin/settings/storefront')
      .send({ announcement: '', hero: { headline: 'TEST new headline' }, faqs: [{ question: 'TEST Q2?', answer: 'TEST A2' }], socialLinks: { facebook: '' } })
      .expect(200);
    const after = await request(app).get('/api/store/home').expect(200);
    expect(after.body.home.announcement).toBeUndefined();
    expect(after.body.home.hero).toEqual({ headline: 'TEST new headline', primaryButtonText: 'TEST Shop', primaryButtonLink: '/products' });
    expect(after.body.home.faqs).toEqual([{ question: 'TEST Q2?', answer: 'TEST A2' }]);
    expect(after.body.home.socialLinks).toEqual({ youtube: 'https://youtu.be/test' });

    const audits = await AuditLog.find({ action: 'settings.storefront_update' }).sort({ _id: 1 }).lean();
    expect(audits).toHaveLength(2);
    expect(audits[1]!.before).toMatchObject({ announcement: 'TEST announcement' });
    expect(audits[1]!.after).toMatchObject({ announcement: null });

    // Saving the same again changes nothing and adds no audit entry
    await agent.patch('/api/admin/settings/storefront').send({ hero: { headline: 'TEST new headline' } }).expect(200);
    expect(await AuditLog.countDocuments({ action: 'settings.storefront_update' })).toBe(2);
  });

  it('refuses bad content: social links, limits, icons, button links', async () => {
    const agent = await loggedIn();
    const bad = async (body: object, text: string) => {
      const res = await agent.patch('/api/admin/settings/storefront').send(body).expect(400);
      expect(JSON.stringify(res.body)).toContain(text);
    };
    await bad({ socialLinks: { instagram: 'http://instagram.com/test' } }, 'https://');
    await bad({ socialLinks: { facebook: 'https://evil.example.com/facebook.com' } }, 'facebook.com');
    await bad({ socialLinks: { tiktok: 'https://tiktok.com.evil.example/x' } }, 'tiktok.com');
    await bad({ socialLinks: { twitter: 'https://x.com/test' } }, 'twitter');
    await bad({ trustItems: Array.from({ length: 5 }, (_, i) => ({ icon: 'quality', title: `TEST ${i}` })) }, 'Up to 4');
    await bad({ trustItems: [{ icon: 'rocket', title: 'TEST' }] }, 'Icon must be one of');
    await bad({ trustItems: [{ icon: 'cod', title: '' }] }, 'Title is required');
    await bad({ faqs: Array.from({ length: 13 }, (_, i) => ({ question: `TEST Q${i}?`, answer: 'TEST A' })) }, 'Up to 12');
    await bad({ faqs: [{ question: 'TEST?', answer: '' }] }, 'Answer is required');
    await bad({ hero: { primaryButtonText: 'TEST', primaryButtonLink: 'javascript:alert(1)' } }, 'must start with /');
    await bad({ hero: { primaryButtonLink: '//evil.example' } }, 'must start with /');
    await bad({ hero: { headline: 'x'.repeat(81) } }, 'longer than 80');
    await bad({ hero: { primaryButtonText: 'TEST Shop' } }, 'both its text and its link');
    await bad({}, 'at least one part');
    await agent.patch('/api/admin/settings/storefront').send({ hero: { secondaryButtonText: 'TEST', secondaryButtonLink: 'https://example.com/x' } }).expect(200);
  });

  it('banner photo: alt text required, checked from the bytes, replaced and removed (old photo deleted)', async () => {
    const agent = await loggedIn();
    const upload = (file: Buffer, alt?: string) => {
      const req = agent.post('/api/admin/settings/storefront/hero-image').attach('image', file, 'banner.jpg');
      return alt === undefined ? req : req.field('alt', alt);
    };
    await upload(JPEG).expect(400);
    await upload(SVG, 'TEST banner').expect(400);
    await agent.post('/api/admin/settings/storefront/hero-image').attach('image', Buffer.alloc(3 * 1024 * 1024 + 10, 0xff), 'big.jpg').field('alt', 'TEST').expect(413);

    const first = await upload(JPEG, 'TEST banner one').expect(201);
    expect(first.body.image).toMatchObject({ alt: 'TEST banner one', url: expect.stringContaining('storefront') });
    expect(first.body.image.publicId).toBeUndefined();
    await upload(JPEG, 'TEST banner two').expect(201);
    expect(deleted).toEqual([uploaded[0]]);

    const home = await request(app).get('/api/store/home').expect(200);
    expect(home.body.home.hero.image).toMatchObject({ alt: 'TEST banner two' });

    await agent.delete('/api/admin/settings/storefront/hero-image').expect(200);
    expect(deleted).toEqual([uploaded[0], uploaded[1]]);
    await agent.delete('/api/admin/settings/storefront/hero-image').expect(404);
    expect((await request(app).get('/api/store/home')).body.home).toEqual({});
    expect(await AuditLog.countDocuments({ action: 'settings.hero_image_set' })).toBe(2);
    expect(await AuditLog.countDocuments({ action: 'settings.hero_image_remove' })).toBe(1);
  });
});

describe('Category photos and counts', () => {
  it('one photo per category with alt text; public list shows it with the published product count', async () => {
    const agent = await loggedIn();
    const { category, product } = await fx.createStore();
    await Product.create({ name: 'TEST Draft (FICTIONAL)', slug: 'test-draft', category: category._id, status: 'draft' });
    const empty = await Category.create({ name: 'TEST Oils', slug: 'test-oils', sortOrder: 5 });

    const url = `/api/admin/categories/${category.id}/image`;
    await agent.post(url).attach('image', JPEG, 'c.jpg').expect(400); // no alt
    await agent.post(url).attach('image', JPEG, 'c.jpg').field('alt', 'TEST dry fruits').expect(201);
    await agent.post(url).attach('image', JPEG, 'c.jpg').field('alt', 'TEST dry fruits 2').expect(201);
    expect(deleted).toEqual([uploaded[0]]);

    const { body } = await request(app).get('/api/categories').expect(200);
    expect(body.categories).toEqual([
      expect.objectContaining({ slug: 'test-dry-fruits', productCount: 1, image: expect.objectContaining({ alt: 'TEST dry fruits 2', thumbUrl: expect.stringContaining('-small') }) }),
      expect.objectContaining({ slug: 'test-oils', productCount: 0, image: null }),
    ]);
    expect(JSON.stringify(body)).not.toContain('publicId');
    const one = await request(app).get('/api/categories/test-dry-fruits').expect(200);
    expect(one.body.category).toMatchObject({ id: category.id, productCount: 1 });
    expect(product.status).toBe('published');

    await agent.delete(url).expect(200);
    await agent.delete(url).expect(404);
    await agent.delete(`/api/admin/categories/${empty.id}/image`).expect(404);
    expect((await request(app).get('/api/categories/test-dry-fruits')).body.category.image).toBeNull();
    expect(await AuditLog.countDocuments({ action: 'category.image_set' })).toBe(2);
    expect(await AuditLog.countDocuments({ action: 'category.image_remove' })).toBe(1);
    await request(app).post(url).attach('image', JPEG, 'c.jpg').field('alt', 'TEST').expect(401);
  });
});
