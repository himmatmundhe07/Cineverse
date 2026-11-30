import express from 'express';
import {
  handleSearchMovies,
  handleGlobalSearch,
  handleGetMovieDetails,
  handleGetSeasonCredits,
  handleGetOttWeekly,
  handleGetTalkOfTheTown,
  handleGetTalkOfTheTownExplain,
  handleTriggerTalkOfTheTown,
} from '../controllers/movieController.js';
import {
  handleGetScheduleDay,
  handleGetScheduleFeed,
} from '../controllers/scheduleController.js';

const router = express.Router();

// Schedule feed & day endpoints
router.get('/schedule/day', handleGetScheduleDay);
router.get('/schedule/feed', handleGetScheduleFeed);

// Global multi-category search (Content, Collections, People, Users)
router.get('/search/global', handleGlobalSearch);

// Search movies with 2-layer caching (RAM + MongoDB 12h TTL)
router.get('/search', handleSearchMovies);

// Weekly OTT 4-per-platform spotlight rotation
router.get('/ott-weekly', handleGetOttWeekly);

// Talk of the Town - Intelligent multi-signal discovery & ranking
router.get('/talk-of-the-town', handleGetTalkOfTheTown);
router.get('/talk-of-the-town/explain', handleGetTalkOfTheTownExplain);
router.post('/talk-of-the-town/recompute', handleTriggerTalkOfTheTown);

// Season-specific credits for TV shows
router.get('/:tmdbId/season/:seasonNumber/credits', handleGetSeasonCredits);

// Movie details with cast, trailer, and 2-layer caching (RAM + MongoDB 30d TTL)
router.get('/:tmdbId', handleGetMovieDetails);

export default router;
