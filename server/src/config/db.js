const mongoose = require('mongoose');
const env = require('./env');

let memoryServer = null;

/**
 * Connects Mongoose to MongoDB.
 * Supports standard MONGO_URI as well as optional in-memory replica set when USE_MEMORY_DB=true.
 */
async function connectDatabase() {
  if (mongoose.connection.readyState === 1) {
    return mongoose.connection;
  }

  let uri = env.mongoUri;

  if (env.useMemoryDb && env.nodeEnv !== 'production') {
    const { MongoMemoryReplSet } = require('mongodb-memory-server');
    memoryServer = await MongoMemoryReplSet.create({
      replSet: { count: 1, storageEngine: 'wiredTiger' },
    });
    uri = memoryServer.getUri('stockpilot');
    console.log('[DB] Started in-memory MongoDB replica set for local evaluation');
  }

  await mongoose.connect(uri);
  console.log(`[DB] Connected to MongoDB (${mongoose.connection.name})`);
  return mongoose.connection;
}

async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
  if (memoryServer) {
    await memoryServer.stop();
    memoryServer = null;
  }
}

module.exports = {
  connectDatabase,
  disconnectDatabase,
};
