import mongoose from 'mongoose';

const PersonCreditSchema = new mongoose.Schema(
  {
    tmdbId: { type: Number, required: true },
    mediaType: { type: String, enum: ['movie', 'tv'], required: true },
    title: { type: String, required: true },
    posterPath: { type: String, default: null },
    releaseDate: { type: String, default: '' },
    voteAverage: { type: Number, default: 0 },
    voteCount: { type: Number, default: 0 },
    popularity: { type: Number, default: 0 },
    character: { type: String, default: '' },
    job: { type: String, default: '' },
    department: { type: String, default: '' },
    episodeCount: { type: Number, default: 0 },
  },
  { _id: false }
);

const PersonSchema = new mongoose.Schema(
  {
    tmdbId: {
      type: Number,
      required: true,
      unique: true,
      index: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
    },
    biography: {
      type: String,
      default: '',
    },
    birthday: {
      type: String,
      default: null,
    },
    deathday: {
      type: String,
      default: null,
    },
    placeOfBirth: {
      type: String,
      default: null,
    },
    knownForDepartment: {
      type: String,
      default: 'Acting',
    },
    alsoKnownAs: {
      type: [String],
      default: [],
    },
    gender: {
      type: Number,
      default: 0, // 0=Not set, 1=Female, 2=Male, 3=Non-binary
    },
    profilePath: {
      type: String,
      default: null,
    },
    popularity: {
      type: Number,
      default: 0,
    },
    homepage: {
      type: String,
      default: null,
    },
    imdbId: {
      type: String,
      default: null,
    },
    externalIds: {
      imdbId: { type: String, default: null },
      instagramId: { type: String, default: null },
      twitterId: { type: String, default: null },
      facebookId: { type: String, default: null },
      wikidataId: { type: String, default: null },
    },
    knownFor: {
      type: [PersonCreditSchema],
      default: [],
    },
    credits: {
      cast: { type: [PersonCreditSchema], default: [] },
      crew: { type: [PersonCreditSchema], default: [] },
    },
    cachedAt: {
      type: Date,
      default: Date.now,
      index: { expires: '14d' }, // MongoDB TTL: 14 days auto-purge
    },
  },
  {
    timestamps: true,
  }
);

export const Person = mongoose.model('Person', PersonSchema);
