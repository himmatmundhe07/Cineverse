import mongoose from 'mongoose';

const CollectionItemSchema = new mongoose.Schema(
  {
    tmdbId: { type: Number, required: true },
    mediaType: { type: String, enum: ['movie', 'tv'], default: 'movie' },
    title: { type: String, required: true },
    posterPath: { type: String, default: null },
    addedAt: { type: Date, default: Date.now },
  },
  { _id: false }
);

const CollectionSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
    },
    description: {
      type: String,
      default: '',
    },
    coverImageUrl: {
      type: String,
      default: null,
    },
    visibility: {
      type: String,
      enum: ['public', 'private'],
      default: 'public',
      index: true,
    },
    isRanked: {
      type: Boolean,
      default: false,
    },
    items: {
      type: [CollectionItemSchema],
      default: [],
    },
    itemCount: {
      type: Number,
      default: 0,
    },
    likes: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User' }],
    likesCount: {
      type: Number,
      default: 0,
    },
    savedBy: [{ type: mongoose.Schema.Types.ObjectId, ref: 'User', index: true }],
  },
  { timestamps: true }
);

CollectionSchema.index({ visibility: 1, 'items.tmdbId': 1 });
CollectionSchema.index({ visibility: 1, title: 1, likesCount: -1 });
CollectionSchema.index({ owner: 1, visibility: 1, createdAt: -1 });
CollectionSchema.index({ visibility: 1, 'items.tmdbId': 1, 'items.mediaType': 1, likesCount: -1 });

export const Collection = mongoose.model('Collection', CollectionSchema);
