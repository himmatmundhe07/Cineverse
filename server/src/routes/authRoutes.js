import express from 'express';
import rateLimit from 'express-rate-limit';
import {
  registerUser,
  verifyOtp,
  resendOtp,
  authUser,
  authGoogle,
  getUserProfile,
  logoutUser,
  forgotPassword,
  resetPassword,
  updateUserProfile,
  changeUsername,
  deleteAccount,
  getProfileStats,
  getUserFollowers,
  getUserFollowing,
} from '../controllers/authController.js';
import { protect, optionalProtect } from '../middleware/authMiddleware.js';

const router = express.Router();

// ── Rate Limiting Guards against Brute Force & DoS ──────────────
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 15, // max 15 requests per IP
  message: { message: 'Too many requests from this IP. Please try again after 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const otpVerifyLimiter = rateLimit({
  windowMs: 10 * 60 * 1000, // 10 minutes
  max: 10, // max 10 attempts
  message: { message: 'Too many verification attempts. Please wait 10 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

const otpResendLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  message: { message: 'Too many OTP requests. Please wait 15 minutes.' },
  standardHeaders: true,
  legacyHeaders: false,
});

// Public endpoints with rate limits
router.post('/register', authLimiter, registerUser);
router.post('/verify-otp', otpVerifyLimiter, verifyOtp);
router.post('/resend-otp', otpResendLimiter, resendOtp);
router.post('/login', authLimiter, authUser);
router.post('/google', authLimiter, authGoogle);
router.post('/forgot-password', authLimiter, forgotPassword);
router.post('/reset-password', otpVerifyLimiter, resetPassword);

// Private endpoints (JWT required)
router.get('/me', protect, getUserProfile);
router.post('/logout', protect, logoutUser);
router.put('/profile', protect, updateUserProfile);
router.put('/change-username', protect, changeUsername);
router.delete('/delete-account', protect, deleteAccount);
router.get('/stats/:userId?', optionalProtect, getProfileStats);
router.get('/followers/:userId?', protect, getUserFollowers);
router.get('/following/:userId?', protect, getUserFollowing);

export default router;
