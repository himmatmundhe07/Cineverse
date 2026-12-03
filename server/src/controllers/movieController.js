import {
  searchMovies,
  searchMulti,
  searchPeople,
  getPersonDetails,
  getMovieDetails,
  getSeasonCredits,
  getOttWeeklySpotlights,
  getEditorsPickOfTheWeek,
  ramCache,
  deduplicateRequest,
} from '../services/tmdbService.js';
import { Collection } from '../models/Collection.js';
import User from '../models/User.js';
import {
  getTalkOfTheTown,
  getTalkOfTheTownExplain,
  runTalkOfTheTownRankingPipeline,
} from '../services/talkOfTheTownService.js';
import {
  getFollowingActivity,
  getMonthlyRanking,
  getTop100,
  getTmdbDiscovery,
  getFranchiseDirectory,
} from '../services/discoveryService.js';

function escapeRegex(str = '') {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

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
    const rawQ = req.query.q || '';
    const trimmedQ = rawQ.trim().replace(/\s+/g, ' ');
    const category = req.query.category || 'content';
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = 15;
    const currentUserId = req.user?._id ? req.user._id.toString() : null;

    if (!trimmedQ) {
      return res.json({
        success: true,
        category,
        page: 1,
        totalPages: 0,
        totalResults: 0,
        results: [],
      });
    }

    if (category === 'collections') {
      const normalized = trimmedQ.toLowerCase();
      const cacheKey = `search_collections:${normalized}:p${page}`;

      const cachedBase = await deduplicateRequest(cacheKey, async () => {
        const hit = ramCache.get(cacheKey);
        if (hit) return hit;

        const safeRegex = escapeRegex(trimmedQ);
        const filter = {
          visibility: 'public',
          title: { $regex: safeRegex, $options: 'i' },
        };

        const [collections, totalResults] = await Promise.all([
          Collection.find(filter)
            .select('title description coverImageUrl itemCount likesCount savedBy owner items updatedAt')
            .populate('owner', 'fullName username picture')
            .sort({ likesCount: -1, itemCount: -1, updatedAt: -1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
          Collection.countDocuments(filter),
        ]);

        const payload = {
          page,
          totalPages: Math.max(1, Math.ceil(totalResults / limit)),
          totalResults,
          collections,
        };
        ramCache.set(cacheKey, payload, 180); // 3-minute cache
        return payload;
      });

      const results = cachedBase.collections.map((c) => ({
        _id: c._id,
        id: c._id,
        title: c.title,
        description: c.description || '',
        coverImageUrl: c.coverImageUrl || c.items?.[0]?.posterPath || null,
        itemCount: c.itemCount || c.items?.length || 0,
        likesCount: c.likesCount || 0,
        isSaved: currentUserId
          ? (c.savedBy || []).some((id) => id.toString() === currentUserId)
          : false,
        owner: c.owner || null,
      }));

      return res.json({
        success: true,
        category: 'collections',
        page: cachedBase.page,
        totalPages: cachedBase.totalPages,
        totalResults: cachedBase.totalResults,
        results,
      });
    }

    if (category === 'users') {
      const normalized = trimmedQ.toLowerCase();
      const cacheKey = `search_users:${normalized}:p${page}`;

      const cachedBase = await deduplicateRequest(cacheKey, async () => {
        const hit = ramCache.get(cacheKey);
        if (hit) return hit;

        const safeRegex = escapeRegex(trimmedQ);
        const filter = {
          isVerified: true,
          $or: [
            { username: { $regex: safeRegex, $options: 'i' } },
            { fullName: { $regex: safeRegex, $options: 'i' } },
          ],
        };

        const [users, totalResults] = await Promise.all([
          User.find(filter)
            .select('fullName username picture bio createdAt followers following')
            .sort({ username: 1 })
            .skip((page - 1) * limit)
            .limit(limit)
            .lean(),
          User.countDocuments(filter),
        ]);

        const payload = {
          page,
          totalPages: Math.max(1, Math.ceil(totalResults / limit)),
          totalResults,
          users,
        };
        ramCache.set(cacheKey, payload, 120); // 2-minute cache
        return payload;
      });

      const results = cachedBase.users.map((u) => ({
        _id: u._id,
        fullName: u.fullName,
        username: u.username,
        picture: u.picture || null,
        bio: u.bio || '',
        followersCount: u.followers?.length || 0,
        followingCount: u.following?.length || 0,
        isFollowing: currentUserId
          ? (u.followers || []).some((id) => id.toString() === currentUserId)
          : false,
      }));

      return res.json({
        success: true,
        category: 'users',
        page: cachedBase.page,
        totalPages: cachedBase.totalPages,
        totalResults: cachedBase.totalResults,
        results,
      });
    }

    if (category === 'people' || category === 'crew') {
      const peopleData = await searchPeople(trimmedQ, page);
      return res.json({
        success: true,
        category: 'people',
        ...peopleData,
      });
    }

    // Default: Content (Movies, Shows, Anime via Multi Search)
    const contentData = await searchMulti(trimmedQ, page);
    return res.json({
      success: true,
      category: 'content',
      ...contentData,
    });
  } catch (error) {
    console.error('[MOVIE CONTROLLER] handleGlobalSearch error:', error);
    return res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Search failed',
    });
  }
}

/**
 * GET /api/movies/person/:personId
 */
