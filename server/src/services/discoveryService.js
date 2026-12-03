import { Review } from '../models/Review.js';
import { Collection } from '../models/Collection.js';
import User from '../models/User.js';
import { Movie } from '../models/Movie.js';
import { tmdbFetch, ramCache, deduplicateRequest } from './tmdbService.js';

// Map standard TMDB Movie genre IDs to corresponding TV genre IDs where they differ
const MOVIE_TO_TV_GENRE_MAP = {
  '28': '10759',   // Action -> Action & Adventure
  '12': '10759',   // Adventure -> Action & Adventure
  '878': '10765',  // Sci-Fi -> Sci-Fi & Fantasy
  '14': '10765',   // Fantasy -> Sci-Fi & Fantasy
  '10752': '10768', // War -> War & Politics
  '27': '9648',    // Horror -> Mystery (closest TMDB TV genre)
  '53': '80,9648', // Thriller -> Crime / Mystery
  '10749': '18',   // Romance -> Drama
  '36': '99,18',   // History -> Documentary / Drama
  '10402': '10767,99', // Music
};

const VALID_COUNTRIES = new Set([
  'AR', 'AU', 'AT', 'BE', 'BR', 'CA', 'CN', 'DK', 'FR', 'DE',
  'HK', 'IN', 'ID', 'IR', 'IE', 'IT', 'JP', 'MX', 'NL', 'NZ',
  'NO', 'PL', 'RU', 'KR', 'ES', 'SE', 'TW', 'TH', 'TR', 'GB', 'US',
]);

const VALID_LANGUAGES = new Set([
  'sq', 'ar', 'as', 'bn', 'zh', 'da', 'nl', 'en', 'fr', 'de',
  'el', 'gu', 'hi', 'id', 'it', 'ja', 'kn', 'ko', 'ml', 'mr',
  'no', 'fa', 'pl', 'pt', 'pa', 'ru', 'es', 'sv', 'ta', 'te',
  'th', 'tr', 'ur',
]);

// Sub-category tags mapped to real TMDB genre / keyword filters
const CATEGORY_TAG_FILTERS = {
  action: { genres: '28' },
  adaptation: { keywords: '818' },
  adult_comedy: { genres: '35', minAge: '18' },
  adventure: { genres: '12' },
  animated: { genres: '16' },
  anthology: { keywords: '9706' },
  art_house: { keywords: '10683|1599' },
  biopic: { keywords: '5565' },
  comedy: { genres: '35' },
  coming_of_age: { keywords: '10683' },
  crime: { genres: '80' },
  cyberpunk: { keywords: '12190' },
  dark_comedy: { keywords: '9716' },
  documentary: { genres: '99' },
  drama: { genres: '18' },
  dystopian: { keywords: '4565' },
  epic: { keywords: '1405' },
  family: { genres: '10751' },
  fantasy: { genres: '14' },
  film_noir: { keywords: '3070' },
  heist: { keywords: '10051' },
  historical: { genres: '36' },
  horror: { genres: '27' },
  indie: { keywords: '10183' },
  martial_arts: { keywords: '779' },
  musical: { genres: '10402' },
  mystery: { genres: '9648' },
  psychological: { keywords: '12565' },
  romance: { genres: '10749' },
  sci_fi: { genres: '878' },
  sports: { keywords: '6075' },
  superhero: { keywords: '9715' },
  survival: { keywords: '10349' },
  thriller: { genres: '53' },
  time_travel: { keywords: '4379' },
  true_crime: { keywords: '9672' },
  war: { genres: '10752' },
  western: { genres: '37' },
};

const CURATED_FRANCHISE_IDS = [
  86311,  // The Avengers Collection (MCU)
  263,    // The Dark Knight Collection
  531241, // Spider-Man (Avengers) Collection
  1241,   // Harry Potter Collection
  645,    // James Bond Collection
  119,    // The Lord of the Rings Collection
  10,     // Star Wars Collection
  9485,   // The Fast and the Furious Collection
  328,    // Jurassic Park Collection
  87359,  // Mission: Impossible Collection
  404609, // John Wick Collection
  2344,   // The Matrix Collection
  10194,  // Toy Story Collection
  295,    // Pirates of the Caribbean Collection
  748,    // X-Men Collection
  131635, // The Hunger Games Collection
  528,    // The Terminator Collection
  8091,   // Alien Collection
];

