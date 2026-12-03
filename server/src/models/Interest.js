import mongoose from 'mongoose';

const InterestSchema = new mongoose.Schema(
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
  },
  { timestamps: true }
);

InterestSchema.index({ user: 1, tmdbId: 1, mediaType: 1 }, { unique: true });
InterestSchema.index({ tmdbId: 1, mediaType: 1, createdAt: -1 });
InterestSchema.index({ createdAt: -1 });
InterestSchema.index({ user: 1, createdAt: -1 });

export const Interest = mongoose.model('Interest', InterestSchema);
