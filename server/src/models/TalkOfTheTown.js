import mongoose from 'mongoose';

// ── 1. TalkCandidate: Cached pool of active candidates across all streams ──
const talkCandidateSchema = new mongoose.Schema(
  {
    tmdbId: { type: Number, required: true },
    mediaType: { type: String, enum: ['movie', 'tv'], required: true },
    title: { type: String, required: true },
    industryBucket: {
      type: String,
      enum: ['hollywood_western', 'hollywood', 'bollywood', 'south_indian', 'regional_indian', 'indian_tv', 'global_other'],
      required: true,
    },
    collectionId: { type: Number, default: null }, // TMDB belongs_to_collection.id (used for franchise capping)
    originalLanguage: { type: String, default: 'en' },
    originCountry: [{ type: String }],
    genres: [{ type: String }],
    releaseDate: { type: String, default: '' },
    posterPath: { type: String, default: null },
    backdropPath: { type: String, default: null },
    latestPopularity: { type: Number, default: 0 },
    latestVoteCount: { type: Number, default: 0 },
    latestVoteAverage: { type: Number, default: 0 },
    hasRecentTrailer: { type: Boolean, default: false },
    recentTrailerPublishedAt: { type: Date, default: null },
    lastIngestedAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

talkCandidateSchema.index({ tmdbId: 1, mediaType: 1 }, { unique: true });
talkCandidateSchema.index({ industryBucket: 1 });
talkCandidateSchema.index({ latestPopularity: -1 });

// ── 2. PopularitySnapshot: Time-series record for velocity & sustained interest ──
const popularitySnapshotSchema = new mongoose.Schema({
  tmdbId: { type: Number, required: true },
  mediaType: { type: String, enum: ['movie', 'tv'], required: true },
  timestamp: {
    type: Date,
    default: Date.now,
    expires: 1209600, // 14-day TTL auto-cleanup
  },
  popularity: { type: Number, required: true },
  voteCount: { type: Number, required: true },
  voteAverage: { type: Number, required: true },
});

popularitySnapshotSchema.index({ tmdbId: 1, mediaType: 1, timestamp: -1 });

// ── 3. TalkOfTownResult: Active computed ranking set served to clients ──
const talkOfTownResultSchema = new mongoose.Schema({
  computedAt: {
    type: Date,
    default: Date.now,
    expires: 2592000, // 30-day TTL auto-cleanup
  },
  titles: [
    {
      tmdbId: { type: Number, required: true },
      mediaType: { type: String, enum: ['movie', 'tv'], required: true },
      title: { type: String, required: true },
      posterPath: { type: String, default: null },
      backdropPath: { type: String, default: null },
      releaseDate: { type: String, default: '' },
      releaseYear: { type: Number, default: new Date().getFullYear() },
      industryBucket: { type: String, required: true },
      collectionId: { type: Number, default: null },
      originalLanguage: { type: String, default: 'en' },
      genres: [{ type: String }],
      buzzBadge: { type: String, required: true },
      buzzScore: { type: Number, required: true },
      scoringMode: { type: String, enum: ['standard', 'cold_start'], default: 'standard' },
      scoreBreakdown: {
        popularityScore: { type: Number, default: 0 },
        velocityScore: { type: Number, default: 0 },
        sustainedScore: { type: Number, default: 0 },
        freshnessScore: { type: Number, default: 0 },
        receptionScore: { type: Number, default: 0 },
      },
      communityStats: {
        interestedCount: { type: Number, default: 0 },
        averageStars: { type: Number, default: 0 },
        totalRatings: { type: Number, default: 0 },
      },
    },
  ],
});

talkOfTownResultSchema.index({ computedAt: -1 });

// ── 4. TalkAdminOverride: Editorial pins, bans, and custom badges ──
const talkAdminOverrideSchema = new mongoose.Schema(
  {
    tmdbId: { type: Number, required: true },
    mediaType: { type: String, enum: ['movie', 'tv'], required: true },
    action: { type: String, enum: ['pin', 'exclude'], required: true },
    pinPosition: { type: Number, min: 1, max: 10, default: null },
    customBadge: { type: String, default: null },
    active: { type: Boolean, default: true },
  },
  { timestamps: true }
);

talkAdminOverrideSchema.index({ tmdbId: 1, mediaType: 1 }, { unique: true });

export const TalkCandidate = mongoose.model('TalkCandidate', talkCandidateSchema);
export const PopularitySnapshot = mongoose.model('PopularitySnapshot', popularitySnapshotSchema);
export const TalkOfTownResult = mongoose.model('TalkOfTownResult', talkOfTownResultSchema);
export const TalkAdminOverride = mongoose.model('TalkAdminOverride', talkAdminOverrideSchema);
