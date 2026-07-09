const mongoose = require('mongoose');

const noteSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Note title is required'],
    trim: true,
    maxlength: [300, 'Title cannot exceed 300 characters'],
    default: 'Untitled Note',
  },
  content: { type: String, default: '' }, // Markdown or HTML
  contentType: { type: String, enum: ['markdown', 'html'], default: 'markdown' },

  owner: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  collaborators: [{
    user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
    role: { type: String, enum: ['editor', 'viewer'], default: 'viewer' },
  }],

  // Organization
  folder: { type: String, maxlength: 100, default: 'Uncategorized' },
  tags: [{ type: String, maxlength: 50 }],
  color: { type: String, default: null }, // hex color for note card

  // Sharing
  isPublic: { type: Boolean, default: false },
  shareToken: { type: String, unique: true, sparse: true },

  // Pinned
  isPinned: { type: Boolean, default: false },

  // Metadata
  wordCount: { type: Number, default: 0 },
  lastEditedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },

  // Soft delete
  deletedAt: { type: Date, default: null },
  archivedAt: { type: Date, default: null },

}, { timestamps: true });

noteSchema.index({ owner: 1, createdAt: -1 });
noteSchema.index({ tags: 1 });
noteSchema.index({ folder: 1, owner: 1 });
noteSchema.index({ '$**': 'text' }); // Full-text search

module.exports = mongoose.model('Note', noteSchema);
