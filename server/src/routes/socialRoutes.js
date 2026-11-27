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
  getInterestStatus,
  toggleInterest,
  getPublicCollectionsForMedia,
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
} from '../controllers/socialController.js';
import { getWatchlistStatus, getWatchHistoryStatus } from '../controllers/statusController.js';

const router = express.Router();

// Public / optionally protected routes
router.get('/reviews/movie/:tmdbId', optionalProtect, getMovieReviews);
router.get('/interest/:tmdbId', optionalProtect, getInterestStatus);
router.get('/collections/media/:tmdbId', optionalProtect, getPublicCollectionsForMedia);

// Protected routes below
router.use(protect);

router.post('/follow/:targetUserId', followUser);

router.post('/reviews', createReview);
router.get('/reviews/:id', getReviewDetails);
router.post('/reviews/:id/like', likeReview);
router.post('/reviews/:id/comments', commentOnReview);

// Watchlist — status check BEFORE the :tmdbId delete route to avoid route conflicts
router.post('/watchlist', addToWatchlist);
router.get('/watchlist', getWatchlist);
router.get('/watchlist/status/:tmdbId', getWatchlistStatus);
router.delete('/watchlist/:tmdbId', removeFromWatchlist);
router.patch('/watchlist/:tmdbId/priority', updateWatchlistPriority);

router.post('/interest/:tmdbId', toggleInterest);

router.get('/collections/mine', getMyCollections);
router.get('/collections/saved', getSavedCollections);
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
