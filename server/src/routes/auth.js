const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const passport = require('passport');
const crypto = require('crypto');
const jwt = require('jsonwebtoken');
const speakeasy = require('speakeasy');
const QRCode = require('qrcode');

const User = require('../models/User');
const { authLimiter, resetLimiter, otpLimiter } = require('../middleware/rateLimiter');
const {
  protect,
  generateTokens,
  setAuthCookies,
  clearAuthCookies,
} = require('../middleware/auth');
const { validate } = require('../middleware/validate');
const emailService = require('../services/email');
const smsService = require('../services/sms');

// ── Register ──────────────────────────────────────────────────────────────────
router.post('/register', authLimiter, [
  body('name').trim().notEmpty().withMessage('Name is required').isLength({ max: 100 }),
  body('email').isEmail().normalizeEmail().withMessage('Valid email required'),
  body('password').isLength({ min: 8 }).withMessage('Password must be at least 8 characters')
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/).withMessage('Password must contain uppercase, lowercase, and number'),
], validate, async (req, res) => {
  const { name, email, password } = req.body;

  const existing = await User.findOne({ email });
  if (existing) return res.status(409).json({ error: 'Email already registered.' });

  // Generate email verification token
  const verifyToken = crypto.randomBytes(32).toString('hex');
  const verifyTokenHash = crypto.createHash('sha256').update(verifyToken).digest('hex');

  const user = await User.create({
    name, email, password,
    emailVerificationToken: verifyTokenHash,
    emailVerificationExpires: Date.now() + 24 * 60 * 60 * 1000, // 24h
  });

  // Send verification email
  await emailService.sendVerificationEmail(user, verifyToken);

  const { accessToken, refreshToken } = generateTokens(user._id);
  setAuthCookies(res, { accessToken, refreshToken });

  res.status(201).json({
    message: 'Account created. Please verify your email.',
    user: user.toPublicJSON(),
    accessToken,
  });
});

// ── Login ─────────────────────────────────────────────────────────────────────
router.post('/login', authLimiter, [
  body('email').isEmail().normalizeEmail(),
  body('password').notEmpty(),
], validate, async (req, res) => {
  const { email, password, totpCode } = req.body;

  const user = await User.findOne({ email }).select('+password +loginAttempts +lockUntil +twoFactorSecret +twoFactorEnabled');
  if (!user) return res.status(401).json({ error: 'Invalid credentials.' });

  // Account lock check
  if (user.lockUntil && user.lockUntil > Date.now()) {
    const mins = Math.ceil((user.lockUntil - Date.now()) / 60000);
    return res.status(429).json({ error: `Account locked. Try again in ${mins} minute(s).` });
  }

  const isMatch = await user.comparePassword(password);
  if (!isMatch) {
    user.loginAttempts = (user.loginAttempts || 0) + 1;
    if (user.loginAttempts >= 5) {
      user.lockUntil = Date.now() + 15 * 60 * 1000;
      user.loginAttempts = 0;
    }
    await user.save();
    return res.status(401).json({ error: 'Invalid credentials.' });
  }

  if (!user.isActive || user.isSuspended) {
    return res.status(403).json({ error: 'Account suspended. Contact support.' });
  }

  // 2FA check
  if (user.twoFactorEnabled) {
    if (!totpCode) return res.status(200).json({ requires2FA: true });
    const valid = speakeasy.totp.verify({
      secret: user.twoFactorSecret,
      encoding: 'base32',
      token: totpCode,
      window: 2,
    });
    if (!valid) return res.status(401).json({ error: 'Invalid 2FA code.' });
  }

  // Reset lock on success
  user.loginAttempts = 0;
  user.lockUntil = undefined;
  user.lastLogin = new Date();
  user.lastLoginIp = req.ip;
  user.lastLoginDevice = req.get('User-Agent');
  await user.save();

  // Login alert email
  if (user.notifications?.loginAlert) {
    emailService.sendLoginAlertEmail(user, req.ip, req.get('User-Agent')).catch(() => {});
  }

  const { accessToken, refreshToken } = generateTokens(user._id);
  setAuthCookies(res, { accessToken, refreshToken });

  res.json({
    message: 'Login successful.',
    user: user.toPublicJSON(),
    accessToken,
  });
});

// ── Logout ────────────────────────────────────────────────────────────────────
router.post('/logout', protect, (req, res) => {
  clearAuthCookies(res);
  res.json({ message: 'Logged out successfully.' });
});

// ── Refresh Token ─────────────────────────────────────────────────────────────
router.post('/refresh-token', async (req, res) => {
  const token = req.cookies?.refreshToken || req.body?.refreshToken;
  if (!token) return res.status(401).json({ error: 'No refresh token.' });

  const decoded = jwt.verify(token, process.env.REFRESH_TOKEN_SECRET);
  const user = await User.findById(decoded.id);
  if (!user || !user.isActive) return res.status(401).json({ error: 'Invalid session.' });

  const { accessToken, refreshToken } = generateTokens(user._id);
  setAuthCookies(res, { accessToken, refreshToken });
  res.json({ accessToken });
});