function computeBayesianMeterRanking(docs, m = 5, neutralBaseline = 65) {
  return docs
    .map((d) => {
      const totalVotes = d.totalVotes || 0;
      const perfection = d.perfection || 0;
      const goForIt = d.goForIt || 0;
      const timepass = d.timepass || 0;
      const skip = d.skip || 0;
      const positiveVotes = perfection + goForIt;

      // Weighted sentiment score on a 0..100 scale aligned with Cineverse verdict tiers
      const rawSentimentScore =
        totalVotes > 0
          ? (perfection * 100 + goForIt * 82 + timepass * 52 + skip * 15) / totalVotes
          : 0;

      const positivePct = totalVotes > 0 ? Math.round((positiveVotes / totalVotes) * 100) : 0;

      // Bayesian confidence damping prevents single-vote titles from dominating established leaders
      const weightedScore =
        (totalVotes / (totalVotes + m)) * rawSentimentScore +
        (m / (totalVotes + m)) * neutralBaseline;

      const avgRating = d.avgRating ? Number(d.avgRating.toFixed(1)) : 0;

      const dominantCounts = [
        { key: 'perfection', count: perfection },
        { key: 'go_for_it', count: goForIt },
        { key: 'timepass', count: timepass },
        { key: 'skip', count: skip },
      ].sort((a, b) => b.count - a.count);

      return {
        tmdbId: d._id.tmdbId,
        mediaType: d._id.mediaType || 'movie',
        seasonNumber: d._id.seasonNumber ?? null,
        title: d.movieTitle || 'Untitled',
        posterPath: d.moviePoster || null,
        totalVotes,
        positiveVotes,
        meterScore: Math.round(rawSentimentScore),
        positivePercentage: positivePct,
        weightedScore: Number(weightedScore.toFixed(2)),
        averageRating: avgRating,
        dominantVerdict: dominantCounts[0].key,
        isProvisional: totalVotes < 3,
        latestReviewAt: d.latestReviewAt,
      };
    })
    .sort((a, b) => {
      if (b.weightedScore !== a.weightedScore) return b.weightedScore - a.weightedScore;
      if (b.totalVotes !== a.totalVotes) return b.totalVotes - a.totalVotes;
      if (b.positiveVotes !== a.positiveVotes) return b.positiveVotes - a.positiveVotes;
      return a.tmdbId - b.tmdbId;
    });
}

async function enrichFromMovieCache(rankedItems) {
  if (!rankedItems.length) return rankedItems;
  const orFilters = rankedItems.map((it) => ({
    tmdbId: it.tmdbId,
    mediaType: it.mediaType,
  }));

  const cachedMovies = await Movie.find({ $or: orFilters })
    .select('tmdbId mediaType title posterPath releaseDate originalLanguage genres')
    .lean();

  const movieMap = new Map();
  for (const m of cachedMovies) {
    movieMap.set(`${m.mediaType}:${m.tmdbId}`, m);
  }

  return rankedItems.map((it) => {
    const cached = movieMap.get(`${it.mediaType}:${it.tmdbId}`);
    return {
      ...it,
      title: cached?.title && it.seasonNumber ? `${cached.title} (Season ${it.seasonNumber})` : cached?.title || it.title,
      posterPath: it.posterPath || cached?.posterPath || null,
      releaseDate: cached?.releaseDate || '',
      isAnime:
        cached?.originalLanguage === 'ja' &&
        Array.isArray(cached?.genres) &&
        cached.genres.some((g) => String(g).toLowerCase() === 'animation'),
    };
  });
}

