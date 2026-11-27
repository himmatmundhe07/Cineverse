import mongoose from 'mongoose';

const WatchHistorySchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    tmdbId: {
      type: Number,
      required: true,
      index: true,
    },
    mediaType: {
      type: String,
      enum: ['movie', 'tv', 'anime'],
      default: 'movie',
      index: true,
    },
    seasonNumber: {
      type: Number,
      default: null, // null for movie, 1, 2... for TV shows
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    posterPath: {
      type: String,
      default: null,
    },
    releaseDate: {
      type: String,
      default: '',
    },
    watchedAt: {
      type: Date,
      default: Date.now,
      index: true,
    },
  },
  { timestamps: true }
);

// Compound index to quickly find user history sorted by watchedAt
WatchHistorySchema.index({ user: 1, watchedAt: -1 });
WatchHistorySchema.index({ user: 1, tmdbId: 1, mediaType: 1, seasonNumber: 1 });

export const WatchHistory = mongoose.model('WatchHistory', WatchHistorySchema);
