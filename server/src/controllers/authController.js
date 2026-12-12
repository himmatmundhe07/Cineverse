import crypto from 'crypto';
import jwt from 'jsonwebtoken';
import bcrypt from 'bcryptjs';
import User from '../models/User.js';
import { Review } from '../models/Review.js';
import { Collection } from '../models/Collection.js';
import { Watchlist } from '../models/Watchlist.js';
import { WatchHistory } from '../models/WatchHistory.js';
import { Interest } from '../models/Interest.js';
import { Contribution } from '../models/Contribution.js';
import { sendOtpEmail, sendPasswordResetEmail, sendWelcomeEmail } from '../services/emailService.js';
import { invalidateAuthUserCache } from '../middleware/authMiddleware.js';

// Constant dummy hash to prevent timing attacks / user enumeration on failed logins
const DUMMY_HASH = '$2a$10$e8w.i57.hK1fE9eC2e6Luey2e9Lq5n6R9e7u1y4e3q2w1r0t9y8u';

// Helper to generate cryptographically secure 6-digit OTP
const generateSecureOtp = () => {
  return crypto.randomInt(100000, 1000000).toString();
};

// Helper to generate JWT with tokenVersion for instant session revocation
export const generateToken = (user) => {
  return jwt.sign(
    { id: user._id, tokenVersion: user.tokenVersion || 0 },
    process.env.JWT_SECRET,
    { algorithm: 'HS256', expiresIn: '30d' }
  );
};