// ── Forgot Password ───────────────────────────────────────────────────────────
router.post('/forgot-password', resetLimiter, [
  body('email').isEmail().normalizeEmail(),
], validate, async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  // Always respond 200 to prevent email enumeration
  if (!user) return res.json({ message: 'If that email exists, a reset link was sent.' });

  const resetToken = crypto.randomBytes(32).toString('hex');
  user.passwordResetToken = crypto.createHash('sha256').update(resetToken).digest('hex');
  user.passwordResetExpires = Date.now() + 60 * 60 * 1000; // 1 hour
  await user.save();

  await emailService.sendPasswordResetEmail(user, resetToken);
  res.json({ message: 'If that email exists, a reset link was sent.' });
});

// ── Reset Password ────────────────────────────────────────────────────────────
router.post('/reset-password/:token', [
  body('password').isLength({ min: 8 })
    .matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/).withMessage('Password requirements not met'),
], validate, async (req, res) => {
  const tokenHash = crypto.createHash('sha256').update(req.params.token).digest('hex');
  const user = await User.findOne({
    passwordResetToken: tokenHash,
    passwordResetExpires: { $gt: Date.now() },
  }).select('+passwordResetToken +passwordResetExpires');

  if (!user) return res.status(400).json({ error: 'Invalid or expired reset token.' });

  user.password = req.body.password;
  user.passwordResetToken = undefined;
  user.passwordResetExpires = undefined;
  user.loginAttempts = 0;
  user.lockUntil = undefined;
  await user.save();

  clearAuthCookies(res);
  res.json({ message: 'Password reset successful. Please log in.' });
});

// ── Verify Email ──────────────────────────────────────────────────────────────
router.get('/verify-email/:token', async (req, res) => {
  const tokenHash = crypto.createHash('sha256').update(req.params.token).digest('hex');
  const user = await User.findOne({
    emailVerificationToken: tokenHash,
    emailVerificationExpires: { $gt: Date.now() },
  }).select('+emailVerificationToken +emailVerificationExpires');

  if (!user) return res.status(400).json({ error: 'Invalid or expired verification link.' });

  user.isEmailVerified = true;
  user.emailVerificationToken = undefined;
  user.emailVerificationExpires = undefined;
  await user.save();

  await emailService.sendWelcomeEmail(user);
  res.json({ message: 'Email verified successfully. Welcome to CollabBoard!' });
});

// ── Magic Link Request ────────────────────────────────────────────────────────
router.post('/magic-link', otpLimiter, [
  body('email').isEmail().normalizeEmail(),
], validate, async (req, res) => {
  const user = await User.findOne({ email: req.body.email });
  if (!user) return res.json({ message: 'If that email exists, a magic link was sent.' });

  const magicToken = crypto.randomBytes(32).toString('hex');
  user.magicLinkToken = crypto.createHash('sha256').update(magicToken).digest('hex');
  user.magicLinkExpires = Date.now() + 15 * 60 * 1000; // 15 min
  await user.save();

  await emailService.sendMagicLinkEmail(user, magicToken);
  res.json({ message: 'If that email exists, a magic link was sent.' });
});

// ── Magic Link Verify ─────────────────────────────────────────────────────────
router.get('/magic-link/:token', async (req, res) => {
  const tokenHash = crypto.createHash('sha256').update(req.params.token).digest('hex');
  const user = await User.findOne({
    magicLinkToken: tokenHash,
    magicLinkExpires: { $gt: Date.now() },
  }).select('+magicLinkToken +magicLinkExpires');

  if (!user) return res.status(400).json({ error: 'Invalid or expired magic link.' });

  user.magicLinkToken = undefined;
  user.magicLinkExpires = undefined;
  user.isEmailVerified = true;
  await user.save();

  const { accessToken, refreshToken } = generateTokens(user._id);
  setAuthCookies(res, { accessToken, refreshToken });
  res.json({ message: 'Logged in via magic link.', user: user.toPublicJSON(), accessToken });
});

// ── Phone OTP: Send ───────────────────────────────────────────────────────────
router.post('/otp/send', otpLimiter, [
  body('phone').isMobilePhone().withMessage('Valid phone number required'),
], validate, async (req, res) => {
  const { phone } = req.body;
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  const otpHash = crypto.createHash('sha256').update(otp).digest('hex');

  let user = await User.findOne({ phone });
  if (!user) {
    user = await User.create({
      name: 'Phone User',
      email: `phone_${Date.now()}@collabboard.app`,
      phone,
    });
  }
  user.phoneOtp = otpHash;
  user.phoneOtpExpires = Date.now() + 10 * 60 * 1000; // 10 min
  await user.save();

  await smsService.sendOtp(phone, otp);
  res.json({ message: 'OTP sent to your phone.' });
});

