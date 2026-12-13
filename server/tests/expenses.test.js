import { describe, it, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app, setupDatabase, registerUser } from './helpers.js';
import { Expense } from '../src/models/Expense.js';

setupDatabase();

const sample = (overrides = {}) => ({
  title: 'Groceries',
  amount: 42.5,
  category: 'Food',
  date: '2026-03-10',
  ...overrides,
});

describe('Expenses API', () => {
  let token;
  const auth = (req) => req.set('Authorization', `Bearer ${token}`);

  beforeEach(async () => {
    ({ token } = await registerUser());
  });

  it('requires authentication', async () => {
    const res = await request(app).get('/api/expenses');
    assert.equal(res.status, 401);
  });

  it('creates an expense and stores it in MongoDB', async () => {
    const res = await auth(request(app).post('/api/expenses')).send(sample({ amount: '19.999' }));
    assert.equal(res.status, 201);
    assert.equal(res.body.title, 'Groceries');
    assert.equal(res.body.amount, 20); // coerced from string and rounded to 2 decimals

    const inDb = await Expense.findById(res.body._id);
    assert.ok(inDb);
    assert.equal(inDb.category, 'Food');
  });

  it('validates expense input', async () => {
    const res = await auth(request(app).post('/api/expenses')).send({
      title: '',
      amount: -5,
      category: 'Gambling',
      date: '2999-01-01',
    });
    assert.equal(res.status, 400);
    const fields = res.body.error.details.map((d) => d.field).sort();
    assert.deepEqual(fields, ['amount', 'category', 'date', 'title']);
    assert.equal(await Expense.countDocuments(), 0);
  });

  it('rejects invalid PATCH categories without changing the stored expense', async () => {
    const created = await auth(request(app).post('/api/expenses')).send(sample());
    const res = await auth(request(app).patch(`/api/expenses/${created.body._id}`))
      .send({ title: 'Changed title', category: 'Gambling' });

    assert.equal(res.status, 400);
    const stored = await Expense.findById(created.body._id);
    assert.equal(stored.title, 'Groceries');
    assert.equal(stored.category, 'Food');
    assert.equal(stored.amount, 42.5);
  });

  it('rejects non-scalar amounts, non-date values and future calendar dates', async () => {
    const tomorrow = new Date();
    tomorrow.setUTCDate(tomorrow.getUTCDate() + 2); // beyond the UTC+14 allowance
    const invalidSamples = [
      sample({ amount: true }),
      sample({ amount: [42.5] }),
      sample({ amount: '0x10' }),
      sample({ date: null }),
      sample({ date: true }),
      sample({ date: tomorrow.toISOString().slice(0, 10) }),
    ];

    for (const body of invalidSamples) {
      const res = await auth(request(app).post('/api/expenses')).send(body);
      assert.equal(res.status, 400);
    }
    assert.equal(await Expense.countDocuments(), 0);
  });

  it("accepts today's date for users ahead of UTC", async () => {
    const latestToday = new Date(Date.now() + 14 * 60 * 60 * 1000).toISOString().slice(0, 10);
    const res = await auth(request(app).post('/api/expenses')).send(sample({ date: latestToday }));
    assert.equal(res.status, 201);
  });

  it('rounds decimal-string amounts to cents without floating-point errors', async () => {
    const res = await auth(request(app).post('/api/expenses')).send(sample({ amount: '1.005' }));
    assert.equal(res.status, 201);
    assert.equal(res.body.amount, 1.01);
  });

  it('filters months correctly for years below 0100', async () => {
    const created = await auth(request(app).post('/api/expenses')).send(sample({ date: '0099-03-15' }));
    assert.equal(created.status, 201);

    const res = await auth(request(app).get('/api/expenses?month=0099-03'));
    assert.equal(res.status, 200);
    assert.equal(res.body.total, 1);
    assert.equal(res.body.items[0]._id, created.body._id);
  });

  it('uses stable expense ordering when dates and creation times tie', async () => {
    const created = await Promise.all([
      auth(request(app).post('/api/expenses')).send(sample({ title: 'First' })),
      auth(request(app).post('/api/expenses')).send(sample({ title: 'Second' })),
      auth(request(app).post('/api/expenses')).send(sample({ title: 'Third' })),
    ]);
    assert.ok(created.every((res) => res.status === 201));
    await Expense.updateMany({}, { $set: { createdAt: new Date('2026-03-10T00:00:00.000Z') } }, { timestamps: false });

    const res = await auth(request(app).get('/api/expenses?month=2026-03'));
    assert.deepEqual(
      res.body.items.map((expense) => expense._id),
      created.map((expense) => expense.body._id).sort().reverse()
    );
  });

  it('lists with month, category and search filters plus pagination', async () => {
    await Promise.all([
      auth(request(app).post('/api/expenses')).send(sample({ title: 'Lunch', date: '2026-03-01' })),
      auth(request(app).post('/api/expenses')).send(sample({ title: 'Bus pass', category: 'Transport', date: '2026-03-31' })),
      auth(request(app).post('/api/expenses')).send(sample({ title: 'Dinner', date: '2026-04-01' })),
    ]);

    const march = await auth(request(app).get('/api/expenses?month=2026-03'));
    assert.equal(march.status, 200);
    assert.equal(march.body.total, 2);
    assert.deepEqual(march.body.items.map((e) => e.title), ['Bus pass', 'Lunch']); // newest first

    const food = await auth(request(app).get('/api/expenses?category=Food'));
    assert.equal(food.body.total, 2);

    const search = await auth(request(app).get('/api/expenses?q=din'));
    assert.deepEqual(search.body.items.map((e) => e.title), ['Dinner']);

    const paged = await auth(request(app).get('/api/expenses?limit=1&page=2'));
    assert.equal(paged.body.items.length, 1);
    assert.equal(paged.body.totalPages, 3);

    const badMonth = await auth(request(app).get('/api/expenses?month=2026-13'));
    assert.equal(badMonth.status, 400);
  });

  it('treats regex characters in search literally', async () => {
    await auth(request(app).post('/api/expenses')).send(sample({ title: 'Coffee (large)' }));
    const res = await auth(request(app).get('/api/expenses?q=' + encodeURIComponent('(large)')));
    assert.equal(res.status, 200);
    assert.equal(res.body.total, 1);
  });

  it('updates and deletes an expense', async () => {
    const created = await auth(request(app).post('/api/expenses')).send(sample());
    const id = created.body._id;

    const updated = await auth(request(app).patch(`/api/expenses/${id}`)).send({ amount: 10 });
    assert.equal(updated.status, 200);
    assert.equal(updated.body.amount, 10);
    assert.equal(updated.body.title, 'Groceries');

    const empty = await auth(request(app).patch(`/api/expenses/${id}`)).send({});
    assert.equal(empty.status, 400);

    const del = await auth(request(app).delete(`/api/expenses/${id}`));
    assert.equal(del.status, 204);
    assert.equal(await Expense.countDocuments(), 0);

    const again = await auth(request(app).delete(`/api/expenses/${id}`));
    assert.equal(again.status, 404);
  });

  it('returns 400 for a malformed id', async () => {
    const res = await auth(request(app).get('/api/expenses/not-an-id'));
    assert.equal(res.status, 400);
  });

  it("does not let one user read another user's expense", async () => {
    const created = await auth(request(app).post('/api/expenses')).send(sample());
    const { token: other } = await registerUser({ email: 'other@example.com' });
    const asOther = (req) => req.set('Authorization', `Bearer ${other}`);
    const id = created.body._id;

    assert.equal((await asOther(request(app).get(`/api/expenses/${id}`))).status, 404);
    assert.equal((await asOther(request(app).get('/api/expenses'))).body.total, 0);
  });

  it("does not let one user update or delete another user's expense", async () => {
    const created = await auth(request(app).post('/api/expenses')).send(sample());
    const { token: other } = await registerUser({ email: 'other@example.com' });
    const asOther = (req) => req.set('Authorization', `Bearer ${other}`);
    const id = created.body._id;

    assert.equal((await asOther(request(app).patch(`/api/expenses/${id}`)).send({ amount: 1 })).status, 404);
    assert.equal((await asOther(request(app).delete(`/api/expenses/${id}`))).status, 404);

    const stored = await Expense.findById(id);
    assert.ok(stored);
    assert.equal(stored.title, 'Groceries');
    assert.equal(stored.amount, 42.5);
    assert.equal(stored.category, 'Food');
  });

  it('summarises totals by category for a month', async () => {
    await Promise.all([
      auth(request(app).post('/api/expenses')).send(sample({ amount: 10.1 })),
      auth(request(app).post('/api/expenses')).send(sample({ amount: 20.2 })),
      auth(request(app).post('/api/expenses')).send(sample({ amount: 5, category: 'Transport' })),
      auth(request(app).post('/api/expenses')).send(sample({ amount: 99, date: '2026-02-15' })),
    ]);

    const res = await auth(request(app).get('/api/expenses/summary?month=2026-03'));
    assert.equal(res.status, 200);
    assert.equal(res.body.total, 35.3);
    assert.equal(res.body.count, 3);
    assert.deepEqual(res.body.byCategory, [
      { category: 'Food', total: 30.3, count: 2 },
      { category: 'Transport', total: 5, count: 1 },
    ]);
  });

  it('orders summary categories consistently when totals tie', async () => {
    await Promise.all([
      auth(request(app).post('/api/expenses')).send(sample({ amount: 5, category: 'Transport' })),
      auth(request(app).post('/api/expenses')).send(sample({ amount: 5, category: 'Food' })),
    ]);

    const res = await auth(request(app).get('/api/expenses/summary?month=2026-03'));
    assert.deepEqual(res.body.byCategory.map((row) => row.category), ['Food', 'Transport']);
  });
});
