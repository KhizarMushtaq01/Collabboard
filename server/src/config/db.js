const mongoose = require('mongoose');
const logger = require('./logger');

const connectDB = async () => {
  if (!process.env.MONGO_URI) {
    logger.warn('MONGO_URI not set; skipping MongoDB connection (running in degraded mode).');
    return;
  }

  try {
    const conn = await mongoose.connect(process.env.MONGO_URI, {
      maxPoolSize: 10,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    });
    logger.info(`✅ MongoDB connected: ${conn.connection.host}`);

    mongoose.connection.on('error', (err) => {
      logger.error(`MongoDB error: ${err.message}`);
    });

    mongoose.connection.on('disconnected', () => {
      logger.warn('MongoDB disconnected. Attempting reconnect...');
    });

  } catch (err) {
    logger.error(`MongoDB connection failed: ${err.message}`);
    // Do not exit the process to allow local development without DB configured.
  }
};

module.exports = connectDB;