// ── A. Following Activity (Personalized per userId, 2m TTL) ────────────
export async function getFollowingActivity({
  userId,
  mediaType = 'all',
  animeMode = 'all',
  page = 1,
  limit = 15,
}) {
  if (!userId) {
    return { requiresAuth: true, page: 1, totalPages: 1, totalResults: 0, followingCount: 0, results: [] };
  }

  const cleanMedia = ['movie', 'tv'].includes(mediaType) ? mediaType : 'all';
  const cleanAnime = ['all', 'hide', 'only'].includes(animeMode) ? animeMode : 'all';
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(Math.max(Number(limit) || 15, 1), 30);
  const cacheKey = `discovery:following:${userId}:${cleanMedia}:${cleanAnime}:p${safePage}:l${safeLimit}`;

  const hit = ramCache.get(cacheKey);
  if (hit) return { ...hit, fromCache: 'ram' };

  return deduplicateRequest(cacheKey, async () => {
    const currentUser = await User.findById(userId).select('following').lean();
    const followingIds = currentUser?.following || [];

    if (!followingIds.length) {
      const emptyPayload = {
        page: 1,
        totalPages: 1,
        totalResults: 0,
        followingCount: 0,
        results: [],
      };
      ramCache.set(cacheKey, emptyPayload, 60);
      return emptyPayload;
    }

    const needFiltering = cleanMedia !== 'all' || cleanAnime !== 'all';
    const fetchWindow = needFiltering ? safePage * safeLimit * 3 + 20 : safePage * safeLimit + 10;

    const reviewQuery = { user: { $in: followingIds } };
    if (cleanMedia !== 'all') {
      reviewQuery.mediaType = cleanMedia;
    }

    const [reviews, publicCollections, reviewTotal, collectionTotal] = await Promise.all([
      Review.find(reviewQuery)
        .select('user tmdbId mediaType seasonNumber movieTitle moviePoster verdict rating content createdAt')
        .populate('user', 'fullName username picture')
        .sort({ createdAt: -1 })
        .limit(fetchWindow)
        .lean(),
      cleanAnime === 'only'
        ? Promise.resolve([])
        : Collection.find({ owner: { $in: followingIds }, visibility: 'public' })
            .select('owner title description coverImageUrl itemCount likesCount createdAt items')
            .populate('owner', 'fullName username picture')
            .sort({ createdAt: -1 })
            .limit(fetchWindow)
            .lean(),
      Review.countDocuments(reviewQuery),
      cleanAnime === 'only'
        ? Promise.resolve(0)
        : Collection.countDocuments({ owner: { $in: followingIds }, visibility: 'public' }),
    ]);

    // Enrich reviews with isAnime flag from Movie cache when filtering by animeMode
    let animeLookup = new Map();
    if (cleanAnime !== 'all' && reviews.length > 0) {
      const orFilters = reviews.map((r) => ({
        tmdbId: r.tmdbId,
        mediaType: r.mediaType || 'movie',
      }));
      const cachedMovies = await Movie.find({ $or: orFilters })
        .select('tmdbId mediaType originalLanguage genres')
        .lean();
      for (const m of cachedMovies) {
        const isAnime =
          m.originalLanguage === 'ja' &&
          Array.isArray(m.genres) &&
          m.genres.some((g) => String(g).toLowerCase() === 'animation');
        animeLookup.set(`${m.mediaType}:${m.tmdbId}`, isAnime);
      }
    }

    let reviewActivities = reviews.map((r) => {
      const mt = r.mediaType || 'movie';
      const isAnime = animeLookup.get(`${mt}:${r.tmdbId}`) || false;
      return {
        _id: `rev:${r._id}`,
        activityType: 'review',
        createdAt: r.createdAt,
        actor: r.user || { username: 'user' },
        tmdbId: r.tmdbId,
        mediaType: mt,
        isAnime,
        seasonNumber: r.seasonNumber ?? null,
        title: r.movieTitle,
        posterPath: r.moviePoster || null,
        verdict: r.verdict,
        rating: r.rating,
        snippet: r.content,
      };
    });

    if (cleanAnime === 'hide') {
      reviewActivities = reviewActivities.filter((it) => !it.isAnime);
    } else if (cleanAnime === 'only') {
      reviewActivities = reviewActivities.filter((it) => it.isAnime);
    }

    const collectionActivities = publicCollections.map((c) => ({
      _id: `col:${c._id}`,
      activityType: 'collection',
      createdAt: c.createdAt,
      actor: c.owner || { username: 'user' },
      collectionId: c._id,
      title: c.title,
      posterPath: c.coverImageUrl || c.items?.[0]?.posterPath || null,
      itemCount: c.itemCount || c.items?.length || 0,
      likesCount: c.likesCount || 0,
      snippet: c.description || '',
    }));

    const combined = [...reviewActivities, ...collectionActivities].sort(
      (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
    );

    const start = (safePage - 1) * safeLimit;
    const paged = combined.slice(start, start + safeLimit);
    const totalResults = needFiltering ? combined.length : reviewTotal + collectionTotal;
    const totalPages = Math.max(1, Math.ceil(totalResults / safeLimit));

    const payload = {
      page: safePage,
      totalPages,
      totalResults,
      followingCount: followingIds.length,
      results: paged,
    };

    ramCache.set(cacheKey, payload, 120); // 2-minute user-scoped cache
    return payload;
  });
}

// ── B. Monthly Ranking (Genuine Cineverse Reviews for Month/Year, 20m TTL) ─
export async function getMonthlyRanking({
  year,
  month,
  mediaType = 'all',
  animeMode = 'all',
  page = 1,
  limit = 20,
}) {
  const now = new Date();
  const targetYear = Math.min(Math.max(parseInt(year, 10) || now.getFullYear(), 2020), 2100);
  const targetMonth = Math.min(Math.max(parseInt(month, 10) || now.getMonth() + 1, 1), 12);
  const cleanMedia = ['movie', 'tv'].includes(mediaType) ? mediaType : 'all';
  const cleanAnime = ['all', 'hide', 'only'].includes(animeMode) ? animeMode : 'all';
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50);

  const cacheKey = `discovery:monthly:${targetYear}-${targetMonth}:${cleanMedia}`;

  const getRankedList = async () => {
    const hit = ramCache.get(cacheKey);
    if (hit) return { list: hit, fromCache: 'ram' };

    return deduplicateRequest(cacheKey, async () => {
      const start = new Date(Date.UTC(targetYear, targetMonth - 1, 1, 0, 0, 0));
      const end = new Date(Date.UTC(targetYear, targetMonth, 0, 23, 59, 59, 999));

      const matchStage = { createdAt: { $gte: start, $lte: end } };
      if (cleanMedia !== 'all') {
        matchStage.mediaType = cleanMedia;
      }

      const aggregated = await Review.aggregate([
        { $match: matchStage },
        { $sort: { createdAt: -1 } },
        {
          $group: {
            _id: {
              tmdbId: '$tmdbId',
              mediaType: '$mediaType',
              seasonNumber: '$seasonNumber',
            },
            movieTitle: { $first: '$movieTitle' },
            moviePoster: { $first: '$moviePoster' },
            totalVotes: { $sum: 1 },
            perfection: { $sum: { $cond: [{ $eq: ['$verdict', 'perfection'] }, 1, 0] } },
            goForIt: { $sum: { $cond: [{ $eq: ['$verdict', 'go_for_it'] }, 1, 0] } },
            timepass: { $sum: { $cond: [{ $eq: ['$verdict', 'timepass'] }, 1, 0] } },
            skip: { $sum: { $cond: [{ $eq: ['$verdict', 'skip'] }, 1, 0] } },
            avgRating: { $avg: '$rating' },
            latestReviewAt: { $max: '$createdAt' },
          },
        },
      ]);

      const ranked = computeBayesianMeterRanking(aggregated, 4, 65).slice(0, 100);
      const enriched = await enrichFromMovieCache(ranked);
      ramCache.set(cacheKey, enriched, 1200); // 20-minute TTL
      return { list: enriched, fromCache: 'mongodb' };
    });
  };

  const { list, fromCache } = await getRankedList();
  const filteredList =
    cleanAnime === 'hide'
      ? list.filter((it) => !it.isAnime)
      : cleanAnime === 'only'
      ? list.filter((it) => it.isAnime)
      : list;

  const totalResults = filteredList.length;
  const totalPages = Math.max(1, Math.ceil(totalResults / safeLimit));
  const startIdx = (safePage - 1) * safeLimit;
  const results = filteredList.slice(startIdx, startIdx + safeLimit).map((item, idx) => ({
    ...item,
    rank: startIdx + idx + 1,
  }));

  return {
    year: targetYear,
    month: targetMonth,
    mediaType: cleanMedia,
    animeMode: cleanAnime,
    page: safePage,
    totalPages,
    totalResults,
    results,
    fromCache,
  };
}

