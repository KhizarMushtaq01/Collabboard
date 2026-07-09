const passport = require('passport');
const GoogleStrategy = require('passport-google-oauth20').Strategy;
const FacebookStrategy = require('passport-facebook').Strategy;
const TwitterStrategy = require('passport-twitter').Strategy;
const LocalStrategy = require('passport-local').Strategy;
const bcrypt = require('bcryptjs');
const User = require('../models/User');
const logger = require('./logger');

// ── Serialize / Deserialize ───────────────────────────────────────────────────
passport.serializeUser((user, done) => done(null, user.id));

passport.deserializeUser(async (id, done) => {
  try {
    const user = await User.findById(id).select('-password');
    done(null, user);
  } catch (err) {
    done(err, null);
  }
});

// ── Local Strategy ────────────────────────────────────────────────────────────
passport.use(new LocalStrategy(
  { usernameField: 'email', passwordField: 'password' },
  async (email, password, done) => {
    try {
      const user = await User.findOne({ email: email.toLowerCase() }).select('+password +loginAttempts +lockUntil');
      if (!user) return done(null, false, { message: 'Invalid credentials' });

      // Check account lock
      if (user.lockUntil && user.lockUntil > Date.now()) {
        const minutesLeft = Math.ceil((user.lockUntil - Date.now()) / 60000);
        return done(null, false, { message: `Account locked. Try again in ${minutesLeft} minute(s).` });
      }

      const isMatch = await bcrypt.compare(password, user.password);
      if (!isMatch) {
        user.loginAttempts = (user.loginAttempts || 0) + 1;
        if (user.loginAttempts >= 5) {
          user.lockUntil = Date.now() + 15 * 60 * 1000; // 15 min lock
          user.loginAttempts = 0;
        }
        await user.save();
        return done(null, false, { message: 'Invalid credentials' });
      }

      // Reset on success
      user.loginAttempts = 0;
      user.lockUntil = undefined;
      await user.save();

      return done(null, user);
    } catch (err) {
      return done(err);
    }
  }
));

// ── Google Strategy ───────────────────────────────────────────────────────────
if (process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET && process.env.GOOGLE_CALLBACK_URL) {
  passport.use(new GoogleStrategy({
    clientID: process.env.GOOGLE_CLIENT_ID,
    clientSecret: process.env.GOOGLE_CLIENT_SECRET,
    callbackURL: process.env.GOOGLE_CALLBACK_URL,
  }, async (accessToken, refreshToken, profile, done) => {
  try {
    let user = await User.findOne({ 'oauth.googleId': profile.id });
    if (!user) {
      user = await User.findOne({ email: profile.emails[0].value });
      if (user) {
        user.oauth = { ...user.oauth, googleId: profile.id };
        await user.save();
      } else {
        user = await User.create({
          name: profile.displayName,
          email: profile.emails[0].value,
          avatar: profile.photos?.[0]?.value,
          isEmailVerified: true,
          oauth: { googleId: profile.id },
        });
      }
    }
    return done(null, user);
  } catch (err) {
    return done(err);
  }
  }));
} else {
  logger.warn('Google OAuth not configured; skipping GoogleStrategy.');
}

// ── Facebook Strategy ─────────────────────────────────────────────────────────
if (process.env.FACEBOOK_APP_ID && process.env.FACEBOOK_APP_SECRET && process.env.FACEBOOK_CALLBACK_URL) {
  passport.use(new FacebookStrategy({
    clientID: process.env.FACEBOOK_APP_ID,
    clientSecret: process.env.FACEBOOK_APP_SECRET,
    callbackURL: process.env.FACEBOOK_CALLBACK_URL,
    profileFields: ['id', 'displayName', 'photos', 'email'],
  }, async (accessToken, refreshToken, profile, done) => {
  try {
    let user = await User.findOne({ 'oauth.facebookId': profile.id });
    if (!user) {
      const email = profile.emails?.[0]?.value;
      if (email) user = await User.findOne({ email });
      if (user) {
        user.oauth = { ...user.oauth, facebookId: profile.id };
        await user.save();
      } else {
        user = await User.create({
          name: profile.displayName,
          email: email || `fb_${profile.id}@collabboard.app`,
          avatar: profile.photos?.[0]?.value,
          isEmailVerified: !!email,
          oauth: { facebookId: profile.id },
        });
      }
    }
    return done(null, user);
  } catch (err) {
    return done(err);
  }
  }));
} else {
  logger.warn('Facebook OAuth not configured; skipping FacebookStrategy.');
}

// ── Twitter (X) Strategy ──────────────────────────────────────────────────────
if (process.env.TWITTER_API_KEY && process.env.TWITTER_API_SECRET && process.env.TWITTER_CALLBACK_URL) {
  passport.use(new TwitterStrategy({
    consumerKey: process.env.TWITTER_API_KEY,
    consumerSecret: process.env.TWITTER_API_SECRET,
    callbackURL: process.env.TWITTER_CALLBACK_URL,
    includeEmail: true,
  }, async (token, tokenSecret, profile, done) => {
  try {
    let user = await User.findOne({ 'oauth.twitterId': profile.id });
    if (!user) {
      const email = profile.emails?.[0]?.value;
      if (email) user = await User.findOne({ email });
      if (user) {
        user.oauth = { ...user.oauth, twitterId: profile.id };
        await user.save();
      } else {
        user = await User.create({
          name: profile.displayName,
          email: email || `tw_${profile.id}@collabboard.app`,
          avatar: profile.photos?.[0]?.value,
          isEmailVerified: !!email,
          oauth: { twitterId: profile.id },
        });
      }
    }
    return done(null, user);
  } catch (err) {
    return done(err);
  }
  }));
} else {
  logger.warn('Twitter OAuth not configured; skipping TwitterStrategy.');
}
