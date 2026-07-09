const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { AuditLog } = require('../models');

/**
 * Verify JWT access token from Authorization header or cookie.
 * Attaches req.user on success.
 */
const protect = async (req, res, next) => {
  try {
    let token;

    if (req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies?.accessToken) {
      token = req.cookies.accessToken;
    }

    if (!token) {
      return res.status(401).json({ error: 'Not authenticated. Please log in.' });
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return res.status(401).json({ error: 'User no longer exists.' });
    }
    if (!user.isActive || user.isSuspended) {
      return res.status(403).json({ error: 'Account is suspended or inactive.' });
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return res.status(401).json({ error: 'Token expired. Please refresh.' });
    }
    return res.status(401).json({ error: 'Invalid token.' });
  }
};

/**
 * Require admin role. Must be used AFTER protect middleware.
 */
const adminOnly = (req, res, next) => {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ error: 'Admin access required.' });
  }
  next();
};

/**
 * Optional auth — attaches user if token present, continues if not.
 */
const optionalAuth = async (req, res, next) => {
  try {
    let token;
    if (req.headers.authorization?.startsWith('Bearer ')) {
      token = req.headers.authorization.split(' ')[1];
    } else if (req.cookies?.accessToken) {
      token = req.cookies.accessToken;
    }
    if (token) {
      const decoded = jwt.verify(token, process.env.JWT_SECRET);
      req.user = await User.findById(decoded.id).select('-password');
    }
  } catch { /* ignore */ }
  next();
};

/**
 * Audit logger middleware — log admin actions.
 */
const auditLog = (action, targetType) => async (req, res, next) => {
  const originalJson = res.json.bind(res);
  res.json = async (data) => {
    if (res.statusCode < 400) {
      await AuditLog.create({
        actor: req.user?._id,
        actorEmail: req.user?.email,
        action,
        targetType,
        targetId: req.params.id || data?._id,
        targetMeta: { body: req.body },
        ipAddress: req.ip,
        userAgent: req.get('User-Agent'),
        result: 'success',
      }).catch(() => {});
    }
    return originalJson(data);
  };
  next();
};

/**
 * Require email verification.
 */
const requireEmailVerified = (req, res, next) => {
  if (!req.user?.isEmailVerified) {
    return res.status(403).json({ error: 'Please verify your email address to continue.' });
  }
  next();
};

/**
 * Generate JWT tokens.
 */
const generateTokens = (userId) => {
  const accessToken = jwt.sign({ id: userId }, process.env.JWT_SECRET, {
    expiresIn: process.env.JWT_EXPIRES_IN || '15m',
  });
  const refreshToken = jwt.sign({ id: userId }, process.env.REFRESH_TOKEN_SECRET, {
    expiresIn: process.env.REFRESH_TOKEN_EXPIRES_IN || '7d',
  });
  return { accessToken, refreshToken };
};

/**
 * Set auth cookies (httpOnly, secure in production).
 */
const setAuthCookies = (res, { accessToken, refreshToken }) => {
  const isProd = process.env.NODE_ENV === 'production';
  res.cookie('accessToken', accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'strict' : 'lax',
    maxAge: 15 * 60 * 1000, // 15 min
  });
  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: isProd ? 'strict' : 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
  });
};

/**
 * Clear auth cookies on logout.
 */
const clearAuthCookies = (res) => {
  res.clearCookie('accessToken');
  res.clearCookie('refreshToken');
};

module.exports = {
  protect,
  adminOnly,
  optionalAuth,
  auditLog,
  requireEmailVerified,
  generateTokens,
  setAuthCookies,
  clearAuthCookies,
};
