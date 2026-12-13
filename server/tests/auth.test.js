import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import request from 'supertest';
import { app, setupDatabase, registerUser } from './helpers.js';
import { User } from '../src/models/User.js';

setupDatabase();

describe('Auth API', () => {
  it('registers a user, hashes the password and never returns it', async () => {
    const { res } = await registerUser();
    assert.equal(res.status, 201);
    assert.ok(res.body.token);
    assert.equal(res.body.user.email, 'test@example.com');
    assert.equal(res.body.user.password, undefined);

    const stored = await User.findOne({ email: 'test@example.com' }).select('+password');
    assert.notEqual(stored.password, 'password123');
    assert.match(stored.password, /^\$2[aby]\$/);
  });

  it('rejects invalid registration input with field-level details', async () => {
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'A', email: 'not-an-email', password: 'short' });
    assert.equal(res.status, 400);
    const fields = res.body.error.details.map((d) => d.field).sort();
    assert.deepEqual(fields, ['email', 'name', 'password']);
  });

  it('rejects a duplicate email (case-insensitive) with 409', async () => {
    await registerUser();
    const { res } = await registerUser({ email: 'TEST@example.com' });
    assert.equal(res.status, 409);
  });

  it('logs in with correct credentials and rejects wrong ones', async () => {
    await registerUser();
    const ok = await request(app)
      .post('/api/auth/login')
      .send({ email: 'test@example.com', password: 'password123' });
    assert.equal(ok.status, 200);
    assert.ok(ok.body.token);

    const bad = await request(app)
      .post('/api/auth/login')
      .send({ email: 'test@example.com', password: 'wrong-password' });
    assert.equal(bad.status, 401);
    assert.equal(bad.body.error.message, 'Invalid email or password');
  });

  it('protects /me and returns the current user with a valid token', async () => {
    const { token } = await registerUser();
    assert.equal((await request(app).get('/api/auth/me')).status, 401);
    assert.equal(
      (await request(app).get('/api/auth/me').set('Authorization', 'Bearer garbage')).status,
      401
    );
    const res = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`);
    assert.equal(res.status, 200);
    assert.equal(res.body.user.name, 'Test User');
  });

  it('returns 400 for malformed JSON and 404 for unknown routes', async () => {
    const malformed = await request(app)
      .post('/api/auth/login')
      .set('Content-Type', 'application/json')
      .send('{"email": ');
    assert.equal(malformed.status, 400);
    assert.equal(malformed.body.error.message, 'Malformed JSON in request body');

    const missing = await request(app).get('/api/nope');
    assert.equal(missing.status, 404);
  });
});
