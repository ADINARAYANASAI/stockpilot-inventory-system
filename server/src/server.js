const app = require('./app');
const env = require('./config/env');
const { connectDatabase, disconnectDatabase } = require('./config/db');
const { seedDatabase } = require('./utils/seed');

let server;

async function startServer() {
  try {
    await connectDatabase();

    if (env.useMemoryDb && env.nodeEnv !== 'production') {
      await seedDatabase({ force: false });
    }

    server = app.listen(env.port, () => {
      console.log(`[Server] StockPilot API running on port ${env.port} (${env.nodeEnv})`);
    });
  } catch (error) {
    console.error('[Startup Error]', error);
    process.exit(1);
  }
}

async function shutdown(signal) {
  console.log(`[Server] Received ${signal}. Closing gracefully...`);
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }
  await disconnectDatabase();
  process.exit(0);
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

startServer();
