import mongoose from 'mongoose';

const MovieSummarySchema = new mongoose.Schema(
  {
    tmdbId: { type: Number },
    id: { type: Number },
    mediaType: { type: String, default: 'movie' },
    isAnime: { type: Boolean, default: false },
    title: { type: String },
    name: { type: String },
    overview: { type: String, default: '' },
    posterPath: { type: String, default: null },
    backdropPath: { type: String, default: null },
    profilePath: { type: String, default: null },
    releaseDate: { type: String, default: '' },
    voteAverage: { type: Number, default: 0 },
    voteCount: { type: Number, default: 0 },
    genreIds: { type: [Number], default: [] },
    knownForDepartment: { type: String, default: '' },
    knownFor: { type: String, default: '' },
    knownForTitles: { type: [mongoose.Schema.Types.Mixed], default: [] },
    popularity: { type: Number, default: 0 },
  },
  { _id: false }
);

const SearchCacheSchema = new mongoose.Schema(
  {
    cacheKey: {
      type: String,
      required: true,
      unique: true,
      index: true, // Normalized: e.g. "search_multi:inception:p1"
    },
    category: {
      type: String,
      default: 'content',
      index: true,
    },
    query: {
      type: String,
      default: '',
    },
    page: {
      type: Number,
      default: 1,
    },
    totalPages: {
      type: Number,
      default: 1,
    },
    totalResults: {
      type: Number,
      default: 0,
    },
    results: {
      type: [MovieSummarySchema],
      default: [],
    },
    expiresAt: {
      type: Date,
      default: () => new Date(Date.now() + 10 * 60 * 1000),
      index: { expires: 0 }, // Dynamic per-category MongoDB TTL
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
  }
);

export const SearchCache = mongoose.model('SearchCache', SearchCacheSchema);
