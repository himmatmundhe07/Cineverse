import mongoose from 'mongoose';

const NotificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    sender: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    type: {
      type: String,
      required: true,
      enum: [
        'follow',
        'review_like',
        'review_comment',
        'comment_reply',
        'movie_theatre_release',
        'movie_ott_release',
        'movie_trailer',
      ],
      index: true,
    },
    category: {
      type: String,
      required: true,
      enum: ['social', 'movie'],
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    message: {
      type: String,
      default: '',
      trim: true,
    },
    posterPath: {
      type: String,
      default: null,
    },
    userAvatar: {
      type: String,
      default: null,
    },
    read: {
      type: Boolean,
      default: false,
      index: true,
    },
    data: {
      userId: { type: String, default: null },
      reviewId: { type: String, default: null },
      commentId: { type: String, default: null },
      tmdbId: { type: Number, default: null },
      mediaType: { type: String, default: 'movie' },
      trailerKey: { type: String, default: null },
      ottProvider: { type: String, default: null },
    },
  },
  {
    timestamps: true,
  }
);

// Compound index for fast user notification lookups sorted by date
NotificationSchema.index({ recipient: 1, createdAt: -1 });
NotificationSchema.index({ recipient: 1, read: 1 });
NotificationSchema.index({ recipient: 1, category: 1, createdAt: -1 });

export const Notification = mongoose.model('Notification', NotificationSchema);
