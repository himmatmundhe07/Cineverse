import { Interest } from '../models/Interest.js';
import { Movie } from '../models/Movie.js';
import { getMovieDetails, ramCache, deduplicateRequest } from './tmdbService.js';

const MOST_INTERESTED_TTL_SECONDS = 600; // 10 minutes
const CACHE_PREFIX = 'most_interested:';

const PERIOD_DAYS = {
  this_week: 7,
  this_month: 30,
  this_quarter: 90,
  this_year: 365,
  all_time: null,
};

function getTodayYmdIST() {
  // Regional Indian market date anchor (IST UTC+5:30)
  const istNow = new Date(Date.now() + 5.5 * 60 * 60 * 1000);
  return istNow.toISOString().slice(0, 10);
}

function isUpcomingReleaseDate(dateStr) {
  if (!dateStr || typeof dateStr !== 'string') return false;
  const trimmed = dateStr.trim();
  if (!/^\d{4}-\d{2}-\d{2}/.test(trimmed)) return false;
  const parsed = new Date(trimmed);
  if (isNaN(parsed.getTime())) return false;
  return trimmed.slice(0, 10) > getTodayYmdIST();
}

function isCancelledStatus(status) {
  if (!status || typeof status !== 'string') return false;
  const normalized = status.trim().toLowerCase();
  return normalized === 'canceled' || normalized === 'cancelled';
}

export function invalidateMostInterestedCache() {
  const keys = ramCache.keys();
  for (const k of keys) {
    if (k.startsWith(CACHE_PREFIX)) {
      ramCache.del(k);
    }
  }
}

/**
 * Computes the genuinely ranked Most Interested upcoming titles from MongoDB Interest records.
 * Zero fabricated counts or TMDB popularity substitutes.
 */
export async function getMostInterestedTitles({ period = 'all_time', limit = 20 } = {}) {
  const validPeriod = Object.prototype.hasOwnProperty.call(PERIOD_DAYS, period)
    ? period
    : 'all_time';
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50);
  const cacheKey = `${CACHE_PREFIX}${validPeriod}`;

  // 1. Check RAM Cache
  const ramCached = ramCache.get(cacheKey);
  if (ramCached) {
    return {
      period: validPeriod,
      totalEligible: ramCached.length,
      items: ramCached.slice(0, safeLimit),
      fromCache: 'ram',
    };
  }

  // 2. Deduplicate concurrent ranking runs
  return deduplicateRequest(cacheKey, async () => {
    const days = PERIOD_DAYS[validPeriod];
    const cutoff = days ? new Date(Date.now() - days * 24 * 60 * 60 * 1000) : null;

    const pipeline = [
      {
        $group: {
          _id: { tmdbId: '$tmdbId', mediaType: '$mediaType' },
          interestedCount: { $sum: 1 },
          periodCount: cutoff
            ? { $sum: { $cond: [{ $gte: ['$createdAt', cutoff] }, 1, 0] } }
            : { $sum: 1 },
          latestInterestAt: { $max: '$createdAt' },
        },
      },
      ...(cutoff ? [{ $match: { periodCount: { $gt: 0 } } }] : []),
      {
        $sort: {
          interestedCount: -1,
          periodCount: -1,
          latestInterestAt: -1,
          '_id.tmdbId': 1,
        },
      },
      { $limit: 50 },
    ];

    const aggregated = await Interest.aggregate(pipeline);

    if (!aggregated || aggregated.length === 0) {
      ramCache.set(cacheKey, [], MOST_INTERESTED_TTL_SECONDS);
      return {
        period: validPeriod,
        totalEligible: 0,
        items: [],
        fromCache: 'mongodb',
      };
    }

    // Batch lookup cached metadata in a single MongoDB query (prevents N+1 requests)
    const orFilters = aggregated.map((entry) => ({
      tmdbId: entry._id.tmdbId,
      mediaType: entry._id.mediaType || 'movie',
    }));

    const cachedMovies = await Movie.find({ $or: orFilters })
      .select('tmdbId mediaType title posterPath backdropPath releaseDate status originalLanguage language genres watchProviders')
      .lean();

    const movieMap = new Map();
    for (const m of cachedMovies) {
      movieMap.set(`${m.mediaType}:${m.tmdbId}`, m);
    }

    // Fetch missing metadata only when not in MongoDB Movie cache
    const missingCandidates = aggregated.filter(
      (entry) => !movieMap.has(`${entry._id.mediaType || 'movie'}:${entry._id.tmdbId}`)
    );

    if (missingCandidates.length > 0) {
      const fetched = await Promise.allSettled(
        missingCandidates.map((entry) =>
          getMovieDetails(entry._id.tmdbId, entry._id.mediaType || 'movie')
        )
      );
      for (const res of fetched) {
        if (res.status === 'fulfilled' && res.value) {
          const m = res.value;
          movieMap.set(`${m.mediaType}:${m.tmdbId}`, m);
        }
      }
    }

    const seenKeys = new Set();
    const eligibleItems = [];

    for (const entry of aggregated) {
      const tmdbId = entry._id.tmdbId;
      const mediaType = entry._id.mediaType || 'movie';
      const uniqueKey = `${mediaType}:${tmdbId}`;
      if (seenKeys.has(uniqueKey)) continue;

      const meta = movieMap.get(uniqueKey);
      if (!meta || !meta.title) continue;

      // Exclude cancelled titles & titles without a reliable upcoming release date
      if (isCancelledStatus(meta.status)) continue;
      if (!isUpcomingReleaseDate(meta.releaseDate)) continue;

      seenKeys.add(uniqueKey);

      const isAnime =
        (meta.originalLanguage === 'ja' || meta.language === 'Japanese') &&
        Array.isArray(meta.genres) &&
        meta.genres.some((g) => String(g).toLowerCase() === 'animation');

      let releaseType = 'In Theatre';
      if (isAnime) {
        releaseType = 'Anime';
      } else if (mediaType === 'tv') {
        releaseType = 'Show';
      } else if (
        Array.isArray(meta.watchProviders) &&
        meta.watchProviders.some((p) => p.type === 'flatrate' || p.type === 'ads' || p.type === 'free')
      ) {
        releaseType = 'OTT';
      }

      eligibleItems.push({
        tmdbId,
        mediaType,
        isAnime,
        title: meta.title,
        posterPath: meta.posterPath || null,
        backdropPath: meta.backdropPath || null,
        releaseDate: meta.releaseDate,
        releaseType,
        interestedCount: entry.interestedCount,
        periodCount: entry.periodCount,
        latestInterestAt: entry.latestInterestAt,
      });
    }

    ramCache.set(cacheKey, eligibleItems, MOST_INTERESTED_TTL_SECONDS);

    return {
      period: validPeriod,
      totalEligible: eligibleItems.length,
      items: eligibleItems.slice(0, safeLimit),
      fromCache: 'computed',
    };
  });
}