// ── C. Top 100 (Genuine All-Time Cineverse Meter Ranking, 45m TTL) ─────
export async function getTop100({
  mediaType = 'all',
  animeMode = 'all',
  page = 1,
  limit = 20,
}) {
  const cleanMedia = ['movie', 'tv'].includes(mediaType) ? mediaType : 'all';
  const cleanAnime = ['all', 'hide', 'only'].includes(animeMode) ? animeMode : 'all';
  const safePage = Math.max(1, Number(page) || 1);
  const safeLimit = Math.min(Math.max(Number(limit) || 20, 1), 50);

  const cacheKey = `discovery:top100:${cleanMedia}`;

  const getRankedList = async () => {
    const hit = ramCache.get(cacheKey);
    if (hit) return { list: hit, fromCache: 'ram' };

    return deduplicateRequest(cacheKey, async () => {
      const matchStage = cleanMedia !== 'all' ? { mediaType: cleanMedia } : {};

      const aggregated = await Review.aggregate([
        ...(Object.keys(matchStage).length > 0 ? [{ $match: matchStage }] : []),
        { $sort: { createdAt: -1 } },
        {
          $group: {
            _id: {
              tmdbId: '$tmdbId',
              mediaType: '$mediaType',
              seasonNumber: '$seasonNumber',
            },
            movieTitle: { $first: '$movieTitle' },
            moviePoster: { $first: '$moviePoster' },
            totalVotes: { $sum: 1 },
            perfection: { $sum: { $cond: [{ $eq: ['$verdict', 'perfection'] }, 1, 0] } },
            goForIt: { $sum: { $cond: [{ $eq: ['$verdict', 'go_for_it'] }, 1, 0] } },
            timepass: { $sum: { $cond: [{ $eq: ['$verdict', 'timepass'] }, 1, 0] } },
            skip: { $sum: { $cond: [{ $eq: ['$verdict', 'skip'] }, 1, 0] } },
            avgRating: { $avg: '$rating' },
            latestReviewAt: { $max: '$createdAt' },
          },
        },
      ]);

      const ranked = computeBayesianMeterRanking(aggregated, 5, 65).slice(0, 100);
      const enriched = await enrichFromMovieCache(ranked);
      ramCache.set(cacheKey, enriched, 2700); // 45-minute TTL
      return { list: enriched, fromCache: 'mongodb' };
    });
  };

  const { list, fromCache } = await getRankedList();
  const filteredList =
    cleanAnime === 'hide'
      ? list.filter((it) => !it.isAnime)
      : cleanAnime === 'only'
      ? list.filter((it) => it.isAnime)
      : list;

  const totalResults = filteredList.length;
  const totalPages = Math.max(1, Math.ceil(totalResults / safeLimit));
  const startIdx = (safePage - 1) * safeLimit;
  const results = filteredList.slice(startIdx, startIdx + safeLimit).map((item, idx) => ({
    ...item,
    rank: startIdx + idx + 1,
  }));

  return {
    mediaType: cleanMedia,
    animeMode: cleanAnime,
    page: safePage,
    totalPages,
    totalResults,
    results,
    fromCache,
  };
}