export async function handleGetPersonDetails(req, res) {
  try {
    const { personId } = req.params;
    const person = await getPersonDetails(personId);

    return res.json({
      success: true,
      person,
    });
  } catch (error) {
    console.error('[MOVIE CONTROLLER] person details error:', error);
    return res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Failed to fetch person details',
    });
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
 * GET /api/movies/editors-pick
 */
export async function handleGetEditorsPick(req, res) {
  try {
    const forceRefresh = req.query.refresh === 'true';
    const data = await getEditorsPickOfTheWeek(forceRefresh);

    return res.json({
      success: true,
      ...data,
    });
  } catch (error) {
    console.error('[MOVIE CONTROLLER] editors-pick error:', error);
    return res.status(error.status || 500).json({
      success: false,
      message: error.message || "Failed to fetch Editor's Pick of the Week",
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

const DISCOVERY_CATEGORY_ALIASES = {
  'following-activity': 'following-activity',
  'following activity': 'following-activity',
  'monthly-ranking': 'monthly-ranking',
  'monthly ranking': 'monthly-ranking',
  'top-100': 'top-100',
  'top 100': 'top-100',
  explore: 'explore',
  genre: 'genre',
  genres: 'genre',
  country: 'country',
  countries: 'country',
  language: 'language',
  languages: 'language',
  anime: 'anime',
  family: 'family',
  'family friendly': 'family',
  awards: 'awards',
  'award winners': 'awards',
  select: 'select',
  'moctale select': 'select',
  'cineverse select': 'select',
  category: 'category',
  categories: 'category',
  franchise: 'franchise',
  franchises: 'franchise',
};

/**
 * GET /api/movies/discovery
 * Supports following-activity, monthly-ranking, top-100, explore, and all browse categories + filters.
 */
export async function handleGetDiscovery(req, res) {
  try {
    const rawCat = String(req.query.category || '').trim().toLowerCase();
    const category = DISCOVERY_CATEGORY_ALIASES[rawCat];

    if (!category) {
      return res.status(400).json({
        success: false,
        invalidCategory: true,
        message: 'Unsupported discovery category.',
      });
    }

    const value = String(req.query.value || '').trim();
    const mediaType = ['all', 'movie', 'tv'].includes(String(req.query.mediaType || '').toLowerCase())
      ? String(req.query.mediaType).toLowerCase()
      : 'all';
    const sortBy = ['popularity', 'rating', 'newest', 'most_reviewed'].includes(
      String(req.query.sortBy || '').toLowerCase()
    )
      ? String(req.query.sortBy).toLowerCase()
      : 'popularity';
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);

    const animeMode = ['all', 'hide', 'only'].includes(
      String(req.query.animeMode || '').toLowerCase()
    )
      ? String(req.query.animeMode).toLowerCase()
      : 'all';

    if (category === 'following-activity') {
      if (!req.user?._id) {
        return res.status(401).json({
          success: false,
          requiresAuth: true,
          message: 'Please sign in to see Following Activity.',
        });
      }
      const data = await getFollowingActivity({
        userId: req.user._id,
        mediaType,
        animeMode,
        page,
        limit: 15,
      });
      return res.json({ success: true, category, ...data });
    }

    if (category === 'monthly-ranking') {
      const now = new Date();
      const year = parseInt(req.query.year, 10) || now.getFullYear();
      const month = parseInt(req.query.month, 10) || now.getMonth() + 1;
      const data = await getMonthlyRanking({
        year,
        month,
        mediaType,
        animeMode,
        page,
        limit: 20,
      });
      return res.json({ success: true, category, ...data });
    }

    if (category === 'top-100') {
      const data = await getTop100({
        mediaType,
        animeMode,
        page,
        limit: 20,
      });
      return res.json({ success: true, category, ...data });
    }

    const parseBool = (v) => String(v || '').toLowerCase() === 'true' || v === '1';

    const data = await getTmdbDiscovery({
      category,
      value,
      mediaType,
      sortBy,
      minReviews: parseInt(req.query.minReviews, 10) || 0,
      animeMode,
      genres: String(req.query.genres || ''),
      country: String(req.query.country || ''),
      language: String(req.query.language || ''),
      duration: String(req.query.duration || ''),
      decade: String(req.query.decade || ''),
      ageMax: String(req.query.ageMax || ''),
      ott: String(req.query.ott || ''),
      selectFlag: parseBool(req.query.selectFlag),
      familyFlag: parseBool(req.query.familyFlag),
      awardsFlag: parseBool(req.query.awardsFlag),
      categoryTag: String(req.query.categoryTag || ''),
      franchiseId: String(req.query.franchiseId || ''),
      page,
    });
    return res.json({ success: true, ...data });
  } catch (error) {
    console.error('[MOVIE CONTROLLER] discovery error:', error);
    return res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Failed to load discovery content',
    });
  }
}

/**
 * GET /api/movies/discovery/franchises?q=&page=
 */
export async function handleGetFranchiseDirectory(req, res) {
  try {
    const q = String(req.query.q || '').trim();
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const data = await getFranchiseDirectory({ q, page });
    return res.json({ success: true, ...data });
  } catch (error) {
    console.error('[MOVIE CONTROLLER] franchises directory error:', error);
    return res.status(error.status || 500).json({
      success: false,
      message: error.message || 'Failed to load franchises',
    });
  }
}
