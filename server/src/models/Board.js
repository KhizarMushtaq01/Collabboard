const mongoose = require('mongoose');
const { v4: uuidv4 } = require('uuid');

const collaboratorSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  role: { type: String, enum: ['owner', 'admin', 'editor', 'viewer'], default: 'viewer' },
  addedAt: { type: Date, default: Date.now },
  addedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
}, { _id: false });

const boardSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Board title is required'],
    trim: true,
    maxlength: [200, 'Title cannot exceed 200 characters'],
    default: 'Untitled Board',
  },
  description: { type: String, maxlength: 1000, default: '' },
  thumbnail: { type: String, default: null },

  owner: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },

  collaborators: [collaboratorSchema],

  // Canvas state (stored as JSON — delta updates via Socket.io)
  canvasData: { type: mongoose.Schema.Types.Mixed, default: {} },
  canvasVersion: { type: Number, default: 0 },

  // Sharing
  isPublic: { type: Boolean, default: false },
  shareToken: { type: String, unique: true, sparse: true },
  guestAccessEnabled: { type: Boolean, default: false },
  guestAccessExpires: { type: Date, default: null },

  // Template
  isTemplate: { type: Boolean, default: false },
  templateCategory: { type: String, enum: ['business', 'education', 'design', 'planning', 'other'], default: 'other' },
  forkedFrom: { type: mongoose.Schema.Types.ObjectId, ref: 'Board', default: null },

  // Metadata
  tags: [{ type: String, maxlength: 50 }],
  starred: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],

  // Team association
  team: { type: mongoose.Schema.Types.ObjectId, ref: 'Team', default: null },

  // Stats
  viewCount: { type: Number, default: 0 },
  editCount: { type: Number, default: 0 },
  lastEditedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null },
  lastEditedAt: { type: Date, default: null },

  // Size tracking
  sizeBytes: { type: Number, default: 0 },

  // Soft delete
  deletedAt: { type: Date, default: null },
  archivedAt: { type: Date, default: null },

}, { timestamps: true });

// ── Indexes ───────────────────────────────────────────────────────────────────
boardSchema.index({ owner: 1, createdAt: -1 });
boardSchema.index({ shareToken: 1 });
boardSchema.index({ 'collaborators.user': 1 });
boardSchema.index({ isTemplate: 1 });
boardSchema.index({ team: 1 });

// ── Pre-save: Generate share token ───────────────────────────────────────────
boardSchema.pre('save', function (next) {
  if (this.isPublic && !this.shareToken) {
    this.shareToken = uuidv4().replace(/-/g, '');
  }
  next();
});

// ── Methods ───────────────────────────────────────────────────────────────────
boardSchema.methods.generateShareToken = function () {
  this.shareToken = uuidv4().replace(/-/g, '');
  return this.shareToken;
};

boardSchema.methods.getUserRole = function (userId) {
  if (this.owner.toString() === userId.toString()) return 'owner';
  const collab = this.collaborators.find(c => c.user.toString() === userId.toString());
  return collab ? collab.role : null;
};

boardSchema.methods.canEdit = function (userId) {
  const role = this.getUserRole(userId);
  return ['owner', 'admin', 'editor'].includes(role);
};

module.exports = mongoose.model('Board', boardSchema);
