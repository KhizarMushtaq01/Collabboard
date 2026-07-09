const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

const userSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Name is required'],
    trim: true,
    maxlength: [100, 'Name cannot exceed 100 characters'],
  },
  email: {
    type: String,
    required: [true, 'Email is required'],
    unique: true,
    lowercase: true,
    trim: true,
    match: [/^\S+@\S+\.\S+$/, 'Please enter a valid email'],
  },
  password: {
    type: String,
    minlength: [8, 'Password must be at least 8 characters'],
    select: false,
  },
  avatar: { type: String, default: null },
  bio: { type: String, maxlength: 500, default: '' },
  timezone: { type: String, default: 'UTC' },
  phone: { type: String, default: null },
  isPhoneVerified: { type: Boolean, default: false },

  role: {
    type: String,
    enum: ['user', 'admin'],
    default: 'user',
  },

  // Email verification
  isEmailVerified: { type: Boolean, default: false },
  emailVerificationToken: { type: String, select: false },
  emailVerificationExpires: { type: Date, select: false },

  // Password reset
  passwordResetToken: { type: String, select: false },
  passwordResetExpires: { type: Date, select: false },

  // Magic link
  magicLinkToken: { type: String, select: false },
  magicLinkExpires: { type: Date, select: false },

  // Phone OTP
  phoneOtp: { type: String, select: false },
  phoneOtpExpires: { type: Date, select: false },

  // 2FA
  twoFactorEnabled: { type: Boolean, default: false },
  twoFactorSecret: { type: String, select: false },

  // Account security
  loginAttempts: { type: Number, default: 0, select: false },
  lockUntil: { type: Date, select: false },
  lastLogin: { type: Date, default: null },
  lastLoginIp: { type: String, default: null },
  lastLoginDevice: { type: String, default: null },

  // OAuth providers
  oauth: {
    googleId: String,
    facebookId: String,
    twitterId: String,
  },

  // Subscription
  subscription: {
    plan: { type: String, enum: ['free', 'pro', 'team'], default: 'free' },
    status: { type: String, enum: ['active', 'cancelled', 'past_due', 'trialing'], default: 'active' },
    stripeCustomerId: String,
    stripeSubscriptionId: String,
    paypalSubscriptionId: String,
    currentPeriodEnd: Date,
    cancelAtPeriodEnd: { type: Boolean, default: false },
  },

  // Notifications preferences
  notifications: {
    email: { type: Boolean, default: true },
    boardInvite: { type: Boolean, default: true },
    weeklyDigest: { type: Boolean, default: true },
    loginAlert: { type: Boolean, default: true },
  },

  // Account status
  isActive: { type: Boolean, default: true },
  isSuspended: { type: Boolean, default: false },
  suspendedReason: { type: String, default: null },
  deletedAt: { type: Date, default: null },

  // Storage usage
  storageUsed: { type: Number, default: 0 }, // bytes
  storageLimit: { type: Number, default: 1073741824 }, // 1GB free

}, { timestamps: true });

// ── Indexes ───────────────────────────────────────────────────────────────────
userSchema.index({ email: 1 });
userSchema.index({ 'oauth.googleId': 1 });
userSchema.index({ 'oauth.facebookId': 1 });
userSchema.index({ 'oauth.twitterId': 1 });
userSchema.index({ createdAt: -1 });

// ── Pre-save: Hash password ───────────────────────────────────────────────────
userSchema.pre('save', async function (next) {
  if (!this.isModified('password') || !this.password) return next();
  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// ── Methods ───────────────────────────────────────────────────────────────────
userSchema.methods.comparePassword = async function (candidatePassword) {
  if (!this.password) return false;
  return bcrypt.compare(candidatePassword, this.password);
};

userSchema.methods.toPublicJSON = function () {
  const obj = this.toObject();
  delete obj.password;
  delete obj.emailVerificationToken;
  delete obj.emailVerificationExpires;
  delete obj.passwordResetToken;
  delete obj.passwordResetExpires;
  delete obj.magicLinkToken;
  delete obj.magicLinkExpires;
  delete obj.phoneOtp;
  delete obj.phoneOtpExpires;
  delete obj.twoFactorSecret;
  delete obj.loginAttempts;
  delete obj.lockUntil;
  return obj;
};

module.exports = mongoose.model('User', userSchema);
