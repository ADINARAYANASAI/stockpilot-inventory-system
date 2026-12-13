const mongoose = require('mongoose');

/**
 * Executes work inside a MongoDB transaction when connected to a replica set or mongos.
 * Falls back cleanly on standalone MongoDB instances where transactions are unsupported,
 * relying on atomic conditional updates and compensating rollbacks in service code.
 */
async function runWithTransaction(work) {
  const session = await mongoose.startSession();
  try {
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } catch (error) {
    const msg = error?.message || '';
    const isUnsupportedStandalone =
      error?.code === 20 ||
      msg.includes('Transaction numbers are only allowed on a replica set member or mongos') ||
      msg.includes('sessions are not supported');

    if (isUnsupportedStandalone) {
      return await work(null);
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

/**
 * Attaches an optional Mongoose session to an options object.
 */
function withSession(session, extra = {}) {
  return session ? { ...extra, session } : extra;
}

module.exports = {
  runWithTransaction,
  withSession,
};
