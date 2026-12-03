import jwt from 'jsonwebtoken';
import NodeCache from 'node-cache';
import User from '../models/User.js';

const authUserCache = new NodeCache({ stdTTL: 60, checkperiod: 60, useClones: false });

function getAuthCacheKey(userId) {
  return `auth_user:${String(userId)}`;
}

export function invalidateAuthUserCache(userId) {
  if (!userId) return;
  authUserCache.del(getAuthCacheKey(userId));
}

async function getCachedAuthUser(userId) {
  const key = getAuthCacheKey(userId);
  const cached = authUserCache.get(key);
  if (cached) return cached;

  const user = await User.findById(userId)
    .select('-password -otp -followers -following -pushTokens')
    .lean();

  if (user) {
    user.id = user._id.toString();
    authUserCache.set(key, user);
  }
  return user;
}

export const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      token = req.headers.authorization.split(' ')[1];

      // Enforce HS256 algorithm to prevent "alg: none" algorithm confusion attacks
      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET,
        { algorithms: ['HS256'] }
      );

      req.user = await getCachedAuthUser(decoded.id);
      if (!req.user) {
        return res.status(401).json({ message: 'User belonging to this token no longer exists' });
      }

      // Session revocation check: if user logged out or changed password, tokenVersion increments
      if (decoded.tokenVersion !== undefined && decoded.tokenVersion !== req.user.tokenVersion) {
        return res.status(401).json({ message: 'Session has expired or was revoked. Please log in again.' });
      }

      return next();
    } catch (error) {
      console.error('[AUTH MIDDLEWARE ERROR]', error.message);
      return res.status(401).json({ message: 'Not authorized, token failed or expired' });
    }
  }

  return res.status(401).json({ message: 'Not authorized, no token provided' });
};

export const optionalProtect = async (req, res, next) => {
  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      const token = req.headers.authorization.split(' ')[1];
      const decoded = jwt.verify(
        token,
        process.env.JWT_SECRET,
        { algorithms: ['HS256'] }
      );
      req.user = await getCachedAuthUser(decoded.id);
    } catch (e) {
      // Ignored for optional
    }
  }
  next();
};
