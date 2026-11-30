import mongoose from 'mongoose';

const ContributionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true,
    },
    type: {
      type: String,
      enum: ['metadata_correction', 'missing_info', 'media_suggestion'],
      default: 'metadata_correction',
      required: true,
    },
    mediaTitle: {
      type: String,
      required: true,
      trim: true,
    },
    tmdbId: {
      type: Number,
      default: null,
    },
    mediaType: {
      type: String,
      enum: ['movie', 'tv'],
      default: 'movie',
    },
    description: {
      type: String,
      required: true,
      trim: true,
      maxlength: 2000,
    },
    status: {
      type: String,
      enum: ['pending', 'approved', 'rejected'],
      default: 'pending',
      index: true,
    },
    adminNotes: {
      type: String,
      default: null,
    },
  },
  { timestamps: true }
);

ContributionSchema.index({ user: 1, createdAt: -1 });

export const Contribution = mongoose.model('Contribution', ContributionSchema);
