const express = require('express');
const router = express.Router();
const { body, query } = require('express-validator');
const mongoose = require('mongoose');

const Board = require('../models/Board');
const { protect, optionalAuth, requireEmailVerified } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

// ── Create Board ──────────────────────────────────────────────────────────────
router.post('/', protect, requireEmailVerified, [
  body('title').optional().trim().isLength({ max: 200 }),
  body('description').optional().trim().isLength({ max: 1000 }),
  body('isPublic').optional().isBoolean(),
], validate, async (req, res) => {
  const board = await Board.create({
    title: req.body.title || 'Untitled Board',
    description: req.body.description,
    owner: req.user._id,
    isPublic: req.body.isPublic || false,
    tags: req.body.tags || [],
    team: req.body.teamId || null,
  });

  if (board.isPublic) board.generateShareToken();
  await board.save();

  res.status(201).json(board);
});

// ── Get All Boards (owned + collaborated) ─────────────────────────────────────
router.get('/', protect, async (req, res) => {
  const { search, sort = 'updatedAt', order = 'desc', page = 1, limit = 20, starred } = req.query;
  const userId = req.user._id;

  const filter = {
    deletedAt: null,
    $or: [{ owner: userId }, { 'collaborators.user': userId }],
  };

  if (search) {
    filter.$and = [{ title: { $regex: search, $options: 'i' } }];
  }
  if (starred === 'true') {
    filter.starred = userId;
  }

  const total = await Board.countDocuments(filter);
  const boards = await Board.find(filter)
    .populate('owner', 'name avatar email')
    .populate('lastEditedBy', 'name avatar')
    .sort({ [sort]: order === 'desc' ? -1 : 1 })
    .skip((Number(page) - 1) * Number(limit))
    .limit(Number(limit));

  res.json({ boards, total, page: Number(page), totalPages: Math.ceil(total / Number(limit)) });
});

// ── Get Single Board ──────────────────────────────────────────────────────────
router.get('/:id', protect, async (req, res) => {
  const board = await Board.findById(req.params.id)
    .populate('owner', 'name avatar email')
    .populate('collaborators.user', 'name avatar email')
    .populate('lastEditedBy', 'name avatar');

  if (!board || board.deletedAt) return res.status(404).json({ error: 'Board not found.' });

  const role = board.getUserRole(req.user._id);
  if (!role && !board.isPublic) return res.status(403).json({ error: 'Access denied.' });

  board.viewCount += 1;
  await board.save();

  res.json({ board, userRole: role });
});

// ── Update Board ──────────────────────────────────────────────────────────────
router.patch('/:id', protect, [
  body('title').optional().trim().isLength({ max: 200 }),
  body('description').optional().trim().isLength({ max: 1000 }),
], validate, async (req, res) => {
  const board = await Board.findById(req.params.id);
  if (!board || board.deletedAt) return res.status(404).json({ error: 'Board not found.' });
  if (!board.canEdit(req.user._id)) return res.status(403).json({ error: 'Edit access required.' });

  const { title, description, isPublic, tags } = req.body;
  if (title !== undefined) board.title = title;
  if (description !== undefined) board.description = description;
  if (typeof isPublic === 'boolean') {
    board.isPublic = isPublic;
    if (isPublic && !board.shareToken) board.generateShareToken();
  }
  if (tags) board.tags = tags;

  board.lastEditedBy = req.user._id;
  board.lastEditedAt = new Date();
  board.editCount += 1;
  await board.save();

  res.json(board);
});

// ── Save Canvas Data ──────────────────────────────────────────────────────────
router.put('/:id/canvas', protect, async (req, res) => {
  const board = await Board.findById(req.params.id);
  if (!board || board.deletedAt) return res.status(404).json({ error: 'Board not found.' });
  if (!board.canEdit(req.user._id)) return res.status(403).json({ error: 'Edit access required.' });

  board.canvasData = req.body.canvasData;
  board.canvasVersion += 1;
  board.lastEditedBy = req.user._id;
  board.lastEditedAt = new Date();
  await board.save();

  res.json({ canvasVersion: board.canvasVersion });
});

// ── Delete Board (soft) ───────────────────────────────────────────────────────
router.delete('/:id', protect, async (req, res) => {
  const board = await Board.findById(req.params.id);
  if (!board || board.deletedAt) return res.status(404).json({ error: 'Board not found.' });

  const role = board.getUserRole(req.user._id);
  if (!['owner', 'admin'].includes(role)) return res.status(403).json({ error: 'Insufficient permissions.' });

  board.deletedAt = new Date();
  await board.save();
  res.json({ message: 'Board deleted.' });
});

