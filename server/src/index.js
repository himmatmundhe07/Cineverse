import dns from 'dns';
dns.setServers(['8.8.8.8', '1.1.1.1']); // Fix Windows querySrv DNS issue for MongoDB Atlas

import express from 'express';
import mongoose from 'mongoose';
import dotenv from 'dotenv';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import authRoutes from './routes/authRoutes.js';
import movieRoutes from './routes/movieRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import socialRoutes from './routes/socialRoutes.js';
import { initMovieNotificationCron } from './services/movieNotificationCron.js';
import { initTalkOfTheTownCron } from './services/talkOfTheTownCron.js';

dotenv.config();

const app = express();
const PORT = process.env.PORT || 5000;

// Security & utilities middleware
app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: '*' }));
app.use(morgan('dev'));
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Health check endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    app: 'Cineverse API',
    database: mongoose.connection.readyState === 1 ? 'connected' : 'disconnected',
    time: new Date().toISOString(),
  });
});

// Database connection readiness check middleware (prevents 10-second request buffering timeouts)
app.use((req, res, next) => {
  if (req.path === '/api/health') return next();
  if (mongoose.connection.readyState !== 1) {
    return res.status(503).json({
      success: false,
      message: 'Database is currently disconnected. Please check MongoDB Atlas connection or IP Whitelist (0.0.0.0/0).',
    });
  }
  next();
});

// Auth Routes
app.use('/api/auth', authRoutes);

// Movie & OTT Proxy Routes
app.use('/api/movies', movieRoutes);

// Notification Routes
app.use('/api/notifications', notificationRoutes);

// Social, Review & Watchlist Routes
app.use('/api/social', socialRoutes);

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