// ── 1. Register User & Send OTP (Public) ───────────────────────
export const registerUser = async (req, res) => {
  try {
    const { fullName, username, email, password, age, phone } = req.body;

    // Strict type checks against NoSQL injection
    if (
      typeof fullName !== 'string' ||
      typeof username !== 'string' ||
      typeof email !== 'string' ||
      typeof password !== 'string'
    ) {
      return res.status(400).json({ message: 'Invalid input data format' });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanUsername = username.trim().toLowerCase();

    // Check if verified user exists
    const existingUser = await User.findOne({
      $or: [{ email: cleanEmail }, { username: cleanUsername }],
    });

    if (existingUser) {
      if (existingUser.isVerified) {
        return res.status(400).json({
          message: existingUser.email === cleanEmail
            ? 'An account with this email already exists'
            : 'Username is already taken. Please choose another.',
        });
      }

      // Check email cooldown (60 seconds) on re-registration attempts
      if (existingUser.otpLastSentAt) {
        const timeSinceLast = Date.now() - new Date(existingUser.otpLastSentAt).getTime();
        if (timeSinceLast < 60000) {
          const waitSecs = Math.ceil((60000 - timeSinceLast) / 1000);
          return res.status(429).json({
            message: `Please wait ${waitSecs}s before requesting a new verification code.`,
          });
        }
      }

      // Overwrite previous unverified attempt cleanly
      await User.deleteOne({ _id: existingUser._id });
    }

    // Cryptographically secure 6-digit OTP
    const otp = generateSecureOtp();
    const otpExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes

    const picture = `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(fullName.trim())}`;

    const user = await User.create({
      fullName: fullName.trim(),
      username: cleanUsername,
      email: cleanEmail,
      age: typeof age === 'number' || (typeof age === 'string' && !isNaN(Number(age))) ? Number(age) : undefined,
      phone: typeof phone === 'string' ? phone.trim() : undefined,
      password, // hashed by pre-save hook
      isVerified: false,
      otp,
      otpExpiry,
      otpAttempts: 0,
      otpLastSentAt: new Date(),
      picture,
    });

    await sendOtpEmail(cleanEmail, otp, fullName.trim());

    return res.status(201).json({
      message: 'Account created. 6-digit verification code sent to your email.',
      userId: user._id,
      email: user.email,
    });
  } catch (error) {
    console.error('[REGISTER ERROR]', error);
    return res.status(500).json({ message: error.message || 'Server error during registration' });
  }
};

// ── 2. Verify OTP & Activate Session (Public) ──────────────────
export const verifyOtp = async (req, res) => {
  try {
    const { userId, otp } = req.body;

    if (typeof userId !== 'string' || typeof otp !== 'string') {
      return res.status(400).json({ message: 'User ID and OTP must be valid strings' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'Registration record not found. Please sign up again.' });
    }

    if (user.isVerified) {
      return res.status(400).json({ message: 'Account is already verified. Please log in.' });
    }

    // 1. Check account lockout
    if (user.otpLockedUntil && new Date() < new Date(user.otpLockedUntil)) {
      const remainingMinutes = Math.ceil((new Date(user.otpLockedUntil).getTime() - Date.now()) / 60000);
      return res.status(429).json({
        message: `Too many failed attempts. Account verification is locked for ${remainingMinutes} more minute(s).`,
      });
    }

    // 2. Check expiry
    if (!user.otp || !user.otpExpiry || new Date() > new Date(user.otpExpiry)) {
      return res.status(400).json({
        message: 'Verification code has expired. Please tap "Resend Code" to get a fresh code.',
      });
    }

    // 3. Constant-time OTP comparison against brute-force attacks
    const submittedOtp = otp.trim();
    const storedOtp = (user.otp || '').trim();

    const isMatch =
      submittedOtp.length === storedOtp.length &&
      crypto.timingSafeEqual(Buffer.from(submittedOtp), Buffer.from(storedOtp));

    if (!isMatch) {
      user.otpAttempts = (user.otpAttempts || 0) + 1;

      // Lockout on 5 failed attempts
      if (user.otpAttempts >= 5) {
        user.otp = undefined;
        user.otpExpiry = undefined;
        user.otpLockedUntil = new Date(Date.now() + 15 * 60 * 1000); // 15 min lock
        await user.save();

        return res.status(429).json({
          message: 'Too many incorrect attempts (5/5). This code has been invalidated and verification is locked for 15 minutes for your security.',
        });
      }

      await user.save();
      const remaining = 5 - user.otpAttempts;
      return res.status(400).json({
        message: `Incorrect code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining before temporary lockout.`,
      });
    }

    // Success: mark verified, clear OTP & reset attempts
    user.isVerified = true;
    user.otp = undefined;
    user.otpExpiry = undefined;
    user.otpAttempts = 0;
    user.otpLockedUntil = undefined;
    await user.save();

    const token = generateToken(user);

    return res.json({
      message: 'Account verified successfully!',
      token,
      user: {
        _id: user._id,
        fullName: user.fullName,
        username: user.username,
        email: user.email,
        age: user.age,
        picture: user.picture,
        isVerified: user.isVerified,
      },
    });
  } catch (error) {
    console.error('[VERIFY OTP ERROR]', error);
    return res.status(500).json({ message: error.message || 'Server error verifying OTP' });
  }
};

// ── 3. Resend OTP with Cooldown (Public) ───────────────────────
export const resendOtp = async (req, res) => {
  try {
    const { userId } = req.body;
    if (typeof userId !== 'string') {
      return res.status(400).json({ message: 'Valid user ID is required' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found' });
    }

    if (user.isVerified) {
      return res.status(400).json({ message: 'Account is already verified' });
    }

    if (user.otpLockedUntil && new Date() < new Date(user.otpLockedUntil)) {
      return res.status(429).json({ message: 'Verification is locked due to too many failed attempts. Please try again later.' });
    }

    // Enforce 60-second cooldown between resends
    if (user.otpLastSentAt) {
      const timeSince = Date.now() - new Date(user.otpLastSentAt).getTime();
      if (timeSince < 60000) {
        const waitSecs = Math.ceil((60000 - timeSince) / 1000);
        return res.status(429).json({ message: `Please wait ${waitSecs}s before requesting a new code.` });
      }
    }

    const otp = generateSecureOtp();
    user.otp = otp;
    user.otpExpiry = new Date(Date.now() + 10 * 60 * 1000);
    user.otpAttempts = 0; // reset failed attempts on fresh code
    user.otpLastSentAt = new Date();
    await user.save();

    await sendOtpEmail(user.email, otp, user.fullName);

    return res.json({ message: 'New 6-digit verification code sent to your email.' });
  } catch (error) {
    console.error('[RESEND OTP ERROR]', error);
    return res.status(500).json({ message: error.message || 'Server error resending OTP' });
  }
};

// ── 4. Login with Constant-Time Protection (Public) ────────────
export const authUser = async (req, res) => {
  try {
    const { identifier, password } = req.body;

    // Strict NoSQL injection type guard
    if (typeof identifier !== 'string' || typeof password !== 'string') {
      return res.status(400).json({ message: 'Invalid credentials format' });
    }

    const cleanIdentifier = identifier.trim().toLowerCase();

    // Constant-time search: find user by email or username
    const user = await User.findOne({
      $or: [{ email: cleanIdentifier }, { username: cleanIdentifier }],
    });

    // If user not found, perform dummy bcrypt check to equalize response time (prevents user enumeration)
    if (!user) {
      await bcrypt.compare(password, DUMMY_HASH);
      return res.status(401).json({ message: 'Invalid email/username or password.' });
    }

    const isMatch = await user.matchPassword(password);
    if (!isMatch) {
      return res.status(401).json({ message: 'Invalid email/username or password.' });
    }

    if (!user.isVerified) {
      return res.status(403).json({
        message: 'Your account is not verified yet. Please enter the verification code.',
        requiresVerification: true,
        userId: user._id,
        email: user.email,
      });
    }

    // Check if this is user's first login: dispatch creative welcome email
    if (!user.hasReceivedWelcomeEmail) {
      user.hasReceivedWelcomeEmail = true;
      await user.save();
      sendWelcomeEmail(user.email, user.fullName || user.username).catch((err) => {
        console.error('[WELCOME EMAIL BACKGROUND ERROR]', err.message);
      });
    }

    const token = generateToken(user);

    return res.json({
      token,
      user: {
        _id: user._id,
        fullName: user.fullName,
        username: user.username,
        email: user.email,
        age: user.age,
        picture: user.picture,
        bio: user.bio,
        watchlistCount: user.watchlistCount,
        reviewsCount: user.reviewsCount,
      },
    });
  } catch (error) {
    console.error('[LOGIN ERROR]', error);
    return res.status(500).json({ message: 'Server error during login' });
  }
};

// ── 5. Google Sign In / Sign Up (Public) ───────────────────────
export const authGoogle = async (req, res) => {
  try {
    const { token, userInfo } = req.body;
    let email, name, picture;

    if (token && typeof token === 'string') {
      const response = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (!response.ok) {
        return res.status(401).json({ message: 'Failed to verify Google token with Google servers' });
      }

      const googleData = await response.json();
      email = googleData.email;
      name = googleData.name;
      picture = googleData.picture;
    } else if (userInfo && typeof userInfo.email === 'string') {
      email = userInfo.email;
      name = userInfo.name || userInfo.fullName || 'Cineverse Explorer';
      picture = userInfo.picture;
    } else {
      return res.status(400).json({ message: 'Google authentication token or verified info required' });
    }

    const cleanEmail = email.trim().toLowerCase();
    let user = await User.findOne({ email: cleanEmail });

    if (!user) {
      const baseUser = cleanEmail.split('@')[0].replace(/[^a-z0-9_.]/g, '') || 'user';
      let uniqueUsername = baseUser;
      const count = await User.countDocuments({ username: new RegExp(`^${baseUser}`, 'i') });
      if (count > 0) {
        uniqueUsername = `${baseUser}${crypto.randomInt(100, 999)}`;
      }

      const randomPassword = crypto.randomBytes(24).toString('hex');

      user = await User.create({
        fullName: name || 'Cineverse Buff',
        username: uniqueUsername,
        email: cleanEmail,
        password: randomPassword,
        isVerified: true,
        picture: picture || `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(name || 'C')}`,
      });
    } else if (!user.isVerified) {
      user.isVerified = true;
      if (picture && !user.picture) user.picture = picture;
      await user.save();
    }

    const jwtToken = generateToken(user);

    return res.json({
      token: jwtToken,
      user: {
        _id: user._id,
        fullName: user.fullName,
        username: user.username,
        email: user.email,
        age: user.age,
        picture: user.picture,
        bio: user.bio,
      },
    });
  } catch (error) {
    console.error('[GOOGLE AUTH ERROR]', error);
    return res.status(500).json({ message: 'Server error during Google authentication' });
  }
};

// ── 6. Get Current User Profile (Private - JWT Protected) ──────
export const getUserProfile = async (req, res) => {
  try {
    const user = req.user;
    return res.json({
      _id: user._id,
      fullName: user.fullName,
      username: user.username,
      email: user.email,
      age: user.age,
      picture: user.picture,
      bio: user.bio,
      favoriteGenres: user.favoriteGenres,
      watchlistCount: user.watchlistCount,
      reviewsCount: user.reviewsCount,
      createdAt: user.createdAt,
    });
  } catch (error) {
    console.error('[GET PROFILE ERROR]', error);
    return res.status(500).json({ message: 'Server error fetching profile' });
  }
};

// ── 7. Logout & Emergency Session Revocation (Private) ─────────
export const logoutUser = async (req, res) => {
  try {
    // Incrementing tokenVersion invalidates all active JWTs for this user across all devices
    await User.findByIdAndUpdate(req.user._id, { $inc: { tokenVersion: 1 } });
    invalidateAuthUserCache(req.user._id);

    return res.json({ message: 'Logged out successfully. All active sessions revoked.' });
  } catch (error) {
    console.error('[LOGOUT ERROR]', error);
    return res.status(500).json({ message: 'Server error logging out' });
  }
};

// ── 8. Request Password Reset OTP (Public) ─────────────────────
export const forgotPassword = async (req, res) => {
  try {
    const { identifier } = req.body;

    if (typeof identifier !== 'string' || !identifier.trim()) {
      return res.status(400).json({ message: 'Please enter your registered email address or username' });
    }

    const cleanIdentifier = identifier.trim().toLowerCase();

    const user = await User.findOne({
      $or: [{ email: cleanIdentifier }, { username: cleanIdentifier }],
    });

    if (!user) {
      // Return 404 or generic response
      return res.status(404).json({ message: "No account found with that email address or username." });
    }

    // Cooldown check: 60s
    if (user.resetPasswordExpiry && (Date.now() < new Date(user.resetPasswordExpiry).getTime() - 9 * 60 * 1000)) {
      return res.status(429).json({ message: 'A reset code was already sent recently. Please wait a minute before requesting another.' });
    }

    const otp = generateSecureOtp();
    user.resetPasswordOtp = otp;
    user.resetPasswordExpiry = new Date(Date.now() + 10 * 60 * 1000); // 10 minutes
    user.resetPasswordAttempts = 0;
    await user.save();

    await sendPasswordResetEmail(user.email, otp, user.fullName);

    return res.json({
      message: 'Password reset code has been sent to your registered email.',
      userId: user._id,
      email: user.email,
    });
  } catch (error) {
    console.error('[FORGOT PASSWORD ERROR]', error);
    return res.status(500).json({ message: 'Server error requesting password reset' });
  }
};

// ── 9. Verify OTP & Set New Password (Public) ──────────────────
export const resetPassword = async (req, res) => {
  try {
    const { userId, otp, newPassword } = req.body;

    if (typeof userId !== 'string' || typeof otp !== 'string' || typeof newPassword !== 'string') {
      return res.status(400).json({ message: 'Invalid request data' });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ message: 'New password must be at least 6 characters long' });
    }

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ message: 'User not found. Please request a new password reset.' });
    }

    // Check attempts limit
    if ((user.resetPasswordAttempts || 0) >= 5) {
      user.resetPasswordOtp = undefined;
      user.resetPasswordExpiry = undefined;
      await user.save();
      return res.status(429).json({
        message: 'Too many incorrect reset attempts. This reset code has been invalidated. Please request a new one.',
      });
    }

    // Check expiry
    if (!user.resetPasswordOtp || !user.resetPasswordExpiry || new Date() > new Date(user.resetPasswordExpiry)) {
      return res.status(400).json({
        message: 'Password reset code has expired. Please request a new one.',
      });
    }

    // Constant-time check
    const submittedOtp = otp.trim();
    const storedOtp = (user.resetPasswordOtp || '').trim();

    const isMatch =
      submittedOtp.length === storedOtp.length &&
      crypto.timingSafeEqual(Buffer.from(submittedOtp), Buffer.from(storedOtp));

    if (!isMatch) {
      user.resetPasswordAttempts = (user.resetPasswordAttempts || 0) + 1;
      await user.save();
      const remaining = 5 - user.resetPasswordAttempts;
      return res.status(400).json({
        message: `Incorrect code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
      });
    }

    // Success: update password, invalidate all existing sessions, clear reset state
    user.password = newPassword; // hashed automatically by pre-save hook
    user.resetPasswordOtp = undefined;
    user.resetPasswordExpiry = undefined;
    user.resetPasswordAttempts = 0;
    user.tokenVersion = (user.tokenVersion || 0) + 1; // revokes active JWTs
    await user.save();
    invalidateAuthUserCache(user._id);

    return res.json({
      message: 'Password has been reset successfully! You can now log in with your new password.',
    });
  } catch (error) {
    console.error('[RESET PASSWORD ERROR]', error);
    return res.status(500).json({ message: 'Server error resetting password' });
  }
};

// ── 10. Update User Profile (Private) ──────────────────────────
export const updateUserProfile = async (req, res) => {
  try {
    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const { fullName, bio, picture, age, phone, favoriteGenres } = req.body;

    if (fullName && typeof fullName === 'string' && fullName.trim()) {
      user.fullName = fullName.trim();
    }
    if (typeof bio === 'string') {
      user.bio = bio.trim();
    }
    if (picture === null || picture === '') {
      user.picture = '';
    } else if (typeof picture === 'string' && picture.trim()) {
      const cleanPicture = picture.trim();
      if (cleanPicture !== user.picture) {
        const isValidImageUrl =
          /^https?:\/\//i.test(cleanPicture) ||
          /^data:image\/(jpeg|jpg|png|webp);base64,/i.test(cleanPicture);
        if (!isValidImageUrl) {
          return res.status(400).json({
            success: false,
            message: 'Invalid profile picture format. Please choose a JPEG, PNG, or WebP image.',
          });
        }
        user.picture = cleanPicture;
      }
    }
    if (age === null || age === '') {
      user.age = undefined;
    } else if (age !== undefined) {
      const numAge = Number(age);
      if (!isNaN(numAge) && numAge >= 6 && numAge <= 120) {
        user.age = numAge;
      }
    }
    if (phone !== undefined && typeof phone === 'string') {
      user.phone = phone.trim();
    }
    if (Array.isArray(favoriteGenres)) {
      user.favoriteGenres = favoriteGenres
        .filter((g) => typeof g === 'string' && g.trim())
        .map((g) => g.trim())
        .slice(0, 10);
    }

    const updatedUser = await user.save();
    invalidateAuthUserCache(req.user._id);

    return res.json({
      success: true,
      message: 'Profile updated successfully',
      user: {
        _id: updatedUser._id,
        fullName: updatedUser.fullName,
        username: updatedUser.username,
        email: updatedUser.email,
        bio: updatedUser.bio,
        picture: updatedUser.picture,
        age: updatedUser.age,
        phone: updatedUser.phone,
        favoriteGenres: updatedUser.favoriteGenres || [],
        createdAt: updatedUser.createdAt,
      },
    });
  } catch (error) {
    console.error('[UPDATE PROFILE ERROR]', error);
    return res.status(500).json({ success: false, message: 'Server error updating profile' });
  }
};

// ── 11. Change Username (Private) ──────────────────────────────
export const changeUsername = async (req, res) => {
  try {
    const { username } = req.body;

    if (!username || typeof username !== 'string') {
      return res.status(400).json({ success: false, message: 'Username is required' });
    }

    const cleanUsername = username.trim().toLowerCase();

    if (cleanUsername.length < 3) {
      return res.status(400).json({ success: false, message: 'Username must be at least 3 characters' });
    }

    if (!/^[a-z0-9_.]+$/.test(cleanUsername)) {
      return res.status(400).json({
        success: false,
        message: 'Username can only contain letters, numbers, underscores (_), and periods (.)',
      });
    }

    // Check uniqueness (ignoring current user)
    const existing = await User.findOne({
      username: cleanUsername,
      _id: { $ne: req.user._id },
    });

    if (existing) {
      return res.status(400).json({
        success: false,
        message: 'Username is already taken. Please choose another.',
      });
    }

    const user = await User.findById(req.user._id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.username = cleanUsername;
    await user.save();
    invalidateAuthUserCache(req.user._id);

    return res.json({
      success: true,
      message: 'Username changed successfully',
      username: user.username,
    });
  } catch (error) {
    console.error('[CHANGE USERNAME ERROR]', error);
    return res.status(500).json({ success: false, message: 'Server error changing username' });
  }
};

// ── 12. Delete Account (Private, Destructive) ──────────────────
export const deleteAccount = async (req, res) => {
  try {
    const userId = req.user._id;

    // Cascade delete user's data according to data preservation and privacy rules
    await Promise.all([
      Review.deleteMany({ user: userId }),
      Watchlist.deleteMany({ user: userId }),
      WatchHistory.deleteMany({ user: userId }),
      Collection.deleteMany({ owner: userId }),
      Interest.deleteMany({ user: userId }),
      Contribution.deleteMany({ user: userId }),
      // Remove user from all others' follower/following lists
      User.updateMany(
        { $or: [{ followers: userId }, { following: userId }] },
        { $pull: { followers: userId, following: userId } }
      ),
      User.findByIdAndDelete(userId),
    ]);
    invalidateAuthUserCache(userId);

    return res.json({
      success: true,
      message: 'Your account and associated data have been permanently deleted.',
    });
  } catch (error) {
    console.error('[DELETE ACCOUNT ERROR]', error);
    return res.status(500).json({ success: false, message: 'Server error deleting account' });
  }
};

// ── 13. Get Profile Stats (Genuine Database Calculation) ───────
export const getProfileStats = async (req, res) => {
  try {
    const targetId = req.params.userId || req.user?._id;
    if (!targetId) {
      return res.status(401).json({ success: false, message: 'Authentication required' });
    }

    const user = await User.findById(targetId).select('-password -otp');
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    const isSelf = req.user && req.user._id.toString() === user._id.toString();

    const [reviewsCount, publicCollectionsCount] = await Promise.all([
      Review.countDocuments({ user: targetId }),
      Collection.countDocuments({ owner: targetId, visibility: 'public' }),
    ]);

    const isFollowing = req.user
      ? user.followers?.some((f) => f.toString() === req.user._id.toString())
      : false;

    return res.json({
      success: true,
      user: {
        _id: user._id,
        fullName: user.fullName,
        username: user.username,
        ...(isSelf ? { email: user.email, age: user.age, phone: user.phone } : {}),
        picture: user.picture,
        bio: user.bio,
        favoriteGenres: user.favoriteGenres || [],
        createdAt: user.createdAt,
        followersCount: user.followers?.length || 0,
        followingCount: user.following?.length || 0,
        reviewsCount,
        publicCollectionsCount,
        isFollowing,
      },
    });
  } catch (error) {
    console.error('[GET PROFILE STATS ERROR]', error);
    return res.status(500).json({ success: false, message: 'Server error fetching profile stats' });
  }
};

async function getPaginatedFollowList(req, res, field) {
  try {
    const targetId = req.params.userId || req.user._id;
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(Math.max(1, parseInt(req.query.limit, 10) || 50), 100);
    const skip = (page - 1) * limit;

    const user = await User.findById(targetId)
      .select({ [field]: { $slice: [skip, limit] }, password: 0, otp: 0 })
      .populate(field, 'fullName username picture bio')
      .lean();

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    return res.json({
      success: true,
      [field]: user[field] || [],
      page,
      limit,
    });
  } catch (error) {
    console.error(`[GET ${field.toUpperCase()} ERROR]`, error);
    return res.status(500).json({ success: false, message: `Server error fetching ${field}` });
  }
}

// ── 14. Get Followers List (Private) ───────────────────────────
export const getUserFollowers = async (req, res) => {
  return getPaginatedFollowList(req, res, 'followers');
};

// ── 15. Get Following List (Private) ───────────────────────────
export const getUserFollowing = async (req, res) => {
  return getPaginatedFollowList(req, res, 'following');
};
