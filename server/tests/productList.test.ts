import bcrypt from 'bcryptjs';
import request from 'supertest';
import { describe, expect, it } from 'vitest';

// Storefront product list: filters, sorts (sale-aware prices), featured, related products, stock states.
// All data below is FICTIONAL.
const { default: app } = await import('../src/app.js');
const { default: Admin } = await import('../src/models/Admin.js');
const { default: AuditLog } = await import('../src/models/AuditLog.js');
const { default: Category } = await import('../src/models/Category.js');
const { default: Order } = await import('../src/models/Order.js');
const { default: Product } = await import('../src/models/Product.js');
const { refreshProductSummary } = await import('../src/modules/products/product.service.js');
const { createPromotion } = await import('../src/modules/promotions/promotion.service.js');
const { createPromotionSchema } = await import('../src/modules/promotions/promotion.validation.js');
const fx = await import('./helpers/fixtures.js');

const DAY = 24 * 60 * 60 * 1000;

async function product(name: string, slug: string, categoryId: import('mongoose').Types.ObjectId, daysOld: number, extra: Record<string, unknown> = {}) {
  const p = await Product.create({ name, slug, category: categoryId, status: 'published', ...extra });
  await Product.collection.updateOne({ _id: p._id }, { $set: { createdAt: new Date(Date.now() - daysOld * DAY) } });
  return p;
}

// almonds (A, oldest), walnuts (A, featured), oil (B, top rated), cashews (A, out of stock)
async function catalogue() {
  const store = await fx.createStore();
  const oils = await Category.create({ name: 'TEST Oils', slug: 'test-oils' });
  await Product.collection.updateOne({ _id: store.product._id }, { $set: { createdAt: new Date(Date.now() - 40 * DAY) } });
  const almonds = store.product;
  const walnuts = await product('TEST Walnuts (FICTIONAL)', 'test-walnuts', store.category._id, 30, { featured: true, tags: ['walnuts'] });
  const oil = await product('TEST Apricot Oil (FICTIONAL)', 'test-apricot-oil', oils._id, 20, { ratingAvg: 4.8, ratingCount: 5 });
  const cashews = await product('TEST Cashews (FICTIONAL)', 'test-cashews', store.category._id, 10, { ratingAvg: 4.8, ratingCount: 2 });

  const almondSmall = await fx.createVariant(almonds._id, { label: '250 g', price: 1000 });
  const almondLarge = await fx.createVariant(almonds._id, { label: '1 kg', price: 3500 });
  const walnutSmall = await fx.createVariant(walnuts._id, { label: '250 g', price: 2000 });
  const oilSmall = await fx.createVariant(oil._id, { label: '100 ml', price: 1500 });
  await (await import('../src/models/Variant.js')).default.updateOne({ _id: oilSmall._id }, { $set: { sizeValue: 100, sizeUnit: 'ml' } });
  await fx.createVariant(cashews._id, { label: '250 g', price: 1200 });
  await refreshProductSummary(cashews._id); // no stock

  await fx.receive(almondSmall, 'TEST-A1', 3, 200); // 3 left: low (default level 5)
  await fx.receive(almondLarge, 'TEST-A2', 20, 200);
  await fx.receive(walnutSmall, 'TEST-W1', 20, 200);
  await fx.receive(oilSmall, 'TEST-O1', 20, 200);
  return { ...store, oils, almonds, walnuts, oil, cashews, almondSmall, walnutSmall, oilSmall };
}

const slugs = (body: { items: { slug: string }[] }) => body.items.map((i) => i.slug);
const list = async (query = '') => (await request(app).get(`/api/products${query}`).expect(200)).body;

