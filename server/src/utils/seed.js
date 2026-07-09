require('dotenv').config({ path: '../../.env' });
const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const Board = require('../models/Board');
const logger = require('../config/logger');

const seed = async () => {
  await mongoose.connect(process.env.MONGO_URI);
  logger.info('Connected to MongoDB for seeding...');

  // Clear existing data in dev only
  if (process.env.NODE_ENV !== 'production') {
    await User.deleteMany({});
    await Board.deleteMany({});
    logger.info('Cleared existing seed data');
  }

  // ── Admin user ──────────────────────────────────────────────────────────────
  const admin = await User.create({
    name: 'Admin User',
    email: process.env.ADMIN_EMAIL || 'admin@collabboard.app',
    password: process.env.ADMIN_PASSWORD || 'Admin@123456',
    role: 'admin',
    isEmailVerified: true,
    subscription: { plan: 'team', status: 'active' },
  });
  logger.info(`Admin created: ${admin.email}`);

  // ── Demo user ───────────────────────────────────────────────────────────────
  const demo = await User.create({
    name: 'Demo User',
    email: 'demo@collabboard.app',
    password: 'Demo@123456',
    role: 'user',
    isEmailVerified: true,
    subscription: { plan: 'pro', status: 'active' },
  });

  // ── Sample boards ───────────────────────────────────────────────────────────
  const boardTitles = ['Product Roadmap Q4', 'Marketing Brainstorm', 'System Architecture', 'Sprint Retrospective', 'UI Wireframes'];
  for (const title of boardTitles) {
    await Board.create({
      title,
      owner: demo._id,
      isPublic: Math.random() > 0.5,
      tags: ['demo'],
      canvasData: { objects: [], background: '#fafafa' },
    });
  }

  // ── Template boards ─────────────────────────────────────────────────────────
  const templates = [
    { title: 'Kanban Board', templateCategory: 'planning' },
    { title: 'Mind Map', templateCategory: 'planning' },
    { title: 'User Story Map', templateCategory: 'business' },
    { title: 'Wireframe Kit', templateCategory: 'design' },
    { title: 'SWOT Analysis', templateCategory: 'business' },
    { title: 'Retrospective Board', templateCategory: 'business' },
    { title: 'ERD Diagram', templateCategory: 'education' },
    { title: 'Flowchart Template', templateCategory: 'planning' },
  ];
  for (const t of templates) {
    await Board.create({ ...t, owner: admin._id, isTemplate: true, isPublic: true, canvasData: { objects: [], background: '#fafafa' } });
  }

  logger.info(`✅ Seed complete:
  - Admin: ${admin.email} / ${process.env.ADMIN_PASSWORD || 'Admin@123456'}
  - Demo:  demo@collabboard.app / Demo@123456
  - ${boardTitles.length} sample boards
  - ${templates.length} templates`);

  process.exit(0);
};

seed().catch(err => {
  logger.error('Seed failed:', err);
  process.exit(1);
});
