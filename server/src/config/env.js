const dotenv = require('dotenv');
const path = require('path');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const env = {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '5000', 10),
  mongoUri: process.env.MONGO_URI || 'mongodb://127.0.0.1:27017/stockpilot',
  jwtSecret: process.env.JWT_SECRET || 'stockpilot-dev-secret-change-in-production',
  jwtExpiresIn: process.env.JWT_EXPIRES_IN || '7d',
  clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  rateLimitWindowMs: parseInt(process.env.RATE_LIMIT_WINDOW_MS || String(15 * 60 * 1000), 10),
  rateLimitMaxAuth: parseInt(process.env.RATE_LIMIT_MAX_AUTH || '30', 10),
  useMemoryDb: process.env.USE_MEMORY_DB === 'true',
};

if (env.nodeEnv === 'production') {
  if (!process.env.MONGO_URI) {
    throw new Error('MONGO_URI environment variable is required in production.');
  }
  if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
    throw new Error('JWT_SECRET must be set to at least 32 characters in production.');
  }
}

module.exports = env;