// ── D–G. TMDB Discovery Categories (Genre, Country, Language, Anime, etc.) ──
function mapTmdbItem(item, mediaType) {
  const genreIds = Array.isArray(item.genre_ids) ? item.genre_ids : [];
  const isAnime = item.original_language === 'ja' && genreIds.includes(16);
  return {
    tmdbId: item.id,
    mediaType,
    isAnime,
    title: item.title || item.name || 'Untitled',
    overview: item.overview || '',
    posterPath: item.poster_path || null,
    backdropPath: item.backdrop_path || null,
    releaseDate: item.release_date || item.first_air_date || '',
    voteAverage: item.vote_average || 0,
    voteCount: item.vote_count || 0,
    popularity: item.popularity || 0,
    originalLanguage: item.original_language || '',
    genreIds,
  };
}

export async function getTmdbDiscovery({
  category = 'explore',
  value = '',
  mediaType = 'all',
  sortBy = 'popularity',
  minReviews = 0,
  animeMode = 'all',
  genres = '',
  country = '',
  language = '',
  duration = '',
  decade = '',
  ageMax = '',
  ott = '',
  selectFlag = false,
  familyFlag = false,
  awardsFlag = false,
  categoryTag = '',
  franchiseId = '',
  page = 1,
}) {
  const cleanMedia = ['movie', 'tv'].includes(mediaType) ? mediaType : 'all';
  const safePage = Math.min(Math.max(Number(page) || 1, 1), 500);
  const cleanVal = String(value || '').trim();
  const cleanSort = ['popularity', 'rating', 'newest', 'most_reviewed'].includes(sortBy)
    ? sortBy
    : 'popularity';
  const cleanMinReviews = Math.max(0, Number(minReviews) || 0);
  const cleanAnime = ['all', 'hide', 'only'].includes(animeMode) ? animeMode : 'all';
  const cleanGenres = String(genres || '')
    .split(',')
    .map((g) => g.trim())
    .filter((g) => /^\d+$/.test(g));
  const cleanCountry = VALID_COUNTRIES.has(String(country || '').toUpperCase())
    ? String(country).toUpperCase()
    : '';
  const cleanLanguage = VALID_LANGUAGES.has(String(language || '').toLowerCase())
    ? String(language).toLowerCase()
    : '';
  const cleanDuration = String(duration || '').trim();
  const cleanDecade = String(decade || '').trim();
  const cleanAgeMax = String(ageMax || '').trim();
  const cleanOtt = String(ott || '')
    .split(',')
    .map((o) => o.trim())
    .filter((o) => /^\d+$/.test(o));
  const cleanCatTag = String(categoryTag || '').trim().toLowerCase();
  const cleanFranchiseId =
    /^\d+$/.test(String(franchiseId || '').trim())
      ? String(franchiseId).trim()
      : category === 'franchise' && /^\d+$/.test(cleanVal)
      ? cleanVal
      : '';

  const cacheKey = `discovery:tmdb:v2:${JSON.stringify({
    category,
    cleanVal,
    cleanMedia,
    cleanSort,
    cleanMinReviews,
    cleanAnime,
    cleanGenres,
    cleanCountry,
    cleanLanguage,
    cleanDuration,
    cleanDecade,
    cleanAgeMax,
    cleanOtt,
    selectFlag: Boolean(selectFlag),
    familyFlag: Boolean(familyFlag),
    awardsFlag: Boolean(awardsFlag),
    cleanCatTag,
    cleanFranchiseId,
    safePage,
  })}`;

  const hit = ramCache.get(cacheKey);
  if (hit) return { ...hit, fromCache: 'ram' };

  return deduplicateRequest(cacheKey, async () => {
    // Direct TMDB Franchise Collection detail items
    if (cleanFranchiseId) {
      const col = await tmdbFetch(`/collection/${cleanFranchiseId}`, { language: 'en-US' });
      let parts =
        cleanMedia === 'tv'
          ? []
          : Array.isArray(col.parts)
          ? col.parts.map((it) => mapTmdbItem(it, 'movie'))
          : [];
      if (cleanAnime === 'hide') parts = parts.filter((p) => !p.isAnime);
      if (cleanAnime === 'only') parts = parts.filter((p) => p.isAnime);
      if (familyFlag) parts = parts.filter((p) => p.genreIds.includes(10751));
      if (selectFlag) parts = parts.filter((p) => p.voteAverage >= 7.0);
      if (awardsFlag) parts = parts.filter((p) => p.voteAverage >= 7.6);
      if (cleanSort === 'rating') {
        parts.sort((a, b) => b.voteAverage - a.voteAverage);
      } else if (cleanSort === 'newest') {
        parts.sort((a, b) => (b.releaseDate || '').localeCompare(a.releaseDate || ''));
      } else if (cleanSort === 'most_reviewed') {
        parts.sort((a, b) => b.voteCount - a.voteCount);
      } else {
        parts.sort((a, b) => (a.releaseDate || '9999').localeCompare(b.releaseDate || '9999'));
      }
      const payload = {
        category: 'franchise',
        value: cleanFranchiseId,
        franchiseName: col.name || 'Franchise',
        mediaType: 'movie',
        sortBy: cleanSort,
        page: 1,
        totalPages: 1,
        totalResults: parts.length,
        results: parts,
      };
      ramCache.set(cacheKey, payload, 2700);
      return { ...payload, fromCache: 'tmdb' };
    }

    const movieSort =
      cleanSort === 'rating'
        ? 'vote_average.desc'
        : cleanSort === 'newest'
        ? 'primary_release_date.desc'
        : cleanSort === 'most_reviewed'
        ? 'vote_count.desc'
        : 'popularity.desc';
    const tvSort =
      cleanSort === 'rating'
        ? 'vote_average.desc'
        : cleanSort === 'newest'
        ? 'first_air_date.desc'
        : cleanSort === 'most_reviewed'
        ? 'vote_count.desc'
        : 'popularity.desc';

    const effectiveGenres = [...cleanGenres];
    if (category === 'genre' && /^\d+$/.test(cleanVal) && !effectiveGenres.includes(cleanVal)) {
      effectiveGenres.push(cleanVal);
    }

    let tagKeywords = '';
    if (cleanCatTag && CATEGORY_TAG_FILTERS[cleanCatTag]) {
      const tagDef = CATEGORY_TAG_FILTERS[cleanCatTag];
      if (tagDef.genres && !effectiveGenres.includes(tagDef.genres)) {
        effectiveGenres.push(tagDef.genres);
      }
      if (tagDef.keywords) {
        tagKeywords = tagDef.keywords;
      }
    }

    const effectiveFamily = Boolean(familyFlag) || category === 'family';
    const effectiveAwards = Boolean(awardsFlag) || category === 'awards';
    const effectiveSelect = Boolean(selectFlag) || category === 'select';
    const effectiveAnime = cleanAnime !== 'all' ? cleanAnime : category === 'anime' ? 'only' : 'all';

    if (effectiveFamily && !effectiveGenres.includes('10751')) {
      effectiveGenres.push('10751');
    }

    const effectiveCountry =
      cleanCountry ||
      (category === 'country' && VALID_COUNTRIES.has(cleanVal.toUpperCase())
        ? cleanVal.toUpperCase()
        : '');

    const effectiveLanguage =
      cleanLanguage ||
      (category === 'language' && VALID_LANGUAGES.has(cleanVal.toLowerCase())
        ? cleanVal.toLowerCase()
        : '');

    const buildParamsFor = (type) => {
      const base = {
        page: safePage,
        include_adult: false,
        language: 'en-US',
        sort_by: type === 'movie' ? movieSort : tvSort,
      };

      let minVotes = cleanMinReviews;
      if (cleanSort === 'rating' && minVotes < 150) minVotes = 150;
      if (effectiveSelect) {
        base['vote_average.gte'] = 7.4;
        minVotes = Math.max(minVotes, type === 'movie' ? 500 : 200);
      }
      if (effectiveAwards) {
        base['vote_average.gte'] = Math.max(base['vote_average.gte'] || 0, 7.8);
        minVotes = Math.max(minVotes, type === 'movie' ? 1200 : 400);
        if (cleanSort === 'popularity') base.sort_by = 'vote_average.desc';
      }
      if (minVotes > 0) {
        base['vote_count.gte'] = minVotes;
      }

      if (effectiveCountry) {
        base.with_origin_country = effectiveCountry;
      }
      if (effectiveLanguage) {
        base.with_original_language = effectiveLanguage;
      }
      if (tagKeywords) {
        base.with_keywords = tagKeywords;
      }

      // Genres (map movie IDs to TV equivalents when querying /discover/tv)
      if (effectiveGenres.length > 0) {
        const mapped = effectiveGenres.map((gid) =>
          type === 'tv' ? MOVIE_TO_TV_GENRE_MAP[gid] || gid : gid
        );
        base.with_genres = mapped.join(',');
      }

      // Anime filter
      if (effectiveAnime === 'only') {
        const currentG = base.with_genres ? String(base.with_genres).split(',') : [];
        if (!currentG.includes('16')) currentG.push('16');
        base.with_genres = currentG.join(',');
        base.with_original_language = 'ja';
      }

      // Duration (runtime in minutes)
      if (cleanDuration === 'under_30') {
        base['with_runtime.lte'] = 30;
      } else if (cleanDuration === '30_60') {
        base['with_runtime.gte'] = 30;
        base['with_runtime.lte'] = 60;
      } else if (cleanDuration === '1_2h') {
        base['with_runtime.gte'] = 60;
        base['with_runtime.lte'] = 120;
      } else if (cleanDuration === '2_3h') {
        base['with_runtime.gte'] = 120;
        base['with_runtime.lte'] = 180;
      } else if (cleanDuration === '3h_plus') {
        base['with_runtime.gte'] = 180;
      }

      // Decade date window
      const datePrefix = type === 'movie' ? 'primary_release_date' : 'first_air_date';
      if (cleanDecade === 'pre_1980') {
        base[`${datePrefix}.lte`] = '1979-12-31';
      } else if (cleanDecade === '1980s') {
        base[`${datePrefix}.gte`] = '1980-01-01';
        base[`${datePrefix}.lte`] = '1989-12-31';
      } else if (cleanDecade === '1990s') {
        base[`${datePrefix}.gte`] = '1990-01-01';
        base[`${datePrefix}.lte`] = '1999-12-31';
      } else if (cleanDecade === '2000s') {
        base[`${datePrefix}.gte`] = '2000-01-01';
        base[`${datePrefix}.lte`] = '2009-12-31';
      } else if (cleanDecade === '2010s') {
        base[`${datePrefix}.gte`] = '2010-01-01';
        base[`${datePrefix}.lte`] = '2019-12-31';
      } else if (cleanDecade === '2020s') {
        base[`${datePrefix}.gte`] = '2020-01-01';
        base[`${datePrefix}.lte`] = '2029-12-31';
      }

      // Age rating cap (TMDB movie certifications)
      if (type === 'movie' && cleanAgeMax && cleanAgeMax !== '18') {
        base.certification_country = 'US';
        if (cleanAgeMax === '3' || cleanAgeMax === '7') {
          base['certification.lte'] = 'G';
        } else if (cleanAgeMax === '13') {
          base['certification.lte'] = 'PG';
        } else if (cleanAgeMax === '16') {
          base['certification.lte'] = 'PG-13';
        }
      }

      // OTT Watch Providers (India region)
      if (cleanOtt.length > 0) {
        base.watch_region = 'IN';
        base.with_watch_providers = cleanOtt.join('|');
      }

      // Legacy fallback for franchise without ID
      if (category === 'franchise' && !cleanFranchiseId && type === 'movie') {
        base.with_keywords = base.with_keywords
          ? `${base.with_keywords},9663|210024`
          : '9663|210024';
        base['vote_count.gte'] = Math.max(base['vote_count.gte'] || 0, 300);
      }

      return base;
    };

    const fetchType = async (type) => {
      if (
        category === 'category' &&
        ['popular', 'now_playing', 'upcoming', 'top_rated'].includes(cleanVal) &&
        !cleanCatTag &&
        effectiveGenres.length === 0 &&
        !effectiveCountry &&
        !effectiveLanguage &&
        cleanOtt.length === 0 &&
        !cleanDuration &&
        !cleanDecade &&
        cleanMinReviews === 0 &&
        !effectiveSelect &&
        !effectiveAwards &&
        !effectiveFamily &&
        effectiveAnime === 'all'
      ) {
        const endpoint =
          type === 'tv'
            ? cleanVal === 'now_playing'
              ? '/tv/on_the_air'
              : cleanVal === 'upcoming'
              ? '/tv/airing_today'
              : `/tv/${cleanVal}`
            : `/movie/${cleanVal}`;
        const data = await tmdbFetch(endpoint, { page: safePage, language: 'en-US' });
        return {
          totalPages: Math.min(data.total_pages || 1, 500),
          totalResults: data.total_results || 0,
          items: (data.results || []).map((it) => mapTmdbItem(it, type)),
        };
      }

      const endpoint = type === 'movie' ? '/discover/movie' : '/discover/tv';
      const data = await tmdbFetch(endpoint, buildParamsFor(type));
      let items = (data.results || []).map((it) => mapTmdbItem(it, type));
      if (effectiveAnime === 'hide') {
        items = items.filter((it) => !it.isAnime);
      }
      return {
        totalPages: Math.min(data.total_pages || 1, 500),
        totalResults: data.total_results || 0,
        items,
      };
    };

    let mergedItems = [];
    let totalPages = 1;
    let totalResults = 0;

    if (cleanMedia === 'movie' || cleanMedia === 'tv') {
      const res = await fetchType(cleanMedia);
      mergedItems = res.items;
      totalPages = res.totalPages;
      totalResults = res.totalResults;
    } else {
      const [mRes, tvRes] = await Promise.allSettled([fetchType('movie'), fetchType('tv')]);
      const movies = mRes.status === 'fulfilled' ? mRes.value : { items: [], totalPages: 1, totalResults: 0 };
      const shows = tvRes.status === 'fulfilled' ? tvRes.value : { items: [], totalPages: 1, totalResults: 0 };

      totalPages = Math.max(movies.totalPages, shows.totalPages);
      totalResults = movies.totalResults + shows.totalResults;

      const combined = [...movies.items, ...shows.items];
      if (cleanSort === 'rating') {
        combined.sort((a, b) => b.voteAverage - a.voteAverage);
      } else if (cleanSort === 'newest') {
        combined.sort((a, b) => (b.releaseDate || '').localeCompare(a.releaseDate || ''));
      } else if (cleanSort === 'most_reviewed') {
        combined.sort((a, b) => b.voteCount - a.voteCount);
      } else {
        combined.sort((a, b) => b.popularity - a.popularity);
      }
      mergedItems = combined;
    }

    // Deduplicate
    const seen = new Set();
    const deduped = [];
    for (const item of mergedItems) {
      const key = `${item.mediaType}:${item.tmdbId}`;
      if (!seen.has(key)) {
        seen.add(key);
        deduped.push(item);
      }
    }

    const payload = {
      category,
      value: cleanVal,
      mediaType: cleanMedia,
      sortBy: cleanSort,
      page: safePage,
      totalPages,
      totalResults,
      results: deduped,
    };

    ramCache.set(cacheKey, payload, 2700); // 45-minute cache
    return { ...payload, fromCache: 'tmdb' };
  });
}

