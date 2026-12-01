import mongoose from 'mongoose';

const CastMemberSchema = new mongoose.Schema(
  {
    id: { type: Number, required: true },
    name: { type: String, required: true },
    character: { type: String, default: '' },
    profilePath: { type: String, default: null },
  },
  { _id: false }
);

const CrewMemberSchema = new mongoose.Schema(
  {
    id: { type: Number },
    name: { type: String, required: true },
    job: { type: String, default: '' },
    profilePath: { type: String, default: null },
  },
  { _id: false }
);

const BookingProviderSchema = new mongoose.Schema(
  {
    name: { type: String, required: true },
    url: { type: String, required: true },
    logo: { type: String, default: null },
  },
  { _id: false }
);

const MovieSchema = new mongoose.Schema(
  {
    tmdbId: {
      type: Number,
      required: true,
      index: true,
    },
    mediaType: {
      type: String,
      enum: ['movie', 'tv'],
      default: 'movie',
      index: true,
    },
    imdbId: {
      type: String,
      default: null,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    overview: {
      type: String,
      default: '',
    },
    posterPath: {
      type: String,
      default: null, // Relative path only (e.g. /or06FN3Dka5tukK1e9sl16pB3iy.jpg)
    },
    backdropPath: {
      type: String,
      default: null,
    },
    releaseDate: {
      type: String,
      default: '',
    },
    runtime: {
      type: Number,
      default: null,
    },
    genres: {
      type: [String],
      default: [],
    },
    director: {
      id: { type: Number, default: null },
      name: { type: String, default: '' },
      profilePath: { type: String, default: null },
    },
    crew: {
      type: [CrewMemberSchema],
      default: [],
    },
    country: {
      type: String,
      default: 'USA',
    },
    language: {
      type: String,
      default: 'English',
    },
    originalLanguage: {
      type: String,
      default: '',
    },
    status: {
      type: String,
      default: '',
    },
    ageRating: {
      type: String,
      default: '16+',
    },
    tags: {
      type: [String],
      default: [],
    },
    productionCompanies: {
      type: [mongoose.Schema.Types.Mixed],
      default: [],
    },
    inTheaters: {
      type: Boolean,
      default: false,
    },
    ticketUrl: {
      type: String,
      default: null,
    },
    bookingProviders: {
      type: [BookingProviderSchema],
      default: [],
    },
    voteAverage: {
      type: Number,
      default: 0,
    },
    voteCount: {
      type: Number,
      default: 0,
    },
    cast: {
      type: [CastMemberSchema],
      default: [], // Top cast members
    },
    trailerKey: {
      type: String,
      default: null, // YouTube video key
    },
    // TV Series specific fields
    seasons: {
      type: [
        {
          id: Number,
          name: String,
          seasonNumber: Number,
          episodeCount: Number,
          airDate: String,
          airYear: Number,
          posterPath: String,
          overview: String,
          voteAverage: Number,
        },
      ],
      default: [],
    },
    numberOfSeasons: {
      type: Number,
      default: 1,
    },
    createdBy: {
      type: [
        {
          id: Number,
          name: String,
          profilePath: String,
        },
      ],
      default: [],
    },
    networks: {
      type: [
        {
          id: Number,
          name: String,
          logoPath: String,
        },
      ],
      default: [],
    },
    watchProviders: {
      type: [
        {
          providerId: Number,
          providerName: String,
          logoPath: String,
          type: { type: String, default: 'flatrate' },
          url: String,
        },
      ],
      default: [],
    },
    cachedAt: {
      type: Date,
      default: Date.now,
      index: { expires: '30d' }, // MongoDB TTL: 30 days auto-purge
    },
  },
  {
    timestamps: true,
  }
);

// Compound index to support both Movies and TV series with the same TMDB ID
MovieSchema.index({ tmdbId: 1, mediaType: 1 }, { unique: true });

export const Movie = mongoose.model('Movie', MovieSchema);
