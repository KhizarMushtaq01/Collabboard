// ── notes.js ──────────────────────────────────────────────────────────────────
const express = require('express');
const noteRouter = express.Router();
const { body } = require('express-validator');
const Note = require('../models/Note');
const { protect } = require('../middleware/auth');
const { validate } = require('../middleware/validate');

noteRouter.post('/', protect, [
  body('title').optional().trim().isLength({ max: 300 }),
  body('content').optional(),
  body('folder').optional().trim().isLength({ max: 100 }),
  body('tags').optional().isArray(),
], validate, async (req, res) => {
  const note = await Note.create({ ...req.body, owner: req.user._id });
  res.status(201).json(note);
});

noteRouter.get('/', protect, async (req, res) => {
  const { search, folder, tag, page = 1, limit = 20 } = req.query;
  const filter = { owner: req.user._id, deletedAt: null };
  if (folder) filter.folder = folder;
  if (tag) filter.tags = tag;
  if (search) filter.$text = { $search: search };

  const total = await Note.countDocuments(filter);
  const notes = await Note.find(filter)
    .sort({ isPinned: -1, updatedAt: -1 })
    .skip((Number(page) - 1) * Number(limit))
    .limit(Number(limit));
  res.json({ notes, total });
});

noteRouter.get('/:id', protect, async (req, res) => {
  const note = await Note.findOne({ _id: req.params.id, deletedAt: null });
  if (!note) return res.status(404).json({ error: 'Note not found.' });
  const isOwner = note.owner.toString() === req.user._id.toString();
  const isCollab = note.collaborators?.some(c => c.user.toString() === req.user._id.toString());
  if (!isOwner && !isCollab && !note.isPublic) return res.status(403).json({ error: 'Access denied.' });
  res.json(note);
});

noteRouter.patch('/:id', protect, async (req, res) => {
  const note = await Note.findById(req.params.id);
  if (!note || note.deletedAt) return res.status(404).json({ error: 'Note not found.' });
  if (note.owner.toString() !== req.user._id.toString()) return res.status(403).json({ error: 'Unauthorized.' });
  Object.assign(note, req.body);
  note.lastEditedBy = req.user._id;
  if (req.body.content) note.wordCount = req.body.content.split(/\s+/).filter(Boolean).length;
  await note.save();
  res.json(note);
});

noteRouter.delete('/:id', protect, async (req, res) => {
  const note = await Note.findById(req.params.id);
  if (!note) return res.status(404).json({ error: 'Note not found.' });
  if (note.owner.toString() !== req.user._id.toString()) return res.status(403).json({ error: 'Unauthorized.' });
  note.deletedAt = new Date();
  await note.save();
  res.json({ message: 'Note deleted.' });
});

module.exports.noteRouter = noteRouter;

// ── users.js ──────────────────────────────────────────────────────────────────
const userRouter = express.Router();
const User = require('../models/User');
const multer = require('multer');
const path = require('path');

const storage = multer.diskStorage({
  destination: 'uploads/avatars/',
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname);
    cb(null, `${req.user._id}_${Date.now()}${ext}`);
  },
});
const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
    cb(allowed.includes(file.mimetype) ? null : new Error('Invalid file type'), allowed.includes(file.mimetype));
  },
});

userRouter.get('/me', protect, (req, res) => {
  res.json({ user: req.user });
});

userRouter.patch('/me', protect, [
  body('name').optional().trim().isLength({ max: 100 }),
  body('bio').optional().trim().isLength({ max: 500 }),
  body('timezone').optional().trim(),
], validate, async (req, res) => {
  const { name, bio, timezone, notifications } = req.body;
  const updates = {};
  if (name) updates.name = name;
  if (bio !== undefined) updates.bio = bio;
  if (timezone) updates.timezone = timezone;
  if (notifications) updates.notifications = notifications;

  const user = await User.findByIdAndUpdate(req.user._id, updates, { new: true });
  res.json({ user: user.toPublicJSON() });
});