// ── H. Franchise Collections Directory (Live TMDB Collections) ───────────
export async function getFranchiseDirectory({ q = '', page = 1 }) {
  const cleanQ = String(q || '').trim();
  const safePage = Math.max(1, Number(page) || 1);
  const cacheKey = `discovery:franchises:${cleanQ.toLowerCase()}:p${safePage}`;
  const hit = ramCache.get(cacheKey);
  if (hit) return { ...hit, fromCache: 'ram' };

  return deduplicateRequest(cacheKey, async () => {
    if (cleanQ) {
      const data = await tmdbFetch('/search/collection', {
        query: cleanQ,
        page: safePage,
        language: 'en-US',
        include_adult: false,
      });
      const results = (data.results || [])
        .filter((c) => c.backdrop_path || c.poster_path)
        .map((c) => ({
          id: c.id,
          name: c.name,
          overview: c.overview || '',
          backdropPath: c.backdrop_path || null,
          posterPath: c.poster_path || null,
        }));
      const payload = {
        query: cleanQ,
        page: data.page || safePage,
        totalPages: Math.min(data.total_pages || 1, 20),
        totalResults: data.total_results || results.length,
        results,
      };
      ramCache.set(cacheKey, payload, 1800);
      return { ...payload, fromCache: 'tmdb' };
    }

    // Fetch real TMDB collection metadata in parallel for curated major franchises
    const settled = await Promise.allSettled(
      CURATED_FRANCHISE_IDS.map((id) =>
        tmdbFetch(`/collection/${id}`, { language: 'en-US' })
      )
    );
    const results = settled
      .filter((r) => r.status === 'fulfilled' && r.value?.id)
      .map((r) => {
        const c = r.value;
        return {
          id: c.id,
          name: c.name,
          overview: c.overview || '',
          backdropPath: c.backdrop_path || null,
          posterPath: c.poster_path || null,
          partCount: Array.isArray(c.parts) ? c.parts.length : 0,
        };
      });

    const payload = {
      query: '',
      page: 1,
      totalPages: 1,
      totalResults: results.length,
      results,
    };
    ramCache.set(cacheKey, payload, 21600); // 6-hour cache
    return { ...payload, fromCache: 'tmdb' };
  });
}
