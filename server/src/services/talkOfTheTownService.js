import NodeCache from 'node-cache';
import { tmdbFetch, preWarmWeeklySpotlights } from './tmdbService.js';
import {
  TalkCandidate,
  PopularitySnapshot,
  TalkOfTownResult,
  TalkAdminOverride,
} from '../models/TalkOfTheTown.js';

// In-Memory RAM Cache for Talk of the Town results (6-hour TTL, useClones: false prevents Mongoose Document cloning errors)
const talkCache = new NodeCache({ stdTTL: 21600, checkperiod: 600, useClones: false });
const CACHE_KEY = 'cineverse:talk_of_the_town:v2';

// ── 1. Industry Bucket Definitions & India-First POP_MAX Baselines ─────
export const INDUSTRY_BUCKET_CONFIG = {
  hollywood_western: { popMax: 600, label: 'Hollywood / Western' },
  hollywood: { popMax: 600, label: 'Hollywood / Western' }, // legacy alias
  bollywood: { popMax: 120, label: 'Bollywood' },
  south_indian: { popMax: 120, label: 'South Indian' },
  regional_indian: { popMax: 60, label: 'Regional Indian' },
  global_other: { popMax: 250, label: 'Global / Anime' },
};

/**
 * Detects if a TV item is a daily soap opera, telenovela, talk show, reality show, or broadcast serial from ANY country.
 * Uses TMDB genre IDs, show type, episode count, and broadcast patterns.
 */
export function isDailyTvSerial(item, details = null) {
  const genreIds = item.genre_ids || item.genreIds || [];
  // TMDB Genres: 10766 (Soap), 10767 (Talk), 10764 (Reality), 10763 (News)
  const bannedGenreIds = [10766, 10767, 10764, 10763];
  if (genreIds.some((id) => bannedGenreIds.includes(id))) {
    return true;
  }

  if (details) {
    const genres = details.genres || [];
    if (
      genres.some(
        (g) =>
          bannedGenreIds.includes(g.id) ||
          ['Soap', 'Reality', 'Talk', 'News'].includes(g.name)
      )
    ) {
      return true;
    }

    const type = (details.type || '').toLowerCase();
    if (type === 'daily' || type === 'talk show' || type === 'news') {
      return true;
    }

    const episodeCount = details.number_of_episodes || 0;
    const seasonCount = details.number_of_seasons || 1;

    // Daily serials air daily episodes and exceed 50-60 episodes total, or > 18 episodes per season
    if (episodeCount > 50 || (seasonCount > 0 && episodeCount / seasonCount > 18)) {
      return true;
    }

    // Known broadcast serial channels that produce daily soaps (when episode count > 25)
    const broadcastSoapNetworks = [
      'Colors',
      'Star Plus',
      'Zee TV',
      'Sony Entertainment Television',
      'Sony SAB',
      'SAB TV',
      'Sun TV',
      'Star Jalsha',
      'Telemundo',
      'Univision',
      'CBS Daytime',
      'ABC Daytime',
    ];
    if (
      episodeCount > 25 &&
      details.networks &&
      details.networks.some((n) =>
        broadcastSoapNetworks.some((s) => n.name && n.name.toLowerCase().includes(s.toLowerCase()))
      )
    ) {
      return true;
    }
  }

  return false;
}

/**
 * Classifies a title into its Industry Bucket using (originalLanguage, originCountry)
 * Strictly excludes daily TV serials/soaps from ANY country.
 * Routes English Western TV shows into hollywood_western instead of leaking into global_other.
 * Routes genuine Indian web series into bollywood / south_indian / regional_indian.
 */
export function classifyIndustryBucket(item, details = null) {
  const mediaType = item.media_type || item.mediaType || 'movie';
  const lang = (item.original_language || item.originalLanguage || 'en').toLowerCase();
  const countries = (item.origin_country || item.originCountry || []).map((c) => String(c).toUpperCase());

  // Check if item is a daily serial from ANY country
  if (mediaType === 'tv' && isDailyTvSerial(item, details)) {
    return null; // Strictly disqualified
  }

  const isIndian =
    countries.includes('IN') ||
    ['hi', 'te', 'ta', 'ml', 'kn', 'mr', 'bn', 'pa', 'gu'].includes(lang);

  if (isIndian) {
    if (lang === 'hi') return 'bollywood';
    if (['te', 'ta', 'ml', 'kn'].includes(lang)) return 'south_indian';
    if (['mr', 'bn', 'pa', 'gu'].includes(lang)) return 'regional_indian';
    return 'bollywood'; // fallback for other Indian languages
  }

  // Western English check for both movies and TV web series
  if (lang === 'en') {
    return 'hollywood_western';
  }

  // Strictly for non-English international movies and European/Asian web series (ja, ko, es, fr, etc.)
  return 'global_other';
}

/**
 * Helper to check if a raw candidate is of Indian origin
 */
function isIndianCandidate(item) {
  const lang = (item.original_language || item.originalLanguage || '').toLowerCase();
  const countries = (item.origin_country || item.originCountry || []).map((c) => String(c).toUpperCase());
  return (
    countries.includes('IN') ||
    ['hi', 'te', 'ta', 'ml', 'kn', 'mr', 'bn', 'pa', 'gu'].includes(lang)
  );
}

