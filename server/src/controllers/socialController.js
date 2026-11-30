import User from '../models/User.js';
import { Review, Comment } from '../models/Review.js';
import { Watchlist } from '../models/Watchlist.js';
import { Interest } from '../models/Interest.js';
import { Collection } from '../models/Collection.js';
import { WatchHistory } from '../models/WatchHistory.js';
import { Contribution } from '../models/Contribution.js';
import { createNotification } from '../services/notificationService.js';
import { getMovieDetails } from '../services/tmdbService.js';

/**
 * POST /api/social/follow/:targetUserId
 */
export async function followUser(req, res) {
  try {
    const currentUserId = req.user._id;
    const { targetUserId } = req.params;

    if (currentUserId.toString() === targetUserId.toString()) {
      return res.status(400).json({ success: false, message: 'You cannot follow yourself' });
    }

    const targetUser = await User.findById(targetUserId);
    if (!targetUser) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Add to following / followers
    await Promise.all([
      User.findByIdAndUpdate(currentUserId, { $addToSet: { following: targetUserId } }),
      User.findByIdAndUpdate(targetUserId, { $addToSet: { followers: currentUserId } }),
    ]);

    // Send Notification automatically
    await createNotification({
      recipientId: targetUser._id,
      senderId: currentUserId,
      type: 'follow',
      title: `${req.user.fullName || req.user.username} started following you.`,
      message: `@${req.user.username} is now following your Cineverse activity.`,
      userAvatar: req.user.picture || null,
      data: { userId: currentUserId.toString() },
    });

    return res.json({
      success: true,
      message: `Now following @${targetUser.username}`,
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] followUser error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * POST /api/social/reviews
 */
export async function createReview(req, res) {
  try {
    const userId = req.user._id;
    const {
      tmdbId,
      mediaType = 'movie',
      seasonNumber = null,
      movieTitle,
      moviePoster,
      rating,
      content,
      verdict = 'go_for_it',
      isSpoiler = false,
    } = req.body;

    if (!tmdbId || !movieTitle || !content) {
      return res.status(400).json({ success: false, message: 'tmdbId, movieTitle and content are required' });
    }

    const numericId = Number(tmdbId);
    const parsedSeasonNumber = (mediaType === 'tv' && seasonNumber !== undefined && seasonNumber !== null && seasonNumber !== '')
      ? Number(seasonNumber)
      : null;

    // One-vote-per-user: check if user already reviewed this media item (or this specific season for TV)
    const existingReview = await Review.findOne({
      user: userId,
      tmdbId: numericId,
      mediaType,
      seasonNumber: parsedSeasonNumber,
    });

    let review;
    let isUpdated = false;

    if (existingReview) {
      existingReview.content = content.trim();
      existingReview.verdict = verdict;
      existingReview.isSpoiler = Boolean(isSpoiler);
      if (rating) existingReview.rating = rating;
      existingReview.movieTitle = movieTitle;
      if (moviePoster) existingReview.moviePoster = moviePoster;
      existingReview.updatedAt = new Date();
      await existingReview.save();
      review = existingReview;
      isUpdated = true;
    } else {
      review = await Review.create({
        user: userId,
        tmdbId: numericId,
        mediaType,
        seasonNumber: parsedSeasonNumber,
        movieTitle,
        moviePoster,
        rating: rating || 8,
        verdict,
        isSpoiler: Boolean(isSpoiler),
        content: content.trim(),
      });
      await User.findByIdAndUpdate(userId, { $inc: { reviewsCount: 1 } });
    }

    const populated = await Review.findById(review._id).populate('user', 'fullName username picture');

    return res.status(isUpdated ? 200 : 201).json({
      success: true,
      review: populated,
      isUpdated,
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] createReview error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * GET /api/social/reviews/movie/:tmdbId
 * Computes genuine sentiment distribution exclusively from active database reviews.
 * Strictly zero dummy votes or seeded reviews.
 * Scoped by seasonNumber for TV series when ?season= is specified.
 */
export async function getMovieReviews(req, res) {
  try {
    const { tmdbId } = req.params;
    const mediaType = req.query.type || 'movie';
    const seasonQuery = req.query.season !== undefined && req.query.season !== null && req.query.season !== ''
      ? Number(req.query.season)
      : null;
    const numericId = Number(tmdbId);

    const query = { tmdbId: numericId, mediaType };
    if (mediaType === 'tv' && seasonQuery !== null) {
      query.seasonNumber = seasonQuery;
    }

    const dbReviews = await Review.find(query)
      .populate('user', 'fullName username picture')
      .sort({ createdAt: -1 });

    const totalVotes = dbReviews.length;
    const counts = { perfection: 0, go_for_it: 0, timepass: 0, skip: 0 };

    for (const r of dbReviews) {
      const v = r.verdict;
      if (counts[v] !== undefined) {
        counts[v] += 1;
      } else {
        counts.go_for_it += 1;
      }
    }

    let perfectionPct = 0;
    let goForItPct = 0;
    let timepassPct = 0;
    let skipPct = 0;
    let dominantCategory = 'go_for_it';
    let dominantScore = 0;
    let positiveVotes = 0;

    if (totalVotes > 0) {
      perfectionPct = Math.round((counts.perfection / totalVotes) * 100);
      goForItPct = Math.round((counts.go_for_it / totalVotes) * 100);
      timepassPct = Math.round((counts.timepass / totalVotes) * 100);
      skipPct = Math.max(0, 100 - perfectionPct - goForItPct - timepassPct);

      const categoryPcts = [
        { category: 'perfection', pct: perfectionPct, count: counts.perfection },
        { category: 'go_for_it', pct: goForItPct, count: counts.go_for_it },
        { category: 'timepass', pct: timepassPct, count: counts.timepass },
        { category: 'skip', pct: skipPct, count: counts.skip },
      ];
      categoryPcts.sort((a, b) => b.pct - a.pct);
      dominantCategory = categoryPcts[0].category;
      dominantScore = categoryPcts[0].pct;
      positiveVotes = counts.go_for_it + counts.perfection;
    }

    // For TV series, compute aggregate summary per season for season cards
    let seasonsSummary = {};
    if (mediaType === 'tv') {
      const seasonAggr = await Review.aggregate([
        { $match: { tmdbId: numericId, mediaType: 'tv' } },
        {
          $group: {
            _id: '$seasonNumber',
            reviewCount: { $sum: 1 },
            perfection: { $sum: { $cond: [{ $eq: ['$verdict', 'perfection'] }, 1, 0] } },
            go_for_it: { $sum: { $cond: [{ $eq: ['$verdict', 'go_for_it'] }, 1, 0] } },
            timepass: { $sum: { $cond: [{ $eq: ['$verdict', 'timepass'] }, 1, 0] } },
            skip: { $sum: { $cond: [{ $eq: ['$verdict', 'skip'] }, 1, 0] } },
          },
        },
      ]);

      for (const s of seasonAggr) {
        const sNum = s._id !== null ? s._id : 1;
        const sentiments = [
          { name: 'Perfection', count: s.perfection },
          { name: 'Go For It', count: s.go_for_it },
          { name: 'Timepass', count: s.timepass },
          { name: 'Skip', count: s.skip },
        ];
        sentiments.sort((a, b) => b.count - a.count);
        seasonsSummary[sNum] = {
          reviewCount: s.reviewCount,
          dominantSentiment: s.reviewCount > 0 ? sentiments[0].name : null,
        };
      }
    }

    return res.json({
      success: true,
      meter: {
        score: dominantScore,
        dominantCategory,
        totalVotes,
        positiveVotes,
        breakdown: {
          perfection: { percentage: perfectionPct, count: counts.perfection },
          go_for_it: { percentage: goForItPct, count: counts.go_for_it },
          timepass: { percentage: timepassPct, count: counts.timepass },
          skip: { percentage: skipPct, count: counts.skip },
        },
      },
      reviews: dbReviews, // Genuine database reviews only
      seasonsSummary,
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] getMovieReviews error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * GET /api/social/reviews/:id
 */
export async function getReviewDetails(req, res) {
  try {
    const { id } = req.params;
    const review = await Review.findById(id).populate('user', 'fullName username picture');
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }

    const comments = await Comment.find({ review: id })
      .populate('user', 'fullName username picture')
      .sort({ createdAt: 1 });

    return res.json({
      success: true,
      review,
      comments,
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] getReviewDetails error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * POST /api/social/reviews/:id/like
 */
export async function likeReview(req, res) {
  try {
    const userId = req.user._id;
    const { id } = req.params;

    const review = await Review.findById(id);
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }

    const alreadyLiked = review.likes.some((u) => u.toString() === userId.toString());
    if (!alreadyLiked) {
      review.likes.push(userId);
      await review.save();

      // Trigger like notification to review author if not liking own review
      if (review.user.toString() !== userId.toString()) {
        await createNotification({
          recipientId: review.user,
          senderId: userId,
          type: 'review_like',
          title: `${req.user.fullName || req.user.username} liked your review.`,
          message: `${req.user.fullName || req.user.username} liked your review of ${review.movieTitle}.`,
          posterPath: review.moviePoster,
          userAvatar: req.user.picture || null,
          data: {
            reviewId: review._id.toString(),
            tmdbId: review.tmdbId,
            mediaType: review.mediaType,
          },
        });
      }
    }

    return res.json({
      success: true,
      likesCount: review.likes.length,
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] likeReview error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * POST /api/social/reviews/:id/comments
 */
export async function commentOnReview(req, res) {
  try {
    const userId = req.user._id;
    const { id } = req.params;
    const { content, parentCommentId } = req.body;

    if (!content || !content.trim()) {
      return res.status(400).json({ success: false, message: 'Comment content is required' });
    }

    const review = await Review.findById(id);
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found' });
    }

    const comment = await Comment.create({
      review: id,
      user: userId,
      parentComment: parentCommentId || null,
      content: content.trim(),
    });

    review.commentsCount += 1;
    await review.save();

    // Check if reply to comment vs comment on review
    if (parentCommentId) {
      const parentComment = await Comment.findById(parentCommentId);
      if (parentComment && parentComment.user.toString() !== userId.toString()) {
        await createNotification({
          recipientId: parentComment.user,
          senderId: userId,
          type: 'comment_reply',
          title: `${req.user.fullName || req.user.username} replied to your comment.`,
          message: `${req.user.fullName || req.user.username} replied: "${content.trim().substring(0, 60)}..."`,
          posterPath: review.moviePoster,
          userAvatar: req.user.picture || null,
          data: {
            reviewId: review._id.toString(),
            commentId: comment._id.toString(),
            tmdbId: review.tmdbId,
            mediaType: review.mediaType,
          },
        });
      }
    } else if (review.user.toString() !== userId.toString()) {
      // Normal comment on review author's review
      await createNotification({
        recipientId: review.user,
        senderId: userId,
        type: 'review_comment',
        title: `${req.user.fullName || req.user.username} commented on your review.`,
        message: `${req.user.fullName || req.user.username} commented: "${content.trim().substring(0, 60)}..." on ${review.movieTitle}`,
        posterPath: review.moviePoster,
        userAvatar: req.user.picture || null,
        data: {
          reviewId: review._id.toString(),
          commentId: comment._id.toString(),
          tmdbId: review.tmdbId,
          mediaType: review.mediaType,
        },
      });
    }

    return res.status(201).json({
      success: true,
      comment,
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] commentOnReview error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * POST /api/social/watchlist
 */
export async function addToWatchlist(req, res) {
  try {
    const userId = req.user._id;
    const { tmdbId, mediaType = 'movie', priority = 'someday', title, posterPath, releaseDate, trailerKey } = req.body;

    if (!tmdbId || !title) {
      return res.status(400).json({ success: false, message: 'tmdbId and title are required' });
    }

    const watchlistItem = await Watchlist.findOneAndUpdate(
      { user: userId, tmdbId: Number(tmdbId), mediaType },
      {
        user: userId,
        tmdbId: Number(tmdbId),
        mediaType,
        priority: ['asap', 'weekend', 'someday'].includes(priority) ? priority : 'someday',
        title,
        posterPath: posterPath || null,
        releaseDate: releaseDate || '',
        trailerKey: trailerKey || null,
      },
      { upsert: true, new: true }
    );

    const count = await Watchlist.countDocuments({ user: userId });
    await User.findByIdAndUpdate(userId, { watchlistCount: count });

    return res.json({
      success: true,
      watchlistItem,
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] addToWatchlist error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * PATCH /api/social/watchlist/:tmdbId/priority
 */
export async function updateWatchlistPriority(req, res) {
  try {
    const userId = req.user._id;
    const { tmdbId } = req.params;
    const { priority, mediaType = 'movie' } = req.body;

    if (!['asap', 'weekend', 'someday'].includes(priority)) {
      return res.status(400).json({ success: false, message: 'Invalid priority value' });
    }

    const item = await Watchlist.findOneAndUpdate(
      { user: userId, tmdbId: Number(tmdbId), mediaType },
      { priority },
      { new: true }
    );

    if (!item) {
      return res.status(404).json({ success: false, message: 'Watchlist item not found' });
    }

    return res.json({
      success: true,
      watchlistItem: item,
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] updateWatchlistPriority error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * GET /api/social/watchlist
 */
export async function getWatchlist(req, res) {
  try {
    const userId = req.user._id;
    const watchlist = await Watchlist.find({ user: userId }).sort({ createdAt: -1 });

    return res.json({
      success: true,
      watchlist,
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] getWatchlist error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * DELETE /api/social/watchlist/:tmdbId
 */
export async function removeFromWatchlist(req, res) {
  try {
    const userId = req.user._id;
    const { tmdbId } = req.params;
    const mediaType = req.query.type || 'movie';

    await Watchlist.findOneAndDelete({
      user: userId,
      tmdbId: Number(tmdbId),
      mediaType,
    });

    const count = await Watchlist.countDocuments({ user: userId });
    await User.findByIdAndUpdate(userId, { watchlistCount: count });

    return res.json({
      success: true,
      message: 'Removed from watchlist',
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] removeFromWatchlist error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * GET /api/social/interest/:tmdbId
 */
export async function getInterestStatus(req, res) {
  try {
    const { tmdbId } = req.params;
    const mediaType = req.query.type || 'movie';
    const numericId = Number(tmdbId);

    const count = await Interest.countDocuments({ tmdbId: numericId, mediaType });
    let isInterested = false;

    if (req.user?._id) {
      const exists = await Interest.exists({
        user: req.user._id,
        tmdbId: numericId,
        mediaType,
      });
      isInterested = !!exists;
    }

    return res.json({
      success: true,
      isInterested,
      interestedCount: count,
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] getInterestStatus error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * POST /api/social/interest/:tmdbId
 */
export async function toggleInterest(req, res) {
  try {
    const userId = req.user._id;
    const { tmdbId } = req.params;
    const mediaType = req.body.mediaType || req.query.type || 'movie';
    const numericId = Number(tmdbId);

    const existing = await Interest.findOne({
      user: userId,
      tmdbId: numericId,
      mediaType,
    });

    let isInterested = false;

    if (existing) {
      await Interest.deleteOne({ _id: existing._id });
      isInterested = false;
    } else {
      await Interest.create({
        user: userId,
        tmdbId: numericId,
        mediaType,
      });
      isInterested = true;
    }

    const count = await Interest.countDocuments({ tmdbId: numericId, mediaType });

    return res.json({
      success: true,
      isInterested,
      interestedCount: count,
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] toggleInterest error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * GET /api/social/collections/media/:tmdbId
 */
export async function getPublicCollectionsForMedia(req, res) {
  try {
    const { tmdbId } = req.params;
    const numericId = Number(tmdbId);

    const collections = await Collection.find({
      visibility: 'public',
      'items.tmdbId': numericId,
    })
      .populate('owner', 'username fullName picture')
      .sort({ likesCount: -1, updatedAt: -1 })
      .limit(10)
      .lean();

    return res.json({
      success: true,
      collections,
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] getPublicCollectionsForMedia error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * GET /api/social/collections/mine
 */
export async function getMyCollections(req, res) {
  try {
    const userId = req.user._id;
    const collections = await Collection.find({ owner: userId })
      .sort({ updatedAt: -1 })
      .lean();

    return res.json({
      success: true,
      collections,
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] getMyCollections error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * POST /api/social/collections
 */
export async function createCollection(req, res) {
  try {
    const userId = req.user._id;
    const { title, description = '', visibility = 'public', initialItem } = req.body;

    if (!title || !title.trim()) {
      return res.status(400).json({ success: false, message: 'Collection title is required' });
    }

    const items = [];
    let coverImageUrl = null;

    if (initialItem && initialItem.tmdbId) {
      items.push({
        tmdbId: Number(initialItem.tmdbId),
        mediaType: initialItem.mediaType || 'movie',
        title: initialItem.title || '',
        posterPath: initialItem.posterPath || null,
        addedAt: new Date(),
      });
      coverImageUrl = initialItem.posterPath || null;
    }

    const collection = await Collection.create({
      owner: userId,
      title: title.trim(),
      description: description.trim(),
      visibility: visibility === 'private' ? 'private' : 'public',
      items,
      itemCount: items.length,
      coverImageUrl,
    });

    return res.status(201).json({
      success: true,
      collection,
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] createCollection error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * POST /api/social/collections/:id/toggle-item
 */
export async function toggleItemInCollection(req, res) {
  try {
    const userId = req.user._id;
    const { id } = req.params;
    const { tmdbId, mediaType = 'movie', title = '', posterPath = null } = req.body;

    const collection = await Collection.findOne({ _id: id, owner: userId });
    if (!collection) {
      return res.status(404).json({ success: false, message: 'Collection not found' });
    }

    const numericId = Number(tmdbId);
    const itemIndex = collection.items.findIndex(
      (it) => it.tmdbId === numericId && it.mediaType === mediaType
    );

    let isInCollection = false;

    if (itemIndex > -1) {
      // Remove item
      collection.items.splice(itemIndex, 1);
      isInCollection = false;
    } else {
      // Add item
      collection.items.push({
        tmdbId: numericId,
        mediaType,
        title,
        posterPath,
        addedAt: new Date(),
      });
      if (!collection.coverImageUrl && posterPath) {
        collection.coverImageUrl = posterPath;
      }
      isInCollection = true;
    }

    collection.itemCount = collection.items.length;
    await collection.save();

    return res.json({
      success: true,
      isInCollection,
      collection,
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] toggleItemInCollection error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * GET /api/social/collections/saved
 */
export async function getSavedCollections(req, res) {
  try {
    const userId = req.user._id;
    const collections = await Collection.find({ savedBy: userId })
      .populate('owner', 'username fullName picture')
      .sort({ updatedAt: -1 })
      .lean();

    return res.json({
      success: true,
      collections,
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] getSavedCollections error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * POST /api/social/collections/:id/save
 */
export async function toggleSaveCollection(req, res) {
  try {
    const userId = req.user._id;
    const { id } = req.params;

    const collection = await Collection.findById(id);
    if (!collection) {
      return res.status(404).json({ success: false, message: 'Collection not found' });
    }

    const savedIndex = collection.savedBy.findIndex(
      (uId) => uId.toString() === userId.toString()
    );

    let isSaved = false;
    if (savedIndex > -1) {
      collection.savedBy.splice(savedIndex, 1);
      isSaved = false;
    } else {
      collection.savedBy.push(userId);
      isSaved = true;
    }

    await collection.save();

    return res.json({
      success: true,
      isSaved,
      collection,
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] toggleSaveCollection error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * DELETE /api/social/collections/:id
 */
export async function deleteCollection(req, res) {
  try {
    const userId = req.user._id;
    const { id } = req.params;

    const deleted = await Collection.findOneAndDelete({ _id: id, owner: userId });
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Collection not found or unauthorized' });
    }

    return res.json({
      success: true,
      message: 'Collection deleted successfully',
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] deleteCollection error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * PUT /api/social/collections/:id
 */
export async function updateCollection(req, res) {
  try {
    const userId = req.user._id;
    const { id } = req.params;
    const { title, description, visibility, coverImageUrl } = req.body;

    const collection = await Collection.findOne({ _id: id, owner: userId });
    if (!collection) {
      return res.status(404).json({ success: false, message: 'Collection not found or unauthorized' });
    }

    if (title && title.trim()) collection.title = title.trim();
    if (description !== undefined) collection.description = description.trim();
    if (visibility && ['public', 'private'].includes(visibility)) collection.visibility = visibility;
    if (coverImageUrl !== undefined) collection.coverImageUrl = coverImageUrl;

    await collection.save();

    return res.json({
      success: true,
      collection,
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] updateCollection error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * POST /api/social/watch-history
 */
export async function addToWatchHistory(req, res) {
  try {
    const userId = req.user._id;
    const { tmdbId, mediaType = 'movie', seasonNumber = null, title, posterPath, releaseDate } = req.body;

    if (!tmdbId || !title) {
      return res.status(400).json({ success: false, message: 'tmdbId and title are required' });
    }

    const historyItem = await WatchHistory.findOneAndUpdate(
      {
        user: userId,
        tmdbId: Number(tmdbId),
        mediaType,
        seasonNumber: seasonNumber ? Number(seasonNumber) : null,
      },
      {
        user: userId,
        tmdbId: Number(tmdbId),
        mediaType,
        seasonNumber: seasonNumber ? Number(seasonNumber) : null,
        title,
        posterPath: posterPath || null,
        releaseDate: releaseDate || '',
        watchedAt: new Date(),
      },
      { upsert: true, new: true }
    );

    // If marked watched, also remove from watchlist
    await Watchlist.findOneAndDelete({
      user: userId,
      tmdbId: Number(tmdbId),
      mediaType,
    });
    const count = await Watchlist.countDocuments({ user: userId });
    await User.findByIdAndUpdate(userId, { watchlistCount: count });

    return res.status(201).json({
      success: true,
      historyItem,
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] addToWatchHistory error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * DELETE /api/social/watch-history/:tmdbId
 */
export async function removeFromWatchHistory(req, res) {
  try {
    const userId = req.user._id;
    const { tmdbId } = req.params;
    const mediaType = req.query.type || 'movie';

    await WatchHistory.deleteMany({
      user: userId,
      tmdbId: Number(tmdbId),
      mediaType,
    });

    return res.json({
      success: true,
      message: 'Removed from watch history',
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] removeFromWatchHistory error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * GET /api/social/watch-history
 * Returns user's viewing history grouped month-wise, enriched with user's sentiment reviews & watched seasons
 */
export async function getWatchHistory(req, res) {
  try {
    const userId = req.user._id;
    const mediaTypeFilter = req.query.type || 'all'; // all, movie, tv, anime
    const searchQuery = req.query.q ? req.query.q.trim().toLowerCase() : '';

    const query = { user: userId };
    if (mediaTypeFilter !== 'all') {
      query.mediaType = mediaTypeFilter === 'movies' ? 'movie' : (mediaTypeFilter === 'shows' ? 'tv' : mediaTypeFilter);
    }
    if (searchQuery) {
      query.title = { $regex: searchQuery, $options: 'i' };
    }

    const rawHistory = await WatchHistory.find(query)
      .sort({ watchedAt: -1 })
      .lean();

    // Deduplicate / aggregate by tmdbId + mediaType to group watched seasons for shows
    const tmdbIds = [...new Set(rawHistory.map((h) => h.tmdbId))];

    // Fetch user reviews for these titles to display genuine sentiment badges
    const userReviews = await Review.find({
      user: userId,
      tmdbId: { $in: tmdbIds },
    }).lean();

    const reviewMap = new Map(); // key: `${tmdbId}_${mediaType}_${seasonNumber || ''}`
    userReviews.forEach((rev) => {
      const key = `${rev.tmdbId}_${rev.mediaType}_${rev.seasonNumber != null ? rev.seasonNumber : ''}`;
      reviewMap.set(key, rev);
    });

    // Group items by unique title/show in the month they were watched
    const monthGroupMap = new Map(); // key: 'MONTH YYYY'

    const processedSeriesMonth = new Map(); // key: `${monthKey}_${tmdbId}` -> history item reference

    rawHistory.forEach((h) => {
      const date = new Date(h.watchedAt || h.createdAt);
      const monthNames = [
        'JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE',
        'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER',
      ];
      const monthKey = `${monthNames[date.getMonth()]} ${date.getFullYear()}`;

      if (!monthGroupMap.has(monthKey)) {
        monthGroupMap.set(monthKey, []);
      }

      const seriesKey = `${monthKey}_${h.tmdbId}_${h.mediaType}`;

      if (h.mediaType === 'tv' && processedSeriesMonth.has(seriesKey)) {
        // Append watched season to existing TV series item
        const existingItem = processedSeriesMonth.get(seriesKey);
        if (h.seasonNumber && !existingItem.watchedSeasons.includes(h.seasonNumber)) {
          existingItem.watchedSeasons.push(h.seasonNumber);
          existingItem.watchedSeasons.sort((a, b) => a - b);
        }
      } else {
        const itemReviewKey = `${h.tmdbId}_${h.mediaType}_${h.seasonNumber != null ? h.seasonNumber : ''}`;
        const movieReviewKey = `${h.tmdbId}_${h.mediaType}_`;
        const matchedReview = reviewMap.get(itemReviewKey) || reviewMap.get(movieReviewKey);

        const item = {
          _id: h._id,
          tmdbId: h.tmdbId,
          mediaType: h.mediaType,
          title: h.title,
          posterPath: h.posterPath,
          releaseDate: h.releaseDate,
          watchedAt: h.watchedAt,
          watchedSeasons: h.mediaType === 'tv' && h.seasonNumber ? [h.seasonNumber] : [],
          userVerdict: matchedReview ? matchedReview.verdict : null,
          reviewId: matchedReview ? matchedReview._id : null,
        };

        monthGroupMap.get(monthKey).push(item);
        if (h.mediaType === 'tv') {
          processedSeriesMonth.set(seriesKey, item);
        }
      }
    });

    const groups = [];
    monthGroupMap.forEach((items, monthTitle) => {
      groups.push({
        month: monthTitle,
        items,
      });
    });

    return res.json({
      success: true,
      groups,
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] getWatchHistory error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * GET /api/social/reviews/user/:userId?
 * Retrieves genuine user reviews with filters: verdict, mediaType, search, month/year for calendar
 */
export async function getUserReviews(req, res) {
  try {
    const targetUserId = req.params.userId || (req.user ? req.user._id : null);
    if (!targetUserId) {
      return res.status(400).json({ success: false, message: 'User ID is required' });
    }

    const { verdict, type, q, month, year } = req.query;

    const query = { user: targetUserId };

    // Verdict filter (perfection, go_for_it, timepass, skip)
    if (verdict && verdict !== 'all') {
      const normalizedVerdict = verdict.toLowerCase().replace(/\s+/g, '_');
      query.verdict = normalizedVerdict;
    }

    // Media type filter (movie, tv, anime)
    if (type && type !== 'all') {
      if (type === 'movies' || type === 'movie') {
        query.mediaType = 'movie';
      } else if (type === 'shows' || type === 'tv') {
        query.mediaType = 'tv';
      }
    }

    // Text search filter
    if (q && q.trim()) {
      query.movieTitle = { $regex: q.trim(), $options: 'i' };
    }

    // Calendar month & year filter
    if (year) {
      const numYear = parseInt(year, 10);
      if (month) {
        const numMonth = parseInt(month, 10);
        const start = new Date(numYear, numMonth - 1, 1, 0, 0, 0, 0);
        const end = new Date(numYear, numMonth, 0, 23, 59, 59, 999);
        query.createdAt = { $gte: start, $lte: end };
      } else {
        const start = new Date(numYear, 0, 1, 0, 0, 0, 0);
        const end = new Date(numYear, 11, 31, 23, 59, 59, 999);
        query.createdAt = { $gte: start, $lte: end };
      }
    }

    const reviews = await Review.find(query)
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      success: true,
      count: reviews.length,
      reviews,
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] getUserReviews error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * DELETE /api/social/reviews/:id
 * Removes a review without modifying watch history, watch later or collection membership
 */
export async function deleteUserReview(req, res) {
  try {
    const { id } = req.params;
    const userId = req.user._id;

    const review = await Review.findOne({ _id: id, user: userId });
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found or not authorized' });
    }

    await Review.deleteOne({ _id: id });

    // Decrement user's reviewsCount safely
    await User.findByIdAndUpdate(userId, { $inc: { reviewsCount: -1 } });

    return res.json({
      success: true,
      message: 'Review deleted successfully',
      deletedId: id,
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] deleteUserReview error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * PUT /api/social/reviews/:id
 * Edits a review's rating, verdict, and content
 */
export async function updateUserReview(req, res) {
  try {
    const { id } = req.params;
    const userId = req.user._id;
    const { rating, verdict, content, isSpoiler } = req.body;

    const review = await Review.findOne({ _id: id, user: userId });
    if (!review) {
      return res.status(404).json({ success: false, message: 'Review not found or not authorized' });
    }

    if (rating !== undefined) review.rating = Number(rating);
    if (verdict) review.verdict = verdict;
    if (content !== undefined) review.content = content.trim();
    if (isSpoiler !== undefined) review.isSpoiler = !!isSpoiler;

    await review.save();

    return res.json({
      success: true,
      message: 'Review updated successfully',
      review,
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] updateUserReview error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * GET /api/social/interest/mine
 * Retrieves genuine upcoming titles marked as Interested by the authenticated user
 */
export async function getMyInterestedMedia(req, res) {
  try {
    const userId = req.user._id;
    const interests = await Interest.find({ user: userId })
      .sort({ createdAt: -1 })
      .lean();

    if (!interests.length) {
      return res.json({ success: true, items: [] });
    }

    // Resolve detailed metadata for each title
    const items = await Promise.all(
      interests.map(async (item) => {
        try {
          const details = await getMovieDetails(item.tmdbId, item.mediaType);
          if (!details) return null;

          const releaseDate = details.releaseDate || details.firstAirDate || null;
          // Determine release type
          let releaseType = 'In Theatre';
          if (item.mediaType === 'tv') {
            releaseType = 'OTT / TV';
          } else if (details.watchProviders?.flatrate?.length > 0) {
            releaseType = 'OTT';
          }

          return {
            tmdbId: item.tmdbId,
            mediaType: item.mediaType,
            title: details.title || details.name,
            posterPath: details.posterPath,
            backdropPath: details.backdropPath,
            releaseDate,
            releaseType,
            voteAverage: details.voteAverage,
            interestedAt: item.createdAt,
          };
        } catch {
          return null;
        }
      })
    );

    const validItems = items.filter(Boolean);

    return res.json({
      success: true,
      count: validItems.length,
      items: validItems,
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] getMyInterestedMedia error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * GET /api/social/contributions/mine
 * Retrieves the user's community contributions
 */
export async function getMyContributions(req, res) {
  try {
    const userId = req.user._id;
    const contributions = await Contribution.find({ user: userId })
      .sort({ createdAt: -1 })
      .lean();

    return res.json({
      success: true,
      count: contributions.length,
      contributions,
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] getMyContributions error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * POST /api/social/contributions
 * Submits a new user contribution (metadata correction, missing info, suggestion)
 */
export async function createContribution(req, res) {
  try {
    const userId = req.user._id;
    const { type, mediaTitle, tmdbId, mediaType, description } = req.body;

    if (!mediaTitle || !description) {
      return res.status(400).json({
        success: false,
        message: 'Media title and description are required for contributions',
      });
    }

    const contribution = await Contribution.create({
      user: userId,
      type: type || 'metadata_correction',
      mediaTitle: mediaTitle.trim(),
      tmdbId: tmdbId ? Number(tmdbId) : null,
      mediaType: mediaType || 'movie',
      description: description.trim(),
      status: 'pending',
    });

    return res.status(201).json({
      success: true,
      message: 'Thank you for your contribution! Our team will review it shortly.',
      contribution,
    });
  } catch (error) {
    console.error('[SOCIAL CONTROLLER] createContribution error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}
