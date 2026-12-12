import dns from 'dns';
dns.setServers(['8.8.8.8', '1.1.1.1']); // Fix Windows querySrv DNS issue for MongoDB Atlas

import zlib from 'zlib';
import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import rateLimit from 'express-rate-limit';
import authRoutes from './routes/authRoutes.js';
import movieRoutes from './routes/movieRoutes.js';
import discoverRoutes from './routes/discoverRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import socialRoutes from './routes/socialRoutes.js';
import { initMovieNotificationCron } from './services/movieNotificationCron.js';
import { initTalkOfTheTownCron } from './services/talkOfTheTownCron.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Trust first proxy (Render load balancer) so express-rate-limit reads real client IP
app.set('trust proxy', 1);

const allowedOrigins = (process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

// Recursively strip MongoDB operator / dot-notation keys ($ and .) against NoSQL injection
function sanitizeInPlace(target) {
  if (!target || typeof target !== 'object') return;
  if (Array.isArray(target)) {
    for (let i = 0; i < target.length; i++) {
      sanitizeInPlace(target[i]);
    }
    return;
  }
  for (const key of Object.keys(target)) {
    if (key.startsWith('$') || key.includes('.')) {
      delete target[key];
      continue;
    }
    sanitizeInPlace(target[key]);
  }
}

// Security & utilities middleware
app.use(helmet({ contentSecurityPolicy: false }));
app.use(
  cors({
    origin(origin, callback) {
      // Allow native mobile requests (Expo / Android / iOS), curl, and health checks with no Origin header
      if (!origin) {
        return callback(null, true);
      }
      if (allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      if (process.env.NODE_ENV !== 'production' && allowedOrigins.length === 0) {
        return callback(null, true);
      }
      return callback(null, false);
    },
  })
);
app.use(morgan('dev'));
const defaultJsonParser = express.json({ limit: '100kb' });
const profileJsonParser = express.json({ limit: '5mb' });
app.use((req, res, next) => {
  if (req.method === 'PUT' && req.path.replace(/\/+$/, '') === '/api/auth/profile') {
    return profileJsonParser(req, res, next);
  }
  return defaultJsonParser(req, res, next);
});
app.use(express.urlencoded({ extended: true, limit: '100kb' }));
app.use((req, res, next) => {
  sanitizeInPlace(req.body);
  sanitizeInPlace(req.query);
  sanitizeInPlace(req.params);
  next();
});

// Built-in gzip compression middleware for JSON API payloads (> 1 KB)
app.use((req, res, next) => {
  const acceptEncoding = String(req.headers['accept-encoding'] || '');
  if (!acceptEncoding.includes('gzip') || req.method === 'HEAD') {
    return next();
  }
  const origJson = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode === 304 || res.headersSent) {
      return origJson(body);
    }
    const jsonStr = JSON.stringify(body);
    if (Buffer.byteLength(jsonStr, 'utf8') < 1024) {
      return origJson(body);
    }
    zlib.gzip(jsonStr, (err, compressed) => {
      if (err || res.headersSent) {
        return origJson(body);
      }
      res.setHeader('Content-Encoding', 'gzip');
      res.setHeader('Vary', 'Accept-Encoding');
      res.setHeader('Content-Type', 'application/json; charset=utf-8');
      res.removeHeader('Content-Length');
      return res.send(compressed);
    });
    return res;
  };
  next();
});

// Root & Health check endpoints (handles Render HEAD / GET health probes immediately)
app.get('/', (req, res) => {
  res.json({
    status: 'online',
    app: 'Cineverse API',
  });
});

app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    app: 'Cineverse API',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    time: new Date().toISOString(),
  });
});

// Block direct browser address-bar navigation to API routes (allows /, /api/health, mobile fetch, and allowed CORS fetch)
app.use((req, res, next) => {
  if (req.path === '/' || req.path === '/api/health') return next();
  if (req.headers['sec-fetch-mode'] === 'navigate') {
    return res.status(403).json({
      success: false,
      message: 'Direct browser access is disabled for this API.',
    });
  }
  next();
});

// Database connection readiness check middleware (prevents 10-second request buffering timeouts)
app.use((req, res, next) => {
  if (req.path === '/' || req.path === '/api/health') return next();
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      success: false,
      message: 'Database is currently disconnected. Please check MongoDB Atlas connection or IP Whitelist (0.0.0.0/0).',
    });
  }
  next();
});

// Rate limiters for catalog/discover reads and social writes
const apiReadLimiter = rateLimit({
  windowMs: 60 * 1000, // 1 minute
  max: 120,
  message: { success: false, message: 'Too many requests from this IP. Please try again in a minute.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const socialWriteLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 30,
  skip: (req) => req.method === 'GET' || req.method === 'HEAD' || req.method === 'OPTIONS',
  message: { success: false, message: 'Too many write requests. Please slow down and try again shortly.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Auth Routes
app.use('/api/auth', authRoutes);

// Movie & OTT Proxy Routes
app.use('/api/movies', apiReadLimiter, movieRoutes);

// Unified Discover Dashboard Routes
app.use('/api/discover', apiReadLimiter, discoverRoutes);

// Notification Routes
app.use('/api/notifications', notificationRoutes);

// Social, Review & Watchlist Routes
app.use('/api/social', socialWriteLimiter, socialRoutes);

// Return clean JSON errors for oversized payloads (e.g., > 5MB avatar uploads)
app.use((err, req, res, next) => {
  if (err?.type === 'entity.too.large' || err?.status === 413) {
    return res.status(413).json({
      success: false,
      message: 'Image payload is too large. Please choose a smaller photo (under 5 MB).',
    });
  }
  return next(err);
});

// Initialize background movie notification cron
initMovieNotificationCron();

// MongoDB Atlas Connection with Auto-Retry
const MONGO_URI =
  process.env.MONGO_URI ||
  'mongodb://127.0.0.1:27017/cineverse';

const mongooseOptions = {
  serverSelectionTimeoutMS: 5000,
  socketTimeoutMS: 45000,
  maxPoolSize: 10,
};

let isConnecting = false;
async function connectWithRetry() {
  if (isConnecting || mongoose.connection.readyState === 1) return;
  isConnecting = true;

  try {
    await mongoose.connect(MONGO_URI, mongooseOptions);
    console.log('[DATABASE] MongoDB connected successfully');
    initTalkOfTheTownCron();
  } catch (err) {
    console.error('[DATABASE ERROR] Failed to connect to MongoDB:', err.message);
    console.log('[DATABASE] Retrying connection in 5 seconds...');
    setTimeout(() => {
      isConnecting = false;
      connectWithRetry();
    }, 5000);
  } finally {
    isConnecting = false;
  }
}

mongoose.connection.on('disconnected', () => {
  console.warn('[DATABASE WARNING] MongoDB disconnected. Attempting to reconnect...');
  connectWithRetry();
});

mongoose.connection.on('error', (err) => {
  console.error('[DATABASE ERROR] MongoDB connection error:', err.message);
});

// Start HTTP Server
app.listen(PORT, '0.0.0.0', () => {
  console.log(`[SERVER] Cineverse API running on http://0.0.0.0:${PORT}`);
  connectWithRetry();
});

export default app;
