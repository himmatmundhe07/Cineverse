import crypto from 'crypto';
import { getMostInterestedTitles } from '../services/mostInterestedService.js';
import { getTalkOfTheTown } from '../services/talkOfTheTownService.js';
import {
  getEditorsPickOfTheWeek,
  getOttWeeklySpotlights,
} from '../services/tmdbService.js';
import { getCachedUnreadNotificationCount } from '../services/notificationService.js';

function mapLanguageToIndustryShort(lang = 'en') {
  switch (String(lang).toLowerCase()) {
    case 'hi':
      return 'HI';
    case 'te':
      return 'TE';
    case 'ta':
      return 'TA';
    case 'ml':
      return 'ML';
    case 'kn':
      return 'KN';
    case 'mr':
      return 'MR';
    case 'bn':
      return 'BN';
    case 'ja':
      return 'JA';
    case 'ko':
      return 'KO';
    case 'en':
      return 'EN';
    default:
      return 'IN';
  }
}

/**
 * GET /api/discover/home
 * Aggregated Home Dashboard endpoint with slim card projections + ETag / 304 caching.
 */
export async function handleGetDiscoverHome(req, res) {
  try {
    const forceRefresh = req.query.refresh === 'true';
    const userId = req.user?._id || null;

    const [
      mostInterestedRes,
      talkRes,
      editorsPickRes,
      ottWeeklyRes,
      unreadRes,
    ] = await Promise.allSettled([
      getMostInterestedTitles({ period: 'all_time', limit: 20 }),
      getTalkOfTheTown(),
      getEditorsPickOfTheWeek(forceRefresh),
      getOttWeeklySpotlights(forceRefresh),
      userId ? getCachedUnreadNotificationCount(userId) : Promise.resolve(0),
    ]);

    const rawMost =
      mostInterestedRes.status === 'fulfilled' ? mostInterestedRes.value : null;
    const rawTalk = talkRes.status === 'fulfilled' ? talkRes.value : null;
    const rawEditors =
      editorsPickRes.status === 'fulfilled' ? editorsPickRes.value : null;
    const rawOtt = ottWeeklyRes.status === 'fulfilled' ? ottWeeklyRes.value : null;
    const unreadNotificationCount =
      unreadRes.status === 'fulfilled' && typeof unreadRes.value === 'number'
        ? unreadRes.value
        : 0;

    // Slim projections: only fields rendered by dashboard cards (strip overview/cast/trailers)
    const mostInterested = (rawMost?.items || []).map((item) => ({
      rank: item.rank,
      tmdbId: item.tmdbId,
      mediaType: item.mediaType,
      isAnime: Boolean(item.isAnime),
      title: item.title,
      posterPath: item.posterPath || null,
      releaseDate: item.releaseDate || '',
      releaseType: item.releaseType || '',
      interestedCount: item.interestedCount || 0,
    }));

    const talkOfTheTown = (rawTalk?.titles || []).map((item) => ({
      tmdbId: item.tmdbId,
      mediaType: item.mediaType || 'movie',
      title: item.title,
      posterPath: item.posterPath || null,
      releaseDate: item.releaseDate || '',
      releaseYear: item.releaseYear,
      industryBucket: item.industryBucket || 'international',
      originalLanguage: item.originalLanguage || 'en',
      industryBadge: mapLanguageToIndustryShort(item.originalLanguage),
      tag: item.buzzBadge
        ? `${item.buzzBadge} • ${item.mediaType === 'tv' ? 'Series' : 'Movie'}`
        : undefined,
      buzzScore: item.buzzScore || 0,
      communityStats: item.communityStats
        ? {
            interestedCount: item.communityStats.interestedCount || 0,
            averageStars: item.communityStats.averageStars || 0,
            totalRatings: item.communityStats.totalRatings || 0,
          }
        : undefined,
    }));

    const editorsPick = (rawEditors?.titles || []).map((item) => ({
      tmdbId: item.tmdbId,
      mediaType: item.mediaType || 'movie',
      title: item.title,
      posterPath: item.posterPath || null,
      releaseDate: item.releaseDate || '',
      originalLanguage: item.originalLanguage || 'en',
      industryBadge: mapLanguageToIndustryShort(item.originalLanguage),
      tag: `${item.mediaType === 'tv' ? 'Show' : 'Movie'}${
        item.releaseDate && item.releaseDate.length >= 4
          ? ` • ${item.releaseDate.slice(0, 4)}`
          : ''
      }`,
    }));

    const ottWeekly = {
      weekKey: rawOtt?.weekKey || '',
      platforms: (rawOtt?.platforms || []).map((p) => ({
        providerId: p.providerId,
        providerName: p.providerName,
        sectionTitle: p.sectionTitle,
        titles: (p.titles || []).map((t) => ({
          tmdbId: t.tmdbId,
          mediaType: t.mediaType || 'movie',
          title: t.title,
          posterPath: t.posterPath || null,
          releaseDate: t.releaseDate || '',
          originalLanguage: t.originalLanguage || 'en',
          industryBadge: mapLanguageToIndustryShort(t.originalLanguage),
          voteAverage: t.voteAverage || 0,
        })),
      })),
    };

    const payloadData = {
      mostInterested,
      totalEligibleInterest: rawMost?.totalEligible || mostInterested.length,
      talkOfTheTown,
      editorsPick,
      ottWeekly,
      unreadNotificationCount,
    };

    const versionHash = crypto
      .createHash('sha1')
      .update(JSON.stringify(payloadData))
      .digest('hex')
      .slice(0, 16);

    const rawIfNoneMatch = String(
      req.headers['if-none-match'] || req.query.v || ''
    )
      .replace(/^W\//i, '')
      .replace(/"/g, '')
      .trim();

    res.setHeader('ETag', `"${versionHash}"`);
    res.setHeader('Cache-Control', 'private, no-cache');

    if (!forceRefresh && rawIfNoneMatch && rawIfNoneMatch === versionHash) {
      return res.status(304).end();
    }

    return res.json({
      success: true,
      versionHash,
      data: payloadData,
    });
  } catch (error) {
    console.error('[DISCOVER CONTROLLER] home error:', error);
    return res.status(500).json({
      success: false,
      message: error.message || 'Failed to load dashboard data',
    });
  }
}
