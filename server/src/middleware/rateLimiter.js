const rateLimit = require('express-rate-limit');

const message = (msg) => ({ error: msg });

// Strict limiter for auth endpoints: 5 requests per 15 minutes
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: message('Too many login attempts. Please try again in 15 minutes.'),
  standardHeaders: true,
  legacyHeaders: false,
  skipSuccessfulRequests: true,
});

// Contact form: 3 per hour
const contactLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 3,
  message: message('Too many contact submissions. Please try again in an hour.'),
  standardHeaders: true,
  legacyHeaders: false,
});

// Password reset: 3 per hour
const resetLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 3,
  message: message('Too many password reset requests. Please try again in an hour.'),
  standardHeaders: true,
  legacyHeaders: false,
});

// OTP / magic link: 5 per 10 minutes
const otpLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 5,
  message: message('Too many OTP requests. Please wait 10 minutes.'),
  standardHeaders: true,
  legacyHeaders: false,
});

// File upload: 20 per hour
const uploadLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  message: message('Upload limit reached. Try again in an hour.'),
  standardHeaders: true,
  legacyHeaders: false,
});

// API general: 100 per 15 min (applied globally in index.js)
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 100,
  message: message('Too many requests. Please slow down.'),
  standardHeaders: true,
  legacyHeaders: false,
});

module.exports = { authLimiter, contactLimiter, resetLimiter, otpLimiter, uploadLimiter, apiLimiter };
