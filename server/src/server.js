import { createApp } from './app.js';
import { config } from './config/env.js';
import { connectDB, disconnectDB } from './config/db.js';

async function start() {
  try {
    await connectDB(config.mongoUri);
  } catch (err) {
    console.error(`Could not connect to MongoDB at ${config.mongoUri}:`, err.message);
    process.exit(1);
  }

  const server = createApp().listen(config.port, () => {
    console.log(`SpendWise API listening on http://localhost:${config.port}`);
  });

  const shutdown = async () => {
    server.close();
    await disconnectDB();
    process.exit(0);
  };
  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

start();
