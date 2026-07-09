const mongoose = require('mongoose');

// ── Team ──────────────────────────────────────────────────────────────────────
const teamSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true, maxlength: 100 },
  description: { type: String, maxlength: 500, default: '' },
  avatar: { type: String, default: null },
  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  members: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    role: { type: String, enum: ['owner', 'admin', 'editor', 'viewer'], default: 'viewer' },
    joinedAt: { type: Date, default: Date.now },
    invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  }],
  pendingInvites: [{
    email: String,
    role: { type: String, enum: ['admin', 'editor', 'viewer'], default: 'viewer' },
    token: String,
    expiresAt: Date,
    invitedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  }],
  subscription: {
    plan: { type: String, enum: ['team', 'enterprise'], default: 'team' },
    maxMembers: { type: Number, default: 10 },
    stripeSubscriptionId: String,
  },
  isActive: { type: Boolean, default: true },
}, { timestamps: true });

teamSchema.index({ owner: 1 });
teamSchema.index({ 'members.user': 1 });

// ── Payment / Invoice ─────────────────────────────────────────────────────────
const paymentSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', default: null },
  provider: { type: String, enum: ['stripe', 'paypal'], required: true },
  type: { type: String, enum: ['subscription', 'one_time'], default: 'subscription' },
  status: { type: String, enum: ['pending', 'succeeded', 'failed', 'refunded', 'cancelled'], default: 'pending' },
  amount: { type: Number, required: true }, // in cents
  currency: { type: String, default: 'usd' },
  plan: { type: String, enum: ['pro', 'team', 'enterprise'] },
  description: String,
  stripePaymentIntentId: String,
  stripeInvoiceId: String,
  stripeSessionId: String,
  paypalOrderId: String,
  paypalCaptureId: String,
  receiptUrl: String,
  invoicePdf: String,
  refundedAt: Date,
  refundAmount: Number,
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
}, { timestamps: true });

paymentSchema.index({ user: 1, createdAt: -1 });
paymentSchema.index({ stripePaymentIntentId: 1 });
paymentSchema.index({ paypalOrderId: 1 });

// ── Audit Log ─────────────────────────────────────────────────────────────────
const auditLogSchema = new mongoose.Schema({
  actor: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  actorEmail: String,
  action: { type: String, required: true }, // e.g. 'user.suspend', 'board.delete'
  targetType: { type: String, enum: ['user', 'board', 'note', 'team', 'payment', 'system'] },
  targetId: mongoose.Schema.Types.ObjectId,
  targetMeta: { type: mongoose.Schema.Types.Mixed, default: {} },
  ipAddress: String,
  userAgent: String,
  result: { type: String, enum: ['success', 'failure'], default: 'success' },
  details: String,
}, { timestamps: true });

auditLogSchema.index({ actor: 1, createdAt: -1 });
auditLogSchema.index({ action: 1 });
auditLogSchema.index({ createdAt: -1 });

// ── Notification ──────────────────────────────────────────────────────────────
const notificationSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  type: {
    type: String,
    enum: ['board_invite', 'board_shared', 'team_invite', 'comment', 'mention', 'payment', 'system'],
    required: true,
  },
  title: { type: String, required: true },
  message: { type: String, required: true },
  link: String,
  isRead: { type: Boolean, default: false },
  metadata: { type: mongoose.Schema.Types.Mixed, default: {} },
}, { timestamps: true });

notificationSchema.index({ user: 1, isRead: 1, createdAt: -1 });

module.exports = {
  Team: mongoose.model('Team', teamSchema),
  Payment: mongoose.model('Payment', paymentSchema),
  AuditLog: mongoose.model('AuditLog', auditLogSchema),
  Notification: mongoose.model('Notification', notificationSchema),
};
