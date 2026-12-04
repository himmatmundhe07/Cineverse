import express from 'express';
import { protect } from '../middleware/authMiddleware.js';
import {
  handleSearchMovies,
  handleGlobalSearch,
  handleGetPersonDetails,
  handleGetMovieDetails,
  handleGetSeasonCredits,
  handleGetOttWeekly,
  handleGetEditorsPick,
  handleGetTalkOfTheTown,
  handleGetTalkOfTheTownExplain,
  handleTriggerTalkOfTheTown,
  handleGetDiscovery,
  handleGetFranchiseDirectory,
} from '../controllers/movieController.js';
import {
  handleGetScheduleDay,
  handleGetScheduleFeed,
} from '../controllers/scheduleController.js';

const router = express.Router();

// Require authenticated user JWT for all movie/discovery API endpoints
router.use(protect);

// Schedule feed & day endpoints
router.get('/schedule/day', handleGetScheduleDay);
router.get('/schedule/feed', handleGetScheduleFeed);

// Global multi-category search (Content, Collections, People, Users)
router.get('/search/global', handleGlobalSearch);

// Discovery & Browse By feeds (must come BEFORE /:tmdbId)
router.get('/discovery/franchises', handleGetFranchiseDirectory);
router.get('/discovery', handleGetDiscovery);

// Search movies with 2-layer caching (RAM + MongoDB)
router.get('/search', handleSearchMovies);

// Weekly OTT 4-per-platform spotlight rotation (Netflix, JioHotstar, Prime, Crunchyroll, Sony LIV)
router.get('/ott-weekly', handleGetOttWeekly);

// Live weekly Editor's Pick of the Week
router.get('/editors-pick', handleGetEditorsPick);

// Talk of the Town - Intelligent multi-signal discovery & ranking
router.get('/talk-of-the-town', handleGetTalkOfTheTown);
router.get('/talk-of-the-town/explain', handleGetTalkOfTheTownExplain);
router.post('/talk-of-the-town/recompute', handleTriggerTalkOfTheTown);

// Person details & combined filmography (must come BEFORE /:tmdbId)
router.get('/person/:personId', handleGetPersonDetails);

// Season-specific credits for TV shows
router.get('/:tmdbId/season/:seasonNumber/credits', handleGetSeasonCredits);

// Movie details with cast, trailer, and 2-layer caching (RAM + MongoDB 30d TTL)
router.get('/:tmdbId', handleGetMovieDetails);

export default router;
