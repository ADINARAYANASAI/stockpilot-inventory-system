const { MongoMemoryReplSet } = require('mongodb-memory-server');

module.exports = async function globalSetup() {
  const replSet = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: 'wiredTiger' },
  });
  process.env.TEST_MONGO_URI = replSet.getUri('stockpilot_test');
  globalThis.__MONGO_REPLSET__ = replSet;
};