userRouter.post('/me/avatar', protect, upload.single('avatar'), async (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'No file uploaded.' });
  const avatarUrl = `/uploads/avatars/${req.file.filename}`;
  const user = await User.findByIdAndUpdate(req.user._id, { avatar: avatarUrl }, { new: true });
  res.json({ avatar: avatarUrl });
});

userRouter.post('/me/change-password', protect, [
  body('currentPassword').notEmpty(),
  body('newPassword').isLength({ min: 8 }).matches(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)/),
], validate, async (req, res) => {
  const user = await User.findById(req.user._id).select('+password');
  const isMatch = await user.comparePassword(req.body.currentPassword);
  if (!isMatch) return res.status(401).json({ error: 'Current password is incorrect.' });
  user.password = req.body.newPassword;
  await user.save();
  res.json({ message: 'Password updated successfully.' });
});

userRouter.delete('/me', protect, async (req, res) => {
  const user = await User.findByIdAndUpdate(req.user._id, { deletedAt: new Date(), isActive: false });
  const emailService = require('../services/email');
  await emailService.sendAccountDeletionEmail(user);
  res.json({ message: 'Account scheduled for deletion.' });
});

const { protect: p2, validate: v2 } = require('../middleware/auth');
module.exports.userRouter = userRouter;

// ── teams.js ──────────────────────────────────────────────────────────────────
const teamRouter = express.Router();
const { Team } = require('../models');
const crypto = require('crypto');
const emailSvc = require('../services/email');

teamRouter.post('/', protect, [
  body('name').trim().notEmpty().isLength({ max: 100 }),
], validate, async (req, res) => {
  const team = await Team.create({
    name: req.body.name,
    description: req.body.description,
    owner: req.user._id,
    members: [{ user: req.user._id, role: 'owner' }],
  });
  res.status(201).json(team);
});

teamRouter.get('/', protect, async (req, res) => {
  const teams = await Team.find({ 'members.user': req.user._id, isActive: true })
    .populate('members.user', 'name avatar email');
  res.json({ teams });
});

teamRouter.get('/:id', protect, async (req, res) => {
  const team = await Team.findById(req.params.id).populate('members.user', 'name avatar email');
  if (!team) return res.status(404).json({ error: 'Team not found.' });
  res.json(team);
});

teamRouter.post('/:id/invite', protect, [
  body('email').isEmail().normalizeEmail(),
  body('role').isIn(['admin', 'editor', 'viewer']),
], validate, async (req, res) => {
  const team = await Team.findById(req.params.id);
  if (!team) return res.status(404).json({ error: 'Team not found.' });

  const inviteToken = crypto.randomBytes(32).toString('hex');
  team.pendingInvites.push({
    email: req.body.email,
    role: req.body.role,
    token: inviteToken,
    expiresAt: new Date(Date.now() + 7 * 24 * 60 * 60 * 1000),
    invitedBy: req.user._id,
  });
  await team.save();

  await emailSvc.sendTeamInviteEmail({
    email: req.body.email,
    inviterName: req.user.name,
    teamName: team.name,
    inviteToken,
    role: req.body.role,
  });

  res.json({ message: 'Invitation sent.' });
});

teamRouter.patch('/:id/members/:userId', protect, async (req, res) => {
  const team = await Team.findById(req.params.id);
  if (!team) return res.status(404).json({ error: 'Team not found.' });
  const member = team.members.find(m => m.user.toString() === req.params.userId);
  if (!member) return res.status(404).json({ error: 'Member not found.' });
  member.role = req.body.role;
  await team.save();
  res.json({ message: 'Role updated.' });
});

teamRouter.delete('/:id/members/:userId', protect, async (req, res) => {
  const team = await Team.findById(req.params.id);
  if (!team) return res.status(404).json({ error: 'Team not found.' });
  team.members = team.members.filter(m => m.user.toString() !== req.params.userId);
  await team.save();
  res.json({ message: 'Member removed.' });
});

module.exports.teamRouter = teamRouter;