// ── Add Collaborator ──────────────────────────────────────────────────────────
router.post('/:id/collaborators', protect, [
  body('userId').notEmpty().isMongoId(),
  body('role').isIn(['admin', 'editor', 'viewer']),
], validate, async (req, res) => {
  const board = await Board.findById(req.params.id);
  if (!board) return res.status(404).json({ error: 'Board not found.' });

  const role = board.getUserRole(req.user._id);
  if (!['owner', 'admin'].includes(role)) return res.status(403).json({ error: 'Insufficient permissions.' });

  const existing = board.collaborators.find(c => c.user.toString() === req.body.userId);
  if (existing) return res.status(409).json({ error: 'User is already a collaborator.' });

  board.collaborators.push({
    user: req.body.userId,
    role: req.body.role,
    addedBy: req.user._id,
  });
  await board.save();
  res.json({ message: 'Collaborator added.' });
});

// ── Remove Collaborator ───────────────────────────────────────────────────────
router.delete('/:id/collaborators/:userId', protect, async (req, res) => {
  const board = await Board.findById(req.params.id);
  if (!board) return res.status(404).json({ error: 'Board not found.' });

  const role = board.getUserRole(req.user._id);
  const isSelf = req.params.userId === req.user._id.toString();
  if (!['owner', 'admin'].includes(role) && !isSelf) {
    return res.status(403).json({ error: 'Insufficient permissions.' });
  }

  board.collaborators = board.collaborators.filter(c => c.user.toString() !== req.params.userId);
  await board.save();
  res.json({ message: 'Collaborator removed.' });
});

// ── Generate Share Token ──────────────────────────────────────────────────────
router.post('/:id/share', protect, async (req, res) => {
  const board = await Board.findById(req.params.id);
  if (!board) return res.status(404).json({ error: 'Board not found.' });
  if (board.getUserRole(req.user._id) !== 'owner') return res.status(403).json({ error: 'Owner access required.' });

  const token = board.generateShareToken();
  board.isPublic = true;
  board.guestAccessEnabled = req.body.guestAccess || false;
  if (req.body.expiresIn) {
    board.guestAccessExpires = new Date(Date.now() + req.body.expiresIn * 60 * 60 * 1000);
  }
  await board.save();
  res.json({ shareToken: token, shareUrl: `${process.env.CLIENT_URL}/board/public/${token}` });
});

// ── Star / Unstar Board ───────────────────────────────────────────────────────
router.post('/:id/star', protect, async (req, res) => {
  const board = await Board.findById(req.params.id);
  if (!board) return res.status(404).json({ error: 'Board not found.' });

  const isStarred = board.starred.includes(req.user._id);
  if (isStarred) {
    board.starred.pull(req.user._id);
  } else {
    board.starred.push(req.user._id);
  }
  await board.save();
  res.json({ starred: !isStarred });
});

// ── Public board (no auth) ────────────────────────────────────────────────────
router.get('/public/:shareToken', optionalAuth, async (req, res) => {
  const board = await Board.findOne({ shareToken: req.params.shareToken, deletedAt: null })
    .populate('owner', 'name avatar')
    .populate('collaborators.user', 'name avatar');

  if (!board) return res.status(404).json({ error: 'Board not found or no longer public.' });

  // Check guest expiry
  if (board.guestAccessExpires && board.guestAccessExpires < new Date()) {
    return res.status(410).json({ error: 'Guest access link has expired.' });
  }

  res.json({ board });
});

// ── Templates ─────────────────────────────────────────────────────────────────
router.get('/templates/all', protect, async (req, res) => {
  const templates = await Board.find({ isTemplate: true, deletedAt: null })
    .populate('owner', 'name avatar')
    .sort({ viewCount: -1 })
    .limit(50);
  res.json({ templates });
});

// Fork (create from template)
router.post('/:id/fork', protect, async (req, res) => {
  const source = await Board.findById(req.params.id);
  if (!source || source.deletedAt) return res.status(404).json({ error: 'Template not found.' });

  const forked = await Board.create({
    title: req.body.title || `Copy of ${source.title}`,
    owner: req.user._id,
    canvasData: source.canvasData,
    forkedFrom: source._id,
    tags: source.tags,
  });

  source.viewCount += 1;
  await source.save();

  res.status(201).json(forked);
});

module.exports = router;
