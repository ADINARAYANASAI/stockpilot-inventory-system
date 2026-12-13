const rateLimit = require('express-rate-limit');
const env = require('../config/env');

const authLimiter = rateLimit({
  windowMs: env.rateLimitWindowMs,
  max: env.nodeEnv === 'test' ? 1000 : env.rateLimitMaxAuth,
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    success: false,
    message: 'Too many authentication attempts. Please try again later.',
  },
});

module.exports = {
  authLimiter,
};
