import { before, after, beforeEach } from 'node:test';
import mongoose from 'mongoose';
import request from 'supertest';

process.env.NODE_ENV = 'test';

const { createApp } = await import('../src/app.js');
export const app = createApp();

let memoryServer;

/**
 * Starts an isolated in-memory MongoDB per test file and wipes it between tests.
 * Set TEST_MONGO_URI to run against a real server instead.
 */
export function setupDatabase() {
  before(async () => {
    let uri = process.env.TEST_MONGO_URI;
    if (!uri) {
      const { MongoMemoryServer } = await import('mongodb-memory-server');
      memoryServer = await MongoMemoryServer.create();
      uri = memoryServer.getUri('spendwise-test');
    }
    await mongoose.connect(uri);
  });

  beforeEach(async () => {
    await mongoose.connection.db.dropDatabase();
    await mongoose.model('User').syncIndexes();
  });

  after(async () => {
    await mongoose.connection.db.dropDatabase();
    await mongoose.disconnect();
    await memoryServer?.stop();
  });
}

export async function registerUser(overrides = {}) {
  const body = { name: 'Test User', email: 'test@example.com', password: 'password123', ...overrides };
  const res = await request(app).post('/api/auth/register').send(body);
  return { token: res.body.token, user: res.body.user, res };
}
