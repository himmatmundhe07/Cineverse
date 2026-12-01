import express from 'express';
import { protect, optionalProtect } from '../middleware/authMiddleware.js';
import {
  followUser,
  createReview,
  getReviewDetails,
  getMovieReviews,
  likeReview,
  commentOnReview,
  addToWatchlist,
  getWatchlist,
  removeFromWatchlist,
  updateWatchlistPriority,
  getMostInterested,
  getInterestStatus,
  toggleInterest,
  getPublicCollectionsForMedia,
  getCollectionDetails,
  getMyCollections,
  getSavedCollections,
  toggleSaveCollection,
  createCollection,
  updateCollection,
  deleteCollection,
  toggleItemInCollection,
  addToWatchHistory,
  removeFromWatchHistory,
  getWatchHistory,
  getUserReviews,
  deleteUserReview,
  updateUserReview,
  getMyInterestedMedia,
  getMyContributions,
  createContribution,
} from '../controllers/socialController.js';
import { getWatchlistStatus, getWatchHistoryStatus } from '../controllers/statusController.js';

const router = express.Router();

// Public / optionally protected routes
router.get('/reviews/movie/:tmdbId', optionalProtect, getMovieReviews);
router.get('/reviews/user/:userId?', optionalProtect, getUserReviews);
router.get('/reviews/:id', optionalProtect, getReviewDetails);
router.get('/interest/most-interested', optionalProtect, getMostInterested);
router.get('/interest/mine', protect, getMyInterestedMedia);
router.get('/interest/:tmdbId', optionalProtect, getInterestStatus);
router.get('/collections/media/:tmdbId', optionalProtect, getPublicCollectionsForMedia);
router.get('/collections/mine', protect, getMyCollections);
router.get('/collections/saved', protect, getSavedCollections);
router.get('/collections/:id', optionalProtect, getCollectionDetails);

// Protected routes below
router.use(protect);

router.post('/follow/:targetUserId', followUser);

router.post('/reviews', createReview);
router.put('/reviews/:id', updateUserReview);
router.delete('/reviews/:id', deleteUserReview);
router.post('/reviews/:id/like', likeReview);
router.post('/reviews/:id/comments', commentOnReview);

// Community Contributions
router.get('/contributions/mine', getMyContributions);
router.post('/contributions', createContribution);

// Watchlist — status check BEFORE the :tmdbId delete route to avoid route conflicts
router.post('/watchlist', addToWatchlist);
router.get('/watchlist', getWatchlist);
router.get('/watchlist/status/:tmdbId', getWatchlistStatus);
router.delete('/watchlist/:tmdbId', removeFromWatchlist);
router.patch('/watchlist/:tmdbId/priority', updateWatchlistPriority);

router.post('/interest/:tmdbId', toggleInterest);

router.post('/collections', createCollection);
router.put('/collections/:id', updateCollection);
router.delete('/collections/:id', deleteCollection);
router.post('/collections/:id/save', toggleSaveCollection);
router.post('/collections/:id/toggle-item', toggleItemInCollection);

// Watch History — status check BEFORE the main route
router.get('/watch-history/status/:tmdbId', getWatchHistoryStatus);
router.post('/watch-history', addToWatchHistory);
router.get('/watch-history', getWatchHistory);
router.delete('/watch-history/:tmdbId', removeFromWatchHistory);

export default router;
