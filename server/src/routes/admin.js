const express = require('express');
const router = express.Router();
const { protect, adminOnly, auditLog } = require('../middleware/auth');
const User = require('../models/User');
const Board = require('../models/Board');
const { Payment, AuditLog, Notification } = require('../models');

// All admin routes require auth + admin role
router.use(protect, adminOnly);

// ── Dashboard Overview ────────────────────────────────────────────────────────
router.get('/overview', async (req, res) => {
  const [totalUsers, totalBoards, totalRevenue, recentSignups, activeToday] = await Promise.all([
    User.countDocuments({ deletedAt: null }),
    Board.countDocuments({ deletedAt: null }),
    Payment.aggregate([
      { $match: { status: 'succeeded' } },
      { $group: { _id: null, total: { $sum: '$amount' } } },
    ]),
    User.countDocuments({ createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) } }),
    User.countDocuments({ lastLogin: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) } }),
  ]);

  res.json({
    totalUsers,
    totalBoards,
    totalRevenue: totalRevenue[0]?.total || 0,
    recentSignups,
    activeToday,
  });
});

// ── Users List ────────────────────────────────────────────────────────────────
router.get('/users', async (req, res) => {
  const { search, role, status, plan, page = 1, limit = 20, sort = 'createdAt', order = 'desc' } = req.query;
  const filter = { deletedAt: null };

  if (search) filter.$or = [
    { name: { $regex: search, $options: 'i' } },
    { email: { $regex: search, $options: 'i' } },
  ];
  if (role) filter.role = role;
  if (status === 'suspended') filter.isSuspended = true;
  if (status === 'inactive') filter.isActive = false;
  if (plan) filter['subscription.plan'] = plan;

  const total = await User.countDocuments(filter);
  const users = await User.find(filter)
    .select('-password -twoFactorSecret')
    .sort({ [sort]: order === 'desc' ? -1 : 1 })
    .skip((Number(page) - 1) * Number(limit))
    .limit(Number(limit));

  res.json({ users, total, page: Number(page), totalPages: Math.ceil(total / Number(limit)) });
});

// ── Get Single User (admin) ───────────────────────────────────────────────────
router.get('/users/:id', async (req, res) => {
  const user = await User.findById(req.params.id).select('-password -twoFactorSecret');
  if (!user) return res.status(404).json({ error: 'User not found.' });

  const boards = await Board.countDocuments({ owner: user._id });
  const payments = await Payment.find({ user: user._id }).sort({ createdAt: -1 }).limit(10);

  res.json({ user, stats: { boards }, recentPayments: payments });
});

// ── Update User (admin) ───────────────────────────────────────────────────────
router.patch('/users/:id', auditLog('user.update', 'user'), async (req, res) => {
  const { role, isSuspended, suspendedReason, isActive, subscription } = req.body;
  const updates = {};
  if (role) updates.role = role;
  if (typeof isSuspended === 'boolean') updates.isSuspended = isSuspended;
  if (suspendedReason) updates.suspendedReason = suspendedReason;
  if (typeof isActive === 'boolean') updates.isActive = isActive;
  if (subscription) updates.subscription = subscription;

  const user = await User.findByIdAndUpdate(req.params.id, updates, { new: true }).select('-password');
  if (!user) return res.status(404).json({ error: 'User not found.' });
  res.json(user);
});

// ── Delete User (soft) ────────────────────────────────────────────────────────
router.delete('/users/:id', auditLog('user.delete', 'user'), async (req, res) => {
  const user = await User.findByIdAndUpdate(
    req.params.id,
    { deletedAt: new Date(), isActive: false },
    { new: true }
  );
  if (!user) return res.status(404).json({ error: 'User not found.' });
  res.json({ message: 'User deleted.' });
});

// ── Boards List (admin) ───────────────────────────────────────────────────────
router.get('/boards', async (req, res) => {
  const { search, page = 1, limit = 20 } = req.query;
  const filter = { deletedAt: null };
  if (search) filter.title = { $regex: search, $options: 'i' };

  const total = await Board.countDocuments(filter);
  const boards = await Board.find(filter)
    .populate('owner', 'name email avatar')
    .sort({ updatedAt: -1 })
    .skip((Number(page) - 1) * Number(limit))
    .limit(Number(limit));

  res.json({ boards, total, page: Number(page), totalPages: Math.ceil(total / Number(limit)) });
});

// ── Delete Board (admin) ──────────────────────────────────────────────────────
router.delete('/boards/:id', auditLog('board.delete', 'board'), async (req, res) => {
  await Board.findByIdAndUpdate(req.params.id, { deletedAt: new Date() });
  res.json({ message: 'Board deleted.' });
});

// ── Payments / Subscriptions ──────────────────────────────────────────────────
router.get('/subscriptions', async (req, res) => {
  const { plan, status, page = 1, limit = 20 } = req.query;
  const filter = {};
  if (plan) filter['subscription.plan'] = plan;
  if (status) filter['subscription.status'] = status;

  const users = await User.find(filter)
    .select('name email subscription createdAt')
    .sort({ 'subscription.currentPeriodEnd': -1 })
    .skip((Number(page) - 1) * Number(limit))
    .limit(Number(limit));

  const total = await User.countDocuments(filter);
  res.json({ subscriptions: users, total, page: Number(page) });
});

router.get('/payments', async (req, res) => {
  const { page = 1, limit = 20 } = req.query;
  const total = await Payment.countDocuments();
  const payments = await Payment.find()
    .populate('user', 'name email')
    .sort({ createdAt: -1 })
    .skip((Number(page) - 1) * Number(limit))
    .limit(Number(limit));
  res.json({ payments, total, page: Number(page) });
});

// ── Analytics ─────────────────────────────────────────────────────────────────
router.get('/analytics', async (req, res) => {
  const last30Days = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [signupsByDay, revenueByDay, planDistribution] = await Promise.all([
    User.aggregate([
      { $match: { createdAt: { $gte: last30Days } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, count: { $sum: 1 } } },
      { $sort: { _id: 1 } },
    ]),
    Payment.aggregate([
      { $match: { status: 'succeeded', createdAt: { $gte: last30Days } } },
      { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt' } }, total: { $sum: '$amount' } } },
      { $sort: { _id: 1 } },
    ]),
    User.aggregate([
      { $group: { _id: '$subscription.plan', count: { $sum: 1 } } },
    ]),
  ]);

  res.json({ signupsByDay, revenueByDay, planDistribution });
});

// ── Audit Log ─────────────────────────────────────────────────────────────────
router.get('/audit-log', async (req, res) => {
  const { page = 1, limit = 50, action } = req.query;
  const filter = action ? { action } : {};
  const total = await AuditLog.countDocuments(filter);
  const logs = await AuditLog.find(filter)
    .populate('actor', 'name email')
    .sort({ createdAt: -1 })
    .skip((Number(page) - 1) * Number(limit))
    .limit(Number(limit));
  res.json({ logs, total, page: Number(page) });
});

module.exports = router;