// ── Phone OTP: Verify ─────────────────────────────────────────────────────────
router.post('/otp/verify', otpLimiter, [
  body('phone').isMobilePhone(),
  body('otp').isLength({ min: 6, max: 6 }).withMessage('OTP must be 6 digits'),
], validate, async (req, res) => {
  const { phone, otp } = req.body;
  const otpHash = crypto.createHash('sha256').update(otp).digest('hex');

  const user = await User.findOne({
    phone,
    phoneOtp: otpHash,
    phoneOtpExpires: { $gt: Date.now() },
  }).select('+phoneOtp +phoneOtpExpires');

  if (!user) return res.status(400).json({ error: 'Invalid or expired OTP.' });

  user.isPhoneVerified = true;
  user.phoneOtp = undefined;
  user.phoneOtpExpires = undefined;
  await user.save();

  const { accessToken, refreshToken } = generateTokens(user._id);
  setAuthCookies(res, { accessToken, refreshToken });
  res.json({ message: 'Phone verified.', user: user.toPublicJSON(), accessToken });
});

// ── 2FA: Setup ────────────────────────────────────────────────────────────────
router.post('/2fa/setup', protect, async (req, res) => {
  const secret = speakeasy.generateSecret({ name: `CollabBoard (${req.user.email})`, length: 20 });
  const qrCode = await QRCode.toDataURL(secret.otpauth_url);

  await User.findByIdAndUpdate(req.user._id, {
    twoFactorSecret: secret.base32,
  });

  res.json({ secret: secret.base32, qrCode });
});

// ── 2FA: Enable ───────────────────────────────────────────────────────────────
router.post('/2fa/enable', protect, [
  body('totpCode').isLength({ min: 6, max: 6 }),
], validate, async (req, res) => {
  const user = await User.findById(req.user._id).select('+twoFactorSecret');
  const valid = speakeasy.totp.verify({
    secret: user.twoFactorSecret,
    encoding: 'base32',
    token: req.body.totpCode,
    window: 2,
  });
  if (!valid) return res.status(400).json({ error: 'Invalid 2FA code.' });
  user.twoFactorEnabled = true;
  await user.save();
  res.json({ message: '2FA enabled successfully.' });
});

// ── 2FA: Disable ──────────────────────────────────────────────────────────────
router.post('/2fa/disable', protect, [
  body('totpCode').isLength({ min: 6, max: 6 }),
], validate, async (req, res) => {
  const user = await User.findById(req.user._id).select('+twoFactorSecret');
  const valid = speakeasy.totp.verify({
    secret: user.twoFactorSecret,
    encoding: 'base32',
    token: req.body.totpCode,
    window: 2,
  });
  if (!valid) return res.status(400).json({ error: 'Invalid 2FA code.' });
  user.twoFactorEnabled = false;
  user.twoFactorSecret = undefined;
  await user.save();
  res.json({ message: '2FA disabled.' });
});

// ── OAuth: Google ─────────────────────────────────────────────────────────────
router.get('/google', passport.authenticate('google', { scope: ['profile', 'email'] }));
router.get('/google/callback',
  passport.authenticate('google', { session: false, failureRedirect: `${process.env.CLIENT_URL}/auth/login?error=oauth` }),
  (req, res) => {
    const { accessToken, refreshToken } = generateTokens(req.user._id);
    setAuthCookies(res, { accessToken, refreshToken });
    res.redirect(`${process.env.CLIENT_URL}/dashboard`);
  }
);

// ── OAuth: Facebook ───────────────────────────────────────────────────────────
router.get('/facebook', passport.authenticate('facebook', { scope: ['email'] }));
router.get('/facebook/callback',
  passport.authenticate('facebook', { session: false, failureRedirect: `${process.env.CLIENT_URL}/auth/login?error=oauth` }),
  (req, res) => {
    const { accessToken, refreshToken } = generateTokens(req.user._id);
    setAuthCookies(res, { accessToken, refreshToken });
    res.redirect(`${process.env.CLIENT_URL}/dashboard`);
  }
);

// ── OAuth: Twitter (X) ────────────────────────────────────────────────────────
router.get('/twitter', passport.authenticate('twitter'));
router.get('/twitter/callback',
  passport.authenticate('twitter', { session: false, failureRedirect: `${process.env.CLIENT_URL}/auth/login?error=oauth` }),
  (req, res) => {
    const { accessToken, refreshToken } = generateTokens(req.user._id);
    setAuthCookies(res, { accessToken, refreshToken });
    res.redirect(`${process.env.CLIENT_URL}/dashboard`);
  }
);

// ── Me (current user) ─────────────────────────────────────────────────────────
router.get('/me', protect, (req, res) => {
  res.json({ user: req.user.toPublicJSON ? req.user.toPublicJSON() : req.user });
});

module.exports = router;
