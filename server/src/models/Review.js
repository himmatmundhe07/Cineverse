import mongoose from 'mongoose';

const CommentSchema = new mongoose.Schema(
  {
    review: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Review',
      required: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    parentComment: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Comment',
      default: null,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 1000,
    },
    likes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
  },
  { timestamps: true }
);

const ReviewSchema = new mongoose.Schema(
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
      enum: ['movie', 'tv'],
      default: 'movie',
    },
    seasonNumber: {
      type: Number,
      default: null, // null for movies, integer (e.g. 1, 2) for TV show seasons
      index: true,
    },
    movieTitle: {
      type: String,
      required: true,
      trim: true,
    },
    moviePoster: {
      type: String,
      default: null,
    },
    rating: {
      type: Number,
      min: 1,
      max: 10,
      default: 8,
    },
    verdict: {
      type: String,
      enum: ['perfection', 'go_for_it', 'timepass', 'skip'],
      default: 'go_for_it',
    },
    isSpoiler: {
      type: Boolean,
      default: false,
    },
    content: {
      type: String,
      required: true,
      trim: true,
      maxlength: 3000,
    },
    likes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
      },
    ],
    commentsCount: {
      type: Number,
      default: 0,
    },
  },
  { timestamps: true }
);

// Compound unique index ensuring one review per user per movie or per TV season
ReviewSchema.index({ user: 1, tmdbId: 1, mediaType: 1, seasonNumber: 1 }, { unique: true });
ReviewSchema.index({ tmdbId: 1, mediaType: 1, seasonNumber: 1 });
ReviewSchema.index({ createdAt: -1 });
ReviewSchema.index({ user: 1, createdAt: -1 });
ReviewSchema.index({ tmdbId: 1, mediaType: 1, seasonNumber: 1, createdAt: -1 });
ReviewSchema.index({ mediaType: 1, createdAt: -1 });

export const Comment = mongoose.model('Comment', CommentSchema);
export const Review = mongoose.model('Review', ReviewSchema);