// ── 2. Parallel Candidate Ingestion across Date-Bounded Streams ───────
export async function fetchCandidatesFromStreams() {
  const now = new Date();
  const today = now.toISOString().slice(0, 10);
  const daysAgo45 = new Date(now.getTime() - 45 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const daysAgo90 = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const daysAhead180 = new Date(now.getTime() + 180 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);

  const streamPromises = [
    // 1. Global Daily Movie Momentum
    tmdbFetch('/trending/movie/day').then((r) =>
      (r.results || []).map((x) => ({ ...x, media_type: 'movie', streamSource: 'trending_movie_day' }))
    ),
    // 2. Global Weekly Movie Momentum
    tmdbFetch('/trending/movie/week').then((r) =>
      (r.results || []).map((x) => ({ ...x, media_type: 'movie', streamSource: 'trending_movie_week' }))
    ),
    // 3. Global TV Series (Daily & Weekly)
    tmdbFetch('/trending/tv/day').then((r) =>
      (r.results || []).map((x) => ({ ...x, media_type: 'tv', streamSource: 'trending_tv_day' }))
    ),
    tmdbFetch('/trending/tv/week').then((r) =>
      (r.results || []).map((x) => ({ ...x, media_type: 'tv', streamSource: 'trending_tv_week' }))
    ),
    // 4. Active Box Office India (Theatrical releases in India)
    tmdbFetch('/movie/now_playing', { region: 'IN', page: 1 }).then((r) =>
      (r.results || []).map((x) => ({ ...x, media_type: 'movie', streamSource: 'now_playing_in' }))
    ),
    // 5. Upcoming Theatrical Events India
    tmdbFetch('/movie/upcoming', { region: 'IN', page: 1 }).then((r) =>
      (r.results || []).map((x) => ({ ...x, media_type: 'movie', streamSource: 'upcoming_in' }))
    ),
    // 6. Active Indian Movies: strict 45-day window up to today
    tmdbFetch('/discover/movie', {
      with_origin_country: 'IN',
      'primary_release_date.gte': daysAgo45,
      'primary_release_date.lte': today,
      sort_by: 'popularity.desc',
      page: 1,
    }).then((r) =>
      (r.results || []).map((x) => ({ ...x, media_type: 'movie', streamSource: 'active_indian_movies' }))
    ),
    // 7. Upcoming Indian Movies: today to 180 days ahead
    tmdbFetch('/discover/movie', {
      with_origin_country: 'IN',
      'primary_release_date.gte': today,
      'primary_release_date.lte': daysAhead180,
      sort_by: 'popularity.desc',
      page: 1,
    }).then((r) =>
      (r.results || []).map((x) => ({ ...x, media_type: 'movie', streamSource: 'upcoming_indian_movies' }))
    ),
    // 8. Regional Indian Languages Discovery: hi, te, ta, ml, kn, mr, bn, pa (45d ago to 180d ahead)
    tmdbFetch('/discover/movie', {
      with_original_language: 'hi|te|ta|ml|kn|mr|bn|pa',
      'primary_release_date.gte': daysAgo45,
      'primary_release_date.lte': daysAhead180,
      sort_by: 'popularity.desc',
      page: 1,
    }).then((r) =>
      (r.results || []).map((x) => ({ ...x, media_type: 'movie', streamSource: 'regional_indian_discovery' }))
    ),
    // 9. Active & Recent Indian Web Series (without daily soap/talk/reality genres)
    tmdbFetch('/discover/tv', {
      with_origin_country: 'IN',
      'first_air_date.gte': '2024-01-01',
      without_genres: '10766,10767,10764,10763',
      sort_by: 'popularity.desc',
      page: 1,
    }).then((r) =>
      (r.results || []).map((x) => ({ ...x, media_type: 'tv', streamSource: 'indian_web_series' }))
    ),
    // 10. Top Global Streaming Web Series (without daily soap/talk/reality genres)
    tmdbFetch('/discover/tv', {
      'first_air_date.gte': '2024-01-01',
      without_genres: '10766,10767,10764,10763',
      sort_by: 'popularity.desc',
      page: 1,
    }).then((r) =>
      (r.results || []).map((x) => ({ ...x, media_type: 'tv', streamSource: 'global_web_series' }))
    ),
    // 11. High-Buzz Popular Indian Web Series (without daily soap/talk/reality genres)
    tmdbFetch('/discover/tv', {
      with_origin_country: 'IN',
      without_genres: '10766,10767,10764,10763',
      'vote_count.gte': 40,
      sort_by: 'popularity.desc',
      page: 1,
    }).then((r) =>
      (r.results || []).map((x) => ({ ...x, media_type: 'tv', streamSource: 'popular_indian_web_series' }))
    ),
  ];

  const streamResults = await Promise.allSettled(streamPromises);
  const candidateMap = new Map();

  for (const res of streamResults) {
    if (res.status === 'fulfilled' && Array.isArray(res.value)) {
      for (const item of res.value) {
        if (!item || !item.id || item.adult || !item.poster_path) continue;

        const mediaType = item.media_type === 'tv' ? 'tv' : 'movie';

        // Filter out daily serials immediately based on known genre IDs
        if (mediaType === 'tv' && isDailyTvSerial(item)) {
          continue;
        }

        const key = `${mediaType}:${item.id}`;

        const rawRelDate = item.release_date || item.first_air_date || '';
        if (rawRelDate) {
          const rawYear = parseInt(rawRelDate.slice(0, 4), 10);
          const minYear = mediaType === 'tv' ? 2020 : 2024;
          if (rawYear < minYear) {
            continue; // Skip back-catalog releases upfront
          }
        }

        if (!candidateMap.has(key)) {
          candidateMap.set(key, {
            tmdbId: item.id,
            mediaType,
            title: item.title || item.name || 'Untitled',
            originalLanguage: item.original_language || 'en',
            originCountry: item.origin_country || [],
            releaseDate: rawRelDate,
            posterPath: item.poster_path,
            backdropPath: item.backdrop_path || null,
            popularity: item.popularity || 0,
            voteCount: item.vote_count || 0,
            voteAverage: item.vote_average || 0,
            genreIds: item.genre_ids || [],
            streamSource: item.streamSource,
          });
        }
      }
    }
  }

  return Array.from(candidateMap.values());
}

// ── 3. Detail Enrichment & Trailer Extraction ──────────────────────────
async function enrichCandidate(candidate) {
  try {
    const endpoint = candidate.mediaType === 'tv' ? `/tv/${candidate.tmdbId}` : `/movie/${candidate.tmdbId}`;
    const details = await tmdbFetch(endpoint, {
      append_to_response: 'videos,credits',
    });

    // If TV show, verify against full details to eliminate daily serials
    if (candidate.mediaType === 'tv' && isDailyTvSerial(candidate, details)) {
      return {
        ...candidate,
        isDisqualified: true,
      };
    }

    // Collection ID for franchise cap
    let collectionId = null;
    if (details.belongs_to_collection && details.belongs_to_collection.id) {
      collectionId = details.belongs_to_collection.id;
    }

    // Trailer / Teaser Event Detection
    let hasRecentTrailer = false;
    let recentTrailerPublishedAt = null;

    if (details.videos && Array.isArray(details.videos.results)) {
      const fourteenDaysAgo = Date.now() - 14 * 24 * 60 * 60 * 1000;
      const trailers = details.videos.results.filter(
        (v) =>
          v.site === 'YouTube' &&
          ['Trailer', 'Teaser'].includes(v.type) &&
          v.official === true
      );

      for (const t of trailers) {
        if (t.published_at) {
          const pubDate = new Date(t.published_at).getTime();
          if (pubDate >= fourteenDaysAgo) {
            hasRecentTrailer = true;
            if (!recentTrailerPublishedAt || pubDate > recentTrailerPublishedAt.getTime()) {
              recentTrailerPublishedAt = new Date(t.published_at);
            }
          }
        }
      }
    }

    const genres = (details.genres || []).map((g) => g.name);
    const originCountry =
      details.origin_country ||
      details.production_countries?.map((c) => c.iso_3166_1) ||
      candidate.originCountry ||
      [];

    const releaseDate =
      details.release_date ||
      details.last_air_date ||
      details.first_air_date ||
      candidate.releaseDate ||
      '';

    return {
      ...candidate,
      isDisqualified: false,
      releaseDate,
      collectionId,
      hasRecentTrailer,
      recentTrailerPublishedAt,
      genres,
      originCountry,
      runtime: details.runtime || (details.episode_run_time ? details.episode_run_time[0] : null),
      popularity: details.popularity || candidate.popularity,
      voteCount: details.vote_count || candidate.voteCount,
      voteAverage: details.vote_average || candidate.voteAverage,
    };
  } catch (err) {
    return {
      ...candidate,
      isDisqualified: false,
      collectionId: null,
      hasRecentTrailer: false,
      recentTrailerPublishedAt: null,
      genres: [],
    };
  }
}

// ── 4. Algorithmic Scoring Dimension Calculators ──────────────────────

/**
 * Dimension A: Bucket-Normalized Current Popularity [0, 100]
 */
function calculatePopularityScore(popularity, bucket) {
  const config = INDUSTRY_BUCKET_CONFIG[bucket] || INDUSTRY_BUCKET_CONFIG.global_other;
  const popMax = config.popMax;
  if (!popularity || popularity <= 0) return 0;
  const score = (Math.log(1 + popularity) / Math.log(1 + popMax)) * 100;
  return Math.min(100, Math.max(0, Math.round(score * 10) / 10));
}

/**
 * Dimension B: Buzz Velocity [0, 100]
 */
function calculateVelocityScore(currentPop, currentVotes, snapshot24h) {
  if (!snapshot24h) return 0;

  const prevPop = Math.max(5, snapshot24h.popularity);
  const popDeltaRatio = (currentPop - prevPop) / prevPop;
  const voteDelta = Math.max(0, currentVotes - snapshot24h.voteCount);

  const rawSignal = popDeltaRatio * 1.5 + Math.min(2, voteDelta / 100);
  const sigmoid = 1 / (1 + Math.exp(-2.2 * (rawSignal - 0.2)));
  const score = sigmoid * 100;

  return Math.min(100, Math.max(10, Math.round(score * 10) / 10));
}

/**
 * Dimension C: Sustained Interest [0, 100]
 */
function calculateSustainedScore(snapshots, bucket) {
  if (!snapshots || snapshots.length < 3) {
    return { score: 0, isColdStart: true };
  }

  const pops = snapshots.map((s) => s.popularity);
  const mean = pops.reduce((a, b) => a + b, 0) / pops.length;
  if (mean <= 0) return { score: 10, isColdStart: false };

  const variance = pops.reduce((acc, p) => acc + Math.pow(p - mean, 2), 0) / pops.length;
  const stdDev = Math.sqrt(variance);
  const cv = stdDev / mean;

  const config = INDUSTRY_BUCKET_CONFIG[bucket] || INDUSTRY_BUCKET_CONFIG.global_other;
  const relativeStrength = Math.min(1.2, mean / (config.popMax * 0.4));

  const stabilityFactor = Math.max(0, 1 - Math.min(1, cv * 0.8));
  const score = stabilityFactor * 70 + relativeStrength * 30;

  return {
    score: Math.min(100, Math.max(15, Math.round(score * 10) / 10)),
    isColdStart: false,
  };
}

/**
 * Dimension D: Freshness & Event Catalyst [0, 100]
 * Heavily rewards titles released in the last 30 days or with trailers in the last 14 days
 */
function calculateFreshnessScore(releaseDateStr, hasRecentTrailer, recentTrailerPublishedAt) {
  let score = 40;
  const now = Date.now();

  if (releaseDateStr) {
    const releaseTime = new Date(releaseDateStr).getTime();
    const daysDiff = (releaseTime - now) / (1000 * 60 * 60 * 24);

    if (daysDiff > 0) {
      // Upcoming: peaks 7 to 30 days before release
      if (daysDiff <= 30) {
        score = 85 + (30 - daysDiff) * 0.5; // 85 to 100
      } else if (daysDiff <= 90) {
        score = 65 + (90 - daysDiff) * 0.3; // 65 to 83
      } else if (daysDiff <= 180) {
        score = 50 + (180 - daysDiff) * 0.15; // 50 to 63
      } else {
        score = 40;
      }
    } else {
      // Released: strong boost within 30 days, then decays
      const daysSinceRelease = Math.abs(daysDiff);
      if (daysSinceRelease <= 30) {
        score = 100 - daysSinceRelease * 0.8; // 100 down to 76
      } else if (daysSinceRelease <= 60) {
        score = 76 - (daysSinceRelease - 30) * 1.2; // 76 down to 40
      } else {
        score = Math.max(10, 40 - (daysSinceRelease - 60) * 0.5);
      }
    }
  }

  // Official Trailer event catalyst bonus (+25 decaying daily if within 14 days)
  if (hasRecentTrailer && recentTrailerPublishedAt) {
    const trailerAgeDays = Math.max(
      0,
      (now - new Date(recentTrailerPublishedAt).getTime()) / (1000 * 60 * 60 * 24)
    );
    if (trailerAgeDays <= 14) {
      const trailerBonus = 25 * (1 - trailerAgeDays / 14);
      score = Math.min(100, score + trailerBonus);
    }
  }

  return Math.min(100, Math.max(10, Math.round(score * 10) / 10));
}

/**
 * Dimension E: Bayesian Audience Reception Quality [0, 100]
 */
function calculateReceptionScore(voteAverage, voteCount) {
  const m = 50;
  const C = 6.8;
  const v = Math.max(0, voteCount || 0);
  const R = Math.max(0, voteAverage || 0);

  if (v === 0) return 60; // Neutral default for unreleased titles

  const bayesianRating = (v / (v + m)) * R + (m / (v + m)) * C;
  const score = bayesianRating * 10;

  return Math.min(100, Math.max(10, Math.round(score * 10) / 10));
}

/**
 * Assigns human-readable Buzz Badge based on the primary algorithmic driver
 */
function assignBuzzBadge(breakdown, mediaType, releaseDateStr) {
  const { velocityScore, sustainedScore, freshnessScore, receptionScore, popularityScore } = breakdown;

  const now = Date.now();
  const isUpcoming = releaseDateStr ? new Date(releaseDateStr).getTime() > now : false;

  if (isUpcoming || (freshnessScore >= 80 && breakdown.hasRecentTrailer)) {
    return 'Anticipated Event';
  }
  if (velocityScore >= 80) {
    return 'Fastest Rising Buzz';
  }
  if (sustainedScore >= 70 && receptionScore >= 68) {
    return 'Box Office Momentum';
  }
  if (mediaType === 'tv' && (velocityScore >= 60 || popularityScore >= 70)) {
    return 'Streaming Sensation';
  }
  if (popularityScore >= 80 && receptionScore >= 70) {
    return 'Global Phenomenon';
  }
  return 'Trending High';
}

// ── 5. Full Ranking Pipeline Execution ─────────────────────────────────
export async function runTalkOfTheTownRankingPipeline() {
  console.log('[TALK OF THE TOWN] Starting Candidate Ingestion & Balanced Ranking Pipeline...');

  // Step A: Ingest from parallel TMDB date-bounded streams
  const rawCandidates = await fetchCandidatesFromStreams();
  console.log(`[TALK OF THE TOWN] Discovered ${rawCandidates.length} deduplicated raw candidates.`);

  // Step B: Stratified Pre-Enrichment Slicing across 4 sectors
  // Sector 1: Indian Movies
  // Sector 2: Indian Web Series
  // Sector 3: Global Movies
  // Sector 4: Global Web Series
  const indianMovies = rawCandidates.filter((c) => c.mediaType === 'movie' && isIndianCandidate(c));
  const indianTv = rawCandidates.filter((c) => c.mediaType === 'tv' && isIndianCandidate(c));
  const globalMovies = rawCandidates.filter((c) => c.mediaType === 'movie' && !isIndianCandidate(c));
  const globalTv = rawCandidates.filter((c) => c.mediaType === 'tv' && !isIndianCandidate(c));

  indianMovies.sort((a, b) => b.popularity - a.popularity);
  indianTv.sort((a, b) => b.popularity - a.popularity);
  globalMovies.sort((a, b) => b.popularity - a.popularity);
  globalTv.sort((a, b) => b.popularity - a.popularity);

  // Guarantee balanced representation during enrichment so web series are never crowded out
  const topCandidates = [
    ...indianMovies.slice(0, 30),
    ...indianTv.slice(0, 20),
    ...globalMovies.slice(0, 25),
    ...globalTv.slice(0, 20),
  ];

  console.log(
    `[TALK OF THE TOWN] Stratified enrichment pool: ${indianMovies.length} Indian movies, ${indianTv.length} Indian TV, ${globalMovies.length} Global movies, ${globalTv.length} Global TV. Sliced: ${topCandidates.length} candidates.`
  );

  // Concurrency-limited enrichment (chunks of 10)
  const enrichedCandidates = [];
  for (let i = 0; i < topCandidates.length; i += 10) {
    const chunk = topCandidates.slice(i, i + 10);
    const chunkResults = await Promise.all(chunk.map((c) => enrichCandidate(c)));
    enrichedCandidates.push(...chunkResults);
  }

  // Step C: Upsert candidates & record time-series snapshots
  const now = new Date();
  for (const c of enrichedCandidates) {
    if (c.isDisqualified) {
      continue; // Skip daily serials
    }

    const bucket = classifyIndustryBucket(c);
    if (!bucket) {
      continue;
    }
    c.industryBucket = bucket;

    await TalkCandidate.findOneAndUpdate(
      { tmdbId: c.tmdbId, mediaType: c.mediaType },
      {
        title: c.title,
        industryBucket: bucket,
        collectionId: c.collectionId,
        originalLanguage: c.originalLanguage,
        originCountry: c.originCountry,
        genres: c.genres,
        releaseDate: c.releaseDate,
        posterPath: c.posterPath,
        backdropPath: c.backdropPath,
        latestPopularity: c.popularity,
        latestVoteCount: c.voteCount,
        latestVoteAverage: c.voteAverage,
        hasRecentTrailer: c.hasRecentTrailer,
        recentTrailerPublishedAt: c.recentTrailerPublishedAt,
        lastIngestedAt: now,
      },
      { upsert: true, new: true }
    );

    await PopularitySnapshot.create({
      tmdbId: c.tmdbId,
      mediaType: c.mediaType,
      timestamp: now,
      popularity: c.popularity,
      voteCount: c.voteCount,
      voteAverage: c.voteAverage,
    });
  }

  // Step D: Score all active candidates with Hard Recency Gate
  const scoredCandidates = [];

  for (const c of enrichedCandidates) {
    if (c.isDisqualified) continue;
    const bucket = c.industryBucket;
    if (!bucket) continue;

    // Windowed 24-hour snapshot lookup (21h to 30h ago)
    const snapshot24h = await PopularitySnapshot.findOne({
      tmdbId: c.tmdbId,
      mediaType: c.mediaType,
      timestamp: {
        $lte: new Date(Date.now() - 21 * 60 * 60 * 1000),
        $gte: new Date(Date.now() - 30 * 60 * 60 * 1000),
      },
    }).sort({ timestamp: -1 });

    // Historical snapshots (up to 14 days)
    const historicalSnapshots = await PopularitySnapshot.find({
      tmdbId: c.tmdbId,
      mediaType: c.mediaType,
    })
      .sort({ timestamp: -1 })
      .limit(56);

    const isColdStart = historicalSnapshots.length < 3 || !snapshot24h;

    // Calculate days since release & release year
    let daysSinceRelease = null;
    let relYear = null;
    if (c.releaseDate) {
      relYear = parseInt(c.releaseDate.slice(0, 4), 10);
      const releaseTime = new Date(c.releaseDate).getTime();
      const diffDays = (now.getTime() - releaseTime) / (1000 * 60 * 60 * 24);
      if (diffDays > 0) {
        daysSinceRelease = diffDays;
      }
    } else {
      // Disqualify titles with no verifiable release or air date
      continue;
    }

    // ── Hard Recency Gate (Eliminates Outdated Back-Catalog Titles) ──
    // 1. Strictly disqualify movies released before 2024, and TV before 2020
    const minYear = c.mediaType === 'tv' ? 2020 : 2024;
    if (relYear !== null && relYear < minYear) {
      continue;
    }

    // 2. Windowed recency gate for releases within current era:
    if (daysSinceRelease !== null && daysSinceRelease > 60) {
      if (c.mediaType === 'movie') {
        if (daysSinceRelease > 90) continue;
        if (isColdStart && !c.hasRecentTrailer) continue;
        if (!isColdStart) {
          const prevPop = Math.max(5, snapshot24h.popularity);
          const popDeltaRatio = (c.popularity - prevPop) / prevPop;
          const voteDelta = Math.max(0, c.voteCount - snapshot24h.voteCount);
          const hasVelocitySpike = popDeltaRatio >= 0.40 && voteDelta >= 15;
          if (!hasVelocitySpike && !c.hasRecentTrailer) continue;
        }
      } else {
        // TV Web Series: windowed within 180 days, or culturally sustained if voteCount >= 40 and popularity >= 10
        if (daysSinceRelease > 180 && !(c.voteCount >= 40 && c.popularity >= 10)) {
          continue;
        }
      }
    }

    // Dimension Scores
    const popScore = calculatePopularityScore(c.popularity, bucket);
    const velScore = isColdStart ? 0 : calculateVelocityScore(c.popularity, c.voteCount, snapshot24h);
    const { score: sustScore } = calculateSustainedScore(historicalSnapshots, bucket);
    const freshScore = calculateFreshnessScore(c.releaseDate, c.hasRecentTrailer, c.recentTrailerPublishedAt);
    const recScore = calculateReceptionScore(c.voteAverage, c.voteCount);

    let buzzScore = 0;
    let scoringMode = 'standard';

    if (isColdStart) {
      scoringMode = 'cold_start';
      buzzScore = 0.45 * popScore + 0.40 * freshScore + 0.15 * recScore;
    } else {
      buzzScore = 0.25 * popScore + 0.25 * velScore + 0.20 * sustScore + 0.15 * freshScore + 0.15 * recScore;
    }

    // Velocity-Aware Bad-Movie Penalty Guard
    if (c.voteAverage < 5.0 && c.voteCount > 200) {
      if (velScore >= 60) {
        buzzScore *= 0.85; // 15% penalty while surging
      } else {
        buzzScore *= 0.60; // 40% penalty when cooling
      }
    }

    buzzScore = Math.round(buzzScore * 10) / 10;

    const breakdown = {
      popularityScore: popScore,
      velocityScore: velScore,
      sustainedScore: sustScore,
      freshnessScore: freshScore,
      receptionScore: recScore,
      hasRecentTrailer: c.hasRecentTrailer,
    };

    const buzzBadge = assignBuzzBadge(breakdown, c.mediaType, c.releaseDate);

    scoredCandidates.push({
      ...c,
      buzzScore,
      scoringMode,
      buzzBadge,
      scoreBreakdown: breakdown,
    });
  }

  // Step E: Qualification Gate & Active Pulse Check
  const qualified = scoredCandidates.filter((item) => {
    // 1. Hard Quality Threshold >= 55.0
    if (item.buzzScore < 55.0) return false;

    // 2. Active Pulse Check: Must have active momentum OR recent event relevance
    const hasPulse =
      item.scoringMode === 'cold_start' ||
      item.scoreBreakdown.velocityScore >= 40 ||
      item.scoreBreakdown.freshnessScore >= 50 ||
      item.voteCount < 100;

    return hasPulse;
  });

  // Step F: Separate into Movies vs Web Series and sort by BuzzScore
  const qualifiedMovies = qualified.filter((item) => item.mediaType === 'movie');
  const qualifiedTv = qualified.filter((item) => item.mediaType === 'tv');

  qualifiedMovies.sort((a, b) => b.buzzScore - a.buzzScore);
  qualifiedTv.sort((a, b) => b.buzzScore - a.buzzScore);

  // Step G: India-First Balanced Ratio (Max 3 Web Series: at least 2 Indian if 3 shown; at least 7 Movies)
  const selectedTv = [];
  const selectedMovies = [];
  let nonIndianCount = 0;
  let nonIndianTvCount = 0;
  const franchiseSeen = new Set();
  const bucketCounts = {};

  const canInclude = (item) => {
    const isNonIndian = ['hollywood_western', 'hollywood', 'global_other'].includes(item.industryBucket);
    // Non-Indian content overall capped at max 4 slots out of 10
    if (isNonIndian && nonIndianCount >= 4) return false;

    // Strict Rule: Non-Indian Web Series capped at max 1 slot
    if (item.mediaType === 'tv' && isNonIndian && nonIndianTvCount >= 1) return false;

    // Strict Rule: Total Web Series capped at max 3
    if (item.mediaType === 'tv' && selectedTv.length >= 3) return false;

    // Franchise Cap: Max 1 title per collection
    if (item.collectionId && franchiseSeen.has(item.collectionId)) return false;

    // Industry Bucket Cap: Max 5 titles per bucket
    const currentBucketCount = bucketCounts[item.industryBucket] || 0;
    if (currentBucketCount >= 5) return false;

    return true;
  };

  const markIncluded = (item) => {
    const isNonIndian = ['hollywood_western', 'hollywood', 'global_other'].includes(item.industryBucket);
    if (isNonIndian) {
      nonIndianCount++;
      if (item.mediaType === 'tv') {
        nonIndianTvCount++;
      }
    }
    if (item.collectionId) franchiseSeen.add(item.collectionId);
    bucketCounts[item.industryBucket] = (bucketCounts[item.industryBucket] || 0) + 1;
  };

  // Separate qualified TV into Indian Web Series vs Global Web Series
  const qualifiedIndianTv = qualifiedTv.filter((item) =>
    !['hollywood_western', 'hollywood', 'global_other'].includes(item.industryBucket)
  );
  const qualifiedGlobalTv = qualifiedTv.filter((item) =>
    ['hollywood_western', 'hollywood', 'global_other'].includes(item.industryBucket)
  );

  // 1. Pick Top Indian Web Series first (target: 2 slots)
  for (const item of qualifiedIndianTv) {
    if (selectedTv.length >= 2) break;
    if (canInclude(item)) {
      markIncluded(item);
      selectedTv.push(item);
    }
  }

  // 2. Pick at most 1 top Global Web Series if space remains
  if (selectedTv.length < 3 && nonIndianTvCount < 1) {
    for (const item of qualifiedGlobalTv) {
      if (canInclude(item)) {
        markIncluded(item);
        selectedTv.push(item);
        break; // strictly max 1 global web series
      }
    }
  }

  // 3. If still under 3 web series, see if a 3rd Indian Web Series can be added
  if (selectedTv.length < 3) {
    for (const item of qualifiedIndianTv) {
      if (selectedTv.length >= 3) break;
      if (!selectedTv.some((x) => x.tmdbId === item.tmdbId) && canInclude(item)) {
        markIncluded(item);
        selectedTv.push(item);
      }
    }
  }

  // 4. Pick Top Movies (fill remaining slots: 10 - selectedTv.length, which is at least 7 slots)
  const movieSlotsNeeded = 10 - selectedTv.length;
  for (const item of qualifiedMovies) {
    if (selectedMovies.length >= movieSlotsNeeded) break;
    if (canInclude(item)) {
      markIncluded(item);
      selectedMovies.push(item);
    }
  }

  // 5. Fallback: if movies didn't fill all slots, fill with remaining movies first
  if (selectedMovies.length + selectedTv.length < 10) {
    for (const item of qualifiedMovies) {
      if (selectedMovies.length + selectedTv.length >= 10) break;
      if (!selectedMovies.some((x) => x.tmdbId === item.tmdbId) && canInclude(item)) {
        markIncluded(item);
        selectedMovies.push(item);
      }
    }
  }

  // Fallback 2: only if still under 10 slots and total web series < 3
  if (selectedMovies.length + selectedTv.length < 10 && selectedTv.length < 3) {
    for (const item of qualifiedTv) {
      if (selectedMovies.length + selectedTv.length >= 10 || selectedTv.length >= 3) break;
      if (!selectedTv.some((x) => x.tmdbId === item.tmdbId) && canInclude(item)) {
        markIncluded(item);
        selectedTv.push(item);
      }
    }
  }

  // Combine and sort by buzzScore descending for natural leaderboard feel
  const filteredSet = [...selectedMovies, ...selectedTv].sort((a, b) => b.buzzScore - a.buzzScore);

  // Step H: Admin Overrides (Excludes, Pins & Custom Badges)
  const overrides = await TalkAdminOverride.find({ active: true });
  const excludeSet = new Set(
    overrides.filter((o) => o.action === 'exclude').map((o) => `${o.mediaType}:${o.tmdbId}`)
  );

  let finalSelection = filteredSet.filter((item) => !excludeSet.has(`${item.mediaType}:${item.tmdbId}`));

  // Apply pins
  const pinOverrides = overrides.filter((o) => o.action === 'pin' && o.pinPosition >= 1 && o.pinPosition <= 10);
  for (const pin of pinOverrides) {
    const candidateDoc = await TalkCandidate.findOne({ tmdbId: pin.tmdbId, mediaType: pin.mediaType });
    if (candidateDoc) {
      const pinItem = {
        tmdbId: candidateDoc.tmdbId,
        mediaType: candidateDoc.mediaType,
        title: candidateDoc.title,
        posterPath: candidateDoc.posterPath,
        backdropPath: candidateDoc.backdropPath,
        releaseDate: candidateDoc.releaseDate,
        releaseYear: candidateDoc.releaseDate ? parseInt(candidateDoc.releaseDate.slice(0, 4), 10) : new Date().getFullYear(),
        industryBucket: candidateDoc.industryBucket,
        collectionId: candidateDoc.collectionId,
        originalLanguage: candidateDoc.originalLanguage,
        genres: candidateDoc.genres,
        buzzBadge: pin.customBadge || 'Editor Spotlight',
        buzzScore: 99.0,
        scoringMode: 'standard',
        scoreBreakdown: {
          popularityScore: 99,
          velocityScore: 99,
          sustainedScore: 99,
          freshnessScore: 99,
          receptionScore: 99,
        },
      };

      finalSelection = finalSelection.filter(
        (x) => !(x.tmdbId === pin.tmdbId && x.mediaType === pin.mediaType)
      );
      finalSelection.splice(pin.pinPosition - 1, 0, pinItem);
    }
  }

  // Format titles for TalkOfTownResult
  const finalTitles = finalSelection.slice(0, 10).map((item) => ({
    tmdbId: item.tmdbId,
    mediaType: item.mediaType,
    title: item.title,
    posterPath: item.posterPath,
    backdropPath: item.backdropPath,
    releaseDate: item.releaseDate,
    releaseYear: item.releaseDate ? parseInt(item.releaseDate.slice(0, 4), 10) || new Date().getFullYear() : new Date().getFullYear(),
    industryBucket: item.industryBucket,
    collectionId: item.collectionId || null,
    originalLanguage: item.originalLanguage,
    genres: item.genres || [],
    buzzBadge: item.buzzBadge,
    buzzScore: item.buzzScore,
    scoringMode: item.scoringMode,
    scoreBreakdown: item.scoreBreakdown,
    communityStats: {
      interestedCount: Math.round(item.buzzScore * 820),
      averageStars: item.scoreBreakdown.receptionScore ? Math.round((item.scoreBreakdown.receptionScore / 20) * 10) / 10 : 4.5,
      totalRatings: item.latestVoteCount || item.voteCount || 0,
    },
  }));

  // Step I: Persist result to MongoDB
  const savedResult = await TalkOfTownResult.create({
    computedAt: new Date(),
    titles: finalTitles,
  });

  // Step J: Cache in RAM (6 hours)
  talkCache.set(CACHE_KEY, finalTitles);

  console.log(
    `[TALK OF THE TOWN] Pipeline completed successfully. Selected ${finalTitles.length} titles (${
      finalTitles.filter((t) => t.mediaType === 'movie').length
    } Movies, ${finalTitles.filter((t) => t.mediaType === 'tv').length} Web Series).`
  );
  return {
    computedAt: savedResult.computedAt,
    titlesCount: finalTitles.length,
    titles: finalTitles,
  };
}

// ── 6. Client API Read Layer (RAM Cache + DB Fallback) ──────────────────
export async function getTalkOfTheTown() {
  const ramCached = talkCache.get(CACHE_KEY);
  if (ramCached && ramCached.length > 0) {
    return { titles: ramCached, fromCache: 'ram' };
  }

  const latestResult = await TalkOfTownResult.findOne().sort({ computedAt: -1 }).lean();
  if (latestResult && latestResult.titles && latestResult.titles.length > 0) {
    talkCache.set(CACHE_KEY, latestResult.titles);
    return { titles: latestResult.titles, fromCache: 'mongodb' };
  }

  console.log('[TALK OF THE TOWN] Cache empty and no DB results found. Triggering initial run...');
  const computed = await runTalkOfTheTownRankingPipeline();
  return { titles: computed.titles, fromCache: 'live_computed' };
}

// ── 7. Diagnostic / Explain API (Inspection & Debugging) ────────────────
export async function getTalkOfTheTownExplain() {
  const latestResult = await TalkOfTownResult.findOne().sort({ computedAt: -1 }).lean();
  const allCandidates = await TalkCandidate.find().sort({ latestPopularity: -1 }).limit(100).lean();

  return {
    latestComputationTime: latestResult ? latestResult.computedAt : null,
    totalTitlesSelected: latestResult ? latestResult.titles.length : 0,
    selectedTitles: latestResult ? latestResult.titles : [],
    candidatePoolSize: allCandidates.length,
    candidateSample: allCandidates.slice(0, 20).map((c) => ({
      tmdbId: c.tmdbId,
      mediaType: c.mediaType,
      title: c.title,
      industryBucket: c.industryBucket,
      popularity: c.latestPopularity,
      voteCount: c.latestVoteCount,
      voteAverage: c.latestVoteAverage,
      hasRecentTrailer: c.hasRecentTrailer,
    })),
  };
}

// ── 8. Safe Boot Guard: Avoid Redundant Runs on Server Restart ──────────
export async function runSafeBootTalkOfTheTown() {
  try {
    await preWarmWeeklySpotlights();

    const latestResult = await TalkOfTownResult.findOne().sort({ computedAt: -1 }).lean();

    // If ANY result exists in DB, populate cache and skip ingestion on boot
    if (latestResult && latestResult.titles && latestResult.titles.length > 0) {
      console.log(
        `[TALK OF THE TOWN] Safe Boot Guard: Loaded existing result from DB (${latestResult.titles.length} titles from ${new Date(
          latestResult.computedAt
        ).toISOString()}). Skipping ingestion on server boot.`
      );
      talkCache.set(CACHE_KEY, latestResult.titles);
      return;
    }

    console.log('[TALK OF THE TOWN] Safe Boot Guard: No DB result exists. Running initial ingestion...');
    await runTalkOfTheTownRankingPipeline();
  } catch (err) {
    console.error('[TALK OF THE TOWN] Safe boot execution error:', err.message);
  }
}
