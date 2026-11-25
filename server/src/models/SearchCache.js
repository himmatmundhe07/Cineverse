import mongoose from 'mongoose';

const MovieSummarySchema = new mongoose.Schema(
  {
    tmdbId: { type: Number, required: true },
    title: { type: String, required: true },
    overview: { type: String, default: '' },
    posterPath: { type: String, default: null },
    backdropPath: { type: String, default: null },
    releaseDate: { type: String, default: '' },
    voteAverage: { type: Number, default: 0 },
    voteCount: { type: Number, default: 0 },
    genreIds: { type: [Number], default: [] },
  },
  { _id: false }
);

const SearchCacheSchema = new mongoose.Schema(
  {
    cacheKey: {
      type: String,
      required: true,
      unique: true,
      index: true, // Normalized: e.g. "search:inception:p1"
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
    createdAt: {
      type: Date,
      default: Date.now,
      index: { expires: '12h' }, // MongoDB TTL: 12 hours
    },
  },
  {
    timestamps: true,
  }
);

export const SearchCache = mongoose.model('SearchCache', SearchCacheSchema);
