import mongoose from 'mongoose';

const SpotlightItemSchema = new mongoose.Schema(
  {
    tmdbId: { type: Number, required: true },
    title: { type: String, required: true },
    overview: { type: String, default: '' },
    posterPath: { type: String, default: null },
    backdropPath: { type: String, default: null },
    releaseDate: { type: String, default: '' },
    voteAverage: { type: Number, default: 0 },
    mediaType: { type: String, default: 'movie' },
    originalLanguage: { type: String, default: 'en' },
  },
  { _id: false }
);

// ── 1. OttWeeklySpotlight (Active week's 4 picks per OTT, 14-day TTL) ──
const OttWeeklySpotlightSchema = new mongoose.Schema(
  {
    weekKey: {
      type: String,
      required: true,
      index: true, // e.g. "2026-W48"
    },
    providerId: {
      type: Number,
      required: true,
      index: true,
    },
    providerName: {
      type: String,
      required: true,
    },
    titles: {
      type: [SpotlightItemSchema],
      default: [], // exactly 4 titles
    },
    createdAt: {
      type: Date,
      default: Date.now,
      index: { expires: '14d' }, // 14-day TTL auto-purge
    },
  },
  { timestamps: true }
);

// Compound index so each provider only has 1 record per week
OttWeeklySpotlightSchema.index({ weekKey: 1, providerId: 1 }, { unique: true });

export const OttWeeklySpotlight = mongoose.model('OttWeeklySpotlight', OttWeeklySpotlightSchema);

// ── 2. OttFeaturedHistory (Permanent log without TTL to prevent repeats) ──
const OttFeaturedHistorySchema = new mongoose.Schema(
  {
    providerId: {
      type: Number,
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
    featuredAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

// Compound unique index to prevent duplicate logging
OttFeaturedHistorySchema.index({ providerId: 1, tmdbId: 1 }, { unique: true });

export const OttFeaturedHistory = mongoose.model('OttFeaturedHistory', OttFeaturedHistorySchema);
