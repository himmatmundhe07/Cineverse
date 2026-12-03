import mongoose from 'mongoose';

const WatchlistSchema = new mongoose.Schema(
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
    },
    priority: {
      type: String,
      enum: ['asap', 'weekend', 'someday'],
      default: 'someday',
      index: true,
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
    trailerKey: {
      type: String,
      default: null,
    },
    inTheatresNotified: {
      type: Boolean,
      default: false,
    },
    ottNotified: {
      type: Boolean,
      default: false,
    },
    trailerNotified: {
      type: Boolean,
      default: false,
    },
  },
  { timestamps: true }
);

WatchlistSchema.index({ user: 1, tmdbId: 1, mediaType: 1 }, { unique: true });
WatchlistSchema.index({ user: 1, createdAt: -1 });

export const Watchlist = mongoose.model('Watchlist', WatchlistSchema);