describe('Product list: filters and sorts', () => {
  it('sorts: newest (default), name, featured, top rated; featured=true for the home page', async () => {
    await catalogue();
    expect(slugs(await list())).toEqual(['test-cashews', 'test-apricot-oil', 'test-walnuts', 'test-almonds']);
    expect(slugs(await list('?sort=name'))).toEqual(['test-almonds', 'test-apricot-oil', 'test-cashews', 'test-walnuts']);
    expect(slugs(await list('?sort=featured'))).toEqual(['test-walnuts', 'test-cashews', 'test-apricot-oil', 'test-almonds']);
    expect(slugs(await list('?sort=top_rated'))).toEqual(['test-apricot-oil', 'test-cashews', 'test-almonds', 'test-walnuts']);

    const home = await list('?featured=true&limit=8');
    expect(slugs(home)).toEqual(['test-walnuts']);
    expect(home.items[0]).toMatchObject({ featured: true, inStock: true });
    expect(home.total).toBe(1);

    const paged = await list('?sort=name&limit=2&page=2');
    expect(slugs(paged)).toEqual(['test-cashews', 'test-walnuts']);
    expect(paged).toMatchObject({ total: 4, totalPages: 2, page: 2 });
  });

  it('filters: category, size, in stock only, search; unknown values refused', async () => {
    await catalogue();
    expect(slugs(await list('?category=test-oils'))).toEqual(['test-apricot-oil']);
    expect(slugs(await list('?size=250-g&sort=name'))).toEqual(['test-almonds', 'test-cashews', 'test-walnuts']);
    expect(slugs(await list('?inStock=true&sort=name'))).toEqual(['test-almonds', 'test-apricot-oil', 'test-walnuts']);
    expect(slugs(await list('?search=walnuts'))).toEqual(['test-walnuts']);
    expect(slugs(await list('?category=test-dry-fruits&inStock=true&sort=name'))).toEqual(['test-almonds', 'test-walnuts']);
    await request(app).get('/api/products?category=nope').expect(404);
    await request(app).get('/api/products?sort=cheapest').expect(400);
    await request(app).get('/api/products?featured=yes').expect(400);
    await request(app).get('/api/products?minPrice=500&maxPrice=100').expect(400);
  });

  it('price filter and price sorts use the sale price when a promotion applies', async () => {
    const { oil } = await catalogue();
    // Before the sale the oil costs 1500
    expect(slugs(await list('?sort=price_asc'))).toEqual(['test-almonds', 'test-cashews', 'test-apricot-oil', 'test-walnuts']);
    expect(slugs(await list('?maxPrice=800'))).toEqual([]);

    await createPromotion(createPromotionSchema.parse({ name: 'TEST half price oil', type: 'product', products: [oil.id], discountType: 'percent', value: 50 }), fx.actor);
    expect(slugs(await list('?sort=price_asc'))).toEqual(['test-apricot-oil', 'test-almonds', 'test-cashews', 'test-walnuts']);
    expect(slugs(await list('?sort=price_desc'))).toEqual(['test-almonds', 'test-walnuts', 'test-cashews', 'test-apricot-oil']);
    const cheap = await list('?maxPrice=800');
    expect(slugs(cheap)).toEqual(['test-apricot-oil']);
    expect(cheap.items[0].sale).toMatchObject({ minSalePrice: 750 });
    expect(slugs(await list('?minPrice=3000'))).toEqual(['test-almonds']);
    expect(slugs(await list('?minPrice=1600&sort=name'))).toEqual(['test-almonds', 'test-walnuts']);
  });

  it('best selling: units delivered in the last 90 days', async () => {
    const { cityId, almondSmall, walnutSmall, oilSmall } = await catalogue();
    await fx.deliveredOrder([{ variant: walnutSmall, qty: 3 }], cityId);
    await fx.deliveredOrder([{ variant: almondSmall, qty: 1 }], cityId);
    const old = await fx.deliveredOrder([{ variant: oilSmall, qty: 10 }], cityId);
    await Order.updateOne({ orderNumber: old }, { $set: { 'fulfillment.deliveredAt': new Date(Date.now() - 100 * DAY) } });
    await fx.order([{ variant: oilSmall, qty: 5 }], cityId); // placed, not delivered: does not count

    // walnuts 3, almonds 1; then the rest by number of reviews
    expect(slugs(await list('?sort=best_selling'))).toEqual(['test-walnuts', 'test-almonds', 'test-apricot-oil', 'test-cashews']);
  });
});

describe('Featured products (admin)', () => {
  it('admin turns featured on and off; audited; archived products cannot be featured', async () => {
    const { almonds } = await catalogue();
    await Admin.create({ name: 'Test Admin (FICTIONAL)', email: 'list.admin@example.com', passwordHash: await bcrypt.hash('test-password-123', 4) });
    const agent = request.agent(app);
    await agent.post('/api/admin/auth/login').send({ email: 'list.admin@example.com', password: 'test-password-123' }).expect(200);

    await request(app).patch(`/api/admin/products/${almonds.id}/featured`).send({ featured: true }).expect(401);
    await agent.patch(`/api/admin/products/${almonds.id}/featured`).send({ featured: 'yes' }).expect(400);
    const on = await agent.patch(`/api/admin/products/${almonds.id}/featured`).send({ featured: true }).expect(200);
    expect(on.body.product.featured).toBe(true);
    expect(slugs(await list('?featured=true&sort=name'))).toEqual(['test-almonds', 'test-walnuts']);
    await agent.patch(`/api/admin/products/${almonds.id}/featured`).send({ featured: true }).expect(200); // no change, no audit
    await agent.patch(`/api/admin/products/${almonds.id}/featured`).send({ featured: false }).expect(200);
    const audits = await AuditLog.find({ action: 'product.featured' }).sort({ _id: 1 }).lean();
    expect(audits.map((a) => a.after)).toEqual([{ featured: true }, { featured: false }]);

    await Product.updateOne({ _id: almonds._id }, { $set: { status: 'archived' } });
    await agent.patch(`/api/admin/products/${almonds.id}/featured`).send({ featured: true }).expect(409);
  });
});

describe('Related products and the product page', () => {
  it('same category first (in stock only, not itself), then other categories', async () => {
    await catalogue();
    const { body } = await request(app).get('/api/products/test-almonds/related').expect(200);
    expect(slugs(body)).toEqual(['test-walnuts', 'test-apricot-oil']); // cashews: out of stock
    expect(slugs((await request(app).get('/api/products/test-almonds/related?limit=1').expect(200)).body)).toEqual(['test-walnuts']);
    expect(slugs((await request(app).get('/api/products/test-apricot-oil/related').expect(200)).body)).toEqual(['test-walnuts', 'test-almonds']);
    await request(app).get('/api/products/nope/related').expect(404);
    await request(app).get('/api/products/test-almonds/related?limit=50').expect(400);
  });

  it('stock state per size and for the product: in stock, low, out of stock (no counts)', async () => {
    await catalogue();
    const page = (await request(app).get('/api/products/test-almonds').expect(200)).body.product;
    expect(page.variants.map((v: { label: string; stockState: string }) => [v.label, v.stockState])).toEqual([
      ['250 g', 'low'],
      ['1 kg', 'in_stock'],
    ]);
    expect(page.stockState).toBe('in_stock');
    expect(page.variants[0].batch).toMatchObject({ batchNumber: 'TEST-A1', expiryDate: expect.any(String) });
    expect(JSON.stringify(page)).not.toContain('availableQty');

    const cashews = (await request(app).get('/api/products/test-cashews').expect(200)).body.product;
    expect(cashews.stockState).toBe('out_of_stock');
    expect(cashews.variants[0].stockState).toBe('out_of_stock');
  });
});
