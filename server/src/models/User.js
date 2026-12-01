import mongoose from 'mongoose';
import bcrypt from 'bcryptjs';

const userSchema = new mongoose.Schema(
  {
    // Core identity
    fullName: {
      type: String,
      required: [true, 'Full name is required'],
      trim: true,
    },
    username: {
      type: String,
      required: [true, 'Username is required'],
      unique: true,
      trim: true,
      lowercase: true,
      minlength: [3, 'Username must be at least 3 characters'],
      match: [/^[a-z0-9_.]+$/, 'Username can only contain letters, numbers, _ and .'],
    },
    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      trim: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Please enter a valid email'],
    },
    age: {
      type: Number,
      min: [6, 'Age must be at least 6'],
      max: [120, 'Please enter a valid age'],
    },
    phone: {
      type: String,
      trim: true,
    },
    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [6, 'Password must be at least 6 characters'],
    },

    // OTP verification & security hardening
    isVerified: {
      type: Boolean,
      default: false,
    },
    otp: {
      type: String,
    },
    otpExpiry: {
      type: Date,
    },
    otpAttempts: {
      type: Number,
      default: 0,
    },
    otpLockedUntil: {
      type: Date,
    },
    otpLastSentAt: {
      type: Date,
    },

    // Session revocation: incrementing tokenVersion instantly invalidates all active JWTs
    tokenVersion: {
      type: Number,
      default: 0,
    },

    // Forgot password fields
    resetPasswordOtp: {
      type: String,
    },
    resetPasswordExpiry: {
      type: Date,
    },
    resetPasswordAttempts: {
      type: Number,
      default: 0,
    },

    // Welcome email on first login
    hasReceivedWelcomeEmail: {
      type: Boolean,
      default: false,
    },

    // Profile details
    picture: {
      type: String,
    },
    bio: {
      type: String,
      maxlength: 300,
      default: '',
    },
    favoriteGenres: [{ type: String }],
    watchlistCount: {
      type: Number,
      default: 0,
    },
    reviewsCount: {
      type: Number,
      default: 0,
    },

    // Push notification device tokens
    pushTokens: [{ type: String, trim: true }],

    // Notification preferences
    notificationPreferences: {
      social: { type: Boolean, default: true },
      movie: { type: Boolean, default: true },
      push: { type: Boolean, default: true },
    },

    // Social graph
    followers: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    following: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
  },
  { timestamps: true }
);

// Pre-save hook: Hash password automatically
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();
  const salt = await bcrypt.genSalt(10);
  this.password = await bcrypt.hash(this.password, salt);
  next();
});

// Compare password helper
userSchema.methods.matchPassword = async function (enteredPassword) {
  return await bcrypt.compare(enteredPassword, this.password);
};

userSchema.index({ isVerified: 1, username: 1 });
userSchema.index({ isVerified: 1, fullName: 1 });

export default mongoose.model('User', userSchema);
