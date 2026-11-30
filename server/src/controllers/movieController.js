import {
  searchMovies,
  searchMulti,
  searchPeople,
  getMovieDetails,
  getSeasonCredits,
  getOttWeeklySpotlights,
} from '../services/tmdbService.js';
import { Collection } from '../models/Collection.js';
import User from '../models/User.js';
import {
  getTalkOfTheTown,
  getTalkOfTheTownExplain,
  runTalkOfTheTownRankingPipeline,
} from '../services/talkOfTheTownService.js';

/**
 * GET /api/movies/search?q=&page=
 */
export async function handleSearchMovies(req, res) {
  try {
    const q = req.query.q || '';
    const page = parseInt(req.query.page, 10) || 1;

    if (!q.trim()) {
      return res.status(400).json({
        success: false,
        message: 'Search query parameter "q" is required',
      });
    }

    const data = await searchMovies(q, page);
    return res.json({
      success: true,
      ...data,
    });
  } catch (error) {
    console.error('[MOVIE CONTROLLER] search error:', error);
    return res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Failed to search movies',
    });
  }
}

/**
 * GET /api/movies/search/global?q=&category=&page=
 * Category: 'content' | 'collections' | 'people' | 'users'
 */
export async function handleGlobalSearch(req, res) {
  try {
    const q = req.query.q || '';
    const category = req.query.category || 'content';
    const page = parseInt(req.query.page, 10) || 1;

    if (!q.trim()) {
      return res.json({ success: true, results: [], totalResults: 0 });
    }

    if (category === 'collections') {
      const collections = await Collection.find({
        visibility: 'public',
        title: { $regex: q.trim(), $options: 'i' },
      })
        .populate('owner', 'fullName username picture')
        .sort({ followerCount: -1, itemCount: -1 })
        .limit(20)
        .lean();

      return res.json({
        success: true,
        category: 'collections',
        totalResults: collections.length,
        results: collections.map((c) => ({
          id: c._id,
          title: c.title,
          description: c.description,
          coverImageUrl: c.coverImageUrl,
          itemCount: c.itemCount,
          owner: c.owner,
        })),
      });
    }

    if (category === 'users') {
      const users = await User.find({
        isVerified: true,
        $or: [
          { username: { $regex: q.trim(), $options: 'i' } },
          { fullName: { $regex: q.trim(), $options: 'i' } },
        ],
      })
        .select('fullName username picture bio createdAt followers following')
        .limit(20)
        .lean();

      return res.json({
        success: true,
        category: 'users',
        totalResults: users.length,
        results: users.map((u) => ({
          _id: u._id,
          fullName: u.fullName,
          username: u.username,
          picture: u.picture,
          bio: u.bio,
          followersCount: u.followers?.length || 0,
          followingCount: u.following?.length || 0,
        })),
      });
    }

    if (category === 'people' || category === 'crew') {
      const peopleData = await searchPeople(q, page);
      return res.json({
        success: true,
        category: 'people',
        ...peopleData,
      });
    }

    // Default: Content (Movies, Shows, Anime via Multi Search)
    const contentData = await searchMulti(q, page);
    return res.json({
      success: true,
      category: 'content',
      ...contentData,
    });
  } catch (error) {
    console.error('[MOVIE CONTROLLER] handleGlobalSearch error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * GET /api/movies/:tmdbId?type=movie|tv
 */
export async function handleGetMovieDetails(req, res) {
  try {
    const { tmdbId } = req.params;
    const mediaType = req.query.type || 'movie';
    const movie = await getMovieDetails(tmdbId, mediaType);

    return res.json({
      success: true,
      movie,
    });
  } catch (error) {
    console.error('[MOVIE CONTROLLER] movie details error:', error);
    return res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Failed to fetch movie details',
    });
  }
}

/**
 * GET /api/movies/:tmdbId/season/:seasonNumber/credits
 */
export async function handleGetSeasonCredits(req, res) {
  try {
    const { tmdbId, seasonNumber } = req.params;
    const credits = await getSeasonCredits(tmdbId, seasonNumber);

    return res.json({
      success: true,
      ...credits,
    });
  } catch (error) {
    console.error('[MOVIE CONTROLLER] season credits error:', error);
    return res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Failed to fetch season credits',
    });
  }
}

/**
 * GET /api/movies/ott-weekly
 */
export async function handleGetOttWeekly(req, res) {
  try {
    const forceRefresh = req.query.refresh === 'true';
    const spotlights = await getOttWeeklySpotlights(forceRefresh);

    return res.json({
      success: true,
      ...spotlights,
    });
  } catch (error) {
    console.error('[MOVIE CONTROLLER] ott-weekly error:', error);
    return res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Failed to fetch weekly OTT spotlight',
    });
  }
}

/**
 * GET /api/movies/talk-of-the-town
 */
export async function handleGetTalkOfTheTown(req, res) {
  try {
    const data = await getTalkOfTheTown();
    return res.json({
      success: true,
      ...data,
    });
  } catch (error) {
    console.error('[MOVIE CONTROLLER] talk-of-the-town error:', error);
    return res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Failed to fetch Talk of the Town titles',
    });
  }
}

/**
 * GET /api/movies/talk-of-the-town/explain
 */
export async function handleGetTalkOfTheTownExplain(req, res) {
  try {
    const explanation = await getTalkOfTheTownExplain();
    return res.json({
      success: true,
      ...explanation,
    });
  } catch (error) {
    console.error('[MOVIE CONTROLLER] talk-of-the-town explain error:', error);
    return res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Failed to fetch Talk of the Town diagnostic explanation',
    });
  }
}

/**
 * POST /api/movies/talk-of-the-town/recompute
 */
export async function handleTriggerTalkOfTheTown(req, res) {
  try {
    const result = await runTalkOfTheTownRankingPipeline();
    return res.json({
      success: true,
      message: 'Talk of the Town pipeline executed successfully',
      ...result,
    });
  } catch (error) {
    console.error('[MOVIE CONTROLLER] talk-of-the-town trigger error:', error);
    return res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Failed to execute Talk of the Town pipeline',
    });
  }
}
