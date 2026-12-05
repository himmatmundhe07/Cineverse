import dns from 'dns';
import NodeCache from 'node-cache';
import { Movie } from '../models/Movie.js';
import { Person } from '../models/Person.js';
import { SearchCache } from '../models/SearchCache.js';
import { OttWeeklySpotlight, OttFeaturedHistory } from '../models/OttSpotlight.js';

// Fix Indian ISP (Jio/Airtel) DNS poisoning/hijack for api.themoviedb.org
const originalDnsLookup = dns.lookup;
dns.lookup = function (hostname, options, callback) {
  if (typeof options === 'function') {
    callback = options;
    options = {};
  }
  if (hostname === 'api.themoviedb.org') {
    // Verified AWS CloudFront edge IPs for api.themoviedb.org
    const cloudfrontIps = ['3.175.86.50', '3.175.86.37', '3.175.86.67', '3.175.86.103'];
    const chosenIp = cloudfrontIps[Math.floor(Math.random() * cloudfrontIps.length)];
    if (options && options.all) {
      return callback(null, [{ address: chosenIp, family: 4 }]);
    }
    return callback(null, chosenIp, 4);
  }
  return originalDnsLookup.call(dns, hostname, options, callback);
};

// ── 1. Layer-1 In-Memory RAM Cache (Default 10-minute TTL, capped for 512MB hosts) ──
export const ramCache = new NodeCache({
  stdTTL: 600, // 10 minutes in seconds
  checkperiod: 120, // purge expired keys every 2 minutes
  maxKeys: 400, // cap entries safely for Render's 512MB RAM tier
  useClones: false,
});

// Evict oldest key if maxKeys is reached so NodeCache never throws ECACHEFULL
const rawRamSet = ramCache.set.bind(ramCache);
ramCache.set = (key, val, ttl) => {
  try {
    return ttl !== undefined ? rawRamSet(key, val, ttl) : rawRamSet(key, val);
  } catch (err) {
    if (err?.errorcode === 'ECACHEFULL') {
      const oldestKey = ramCache.keys()[0];
      if (oldestKey) ramCache.del(oldestKey);
      try {
        return ttl !== undefined ? rawRamSet(key, val, ttl) : rawRamSet(key, val);
      } catch {
        return false;
      }
    }
    throw err;
  }
};

// ── 2. In-flight Request Deduplication Map ─────────────────────────────
const inFlightRequests = new Map();

/**
 * Deduplicates concurrent identical requests
 */
export async function deduplicateRequest(key, fetchFn) {
  if (inFlightRequests.has(key)) {
    return inFlightRequests.get(key);
  }

  const promise = (async () => {
    try {
      return await fetchFn();
    } finally {
      inFlightRequests.delete(key);
    }
  })();

  inFlightRequests.set(key, promise);
  return promise;
}

// ── 3. TMDB API Helper ────────────────────────────────────────────────
const TMDB_BASE_URL = 'https://api.themoviedb.org/3';

function getTmdbHeaders() {
  const token = process.env.TMDB_READ_ACCESS_TOKEN || process.env.TMDB_API_KEY;
  if (!token) {
    throw new Error('TMDB_READ_ACCESS_TOKEN or TMDB_API_KEY is not configured in .env');
  }

  // If using v4 Read Access Token (starts with eyJ... or long bearer)
  if (token.startsWith('eyJ') || token.length > 50) {
    return {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
  }

  // Fallback for v3 API key
  return {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
}

function buildTmdbUrl(endpoint, params = {}) {
  const url = new URL(`${TMDB_BASE_URL}${endpoint}`);
  const token = process.env.TMDB_READ_ACCESS_TOKEN || process.env.TMDB_API_KEY;

  // If using short v3 API Key and not a bearer token
  if (token && !token.startsWith('eyJ') && token.length <= 50) {
    url.searchParams.set('api_key', token);
  }

  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null) {
      url.searchParams.set(key, String(val));
    }
  });

  return url.toString();
}

export async function tmdbFetch(endpoint, params = {}) {
  const url = buildTmdbUrl(endpoint, params);
  const response = await fetch(url, {
    headers: getTmdbHeaders(),
  });

  if (!response.ok) {
    const errorText = await response.text();
    const error = new Error(`TMDB API Error [${response.status}]: ${errorText}`);
    error.status = response.status;
    throw error;
  }

  return response.json();
}

// ── 4. ISO Week Key Calculator (e.g. "2026-W48") ───────────────────────
export function getISOWeekKey(d = new Date()) {
  const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
  const dayNum = date.getUTCDay() || 7;
  date.setUTCDate(date.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(date.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil(((date.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${date.getUTCFullYear()}-W${String(weekNo).padStart(2, '0')}`;
}

// ── 5. Search Movies with 2-Layer Cache (10 min TTL) ───────────────────
export async function searchMovies(rawQuery, page = 1) {
  const normalizedQuery = (rawQuery || '').trim().replace(/\s+/g, ' ').toLowerCase();
  if (!normalizedQuery) {
    return { page: 1, totalPages: 0, totalResults: 0, results: [] };
  }

  const safePage = Math.max(1, Number(page) || 1);
  const cacheKey = `search:${normalizedQuery}:p${safePage}`;
  const ttlSeconds = 600; // 10 minutes

  // 1. Check RAM Cache
  const ramCached = ramCache.get(cacheKey);
  if (ramCached) {
    return { ...ramCached, fromCache: 'ram' };
  }

  // 2. Request deduplication for MongoDB check + TMDB fetch
  return deduplicateRequest(cacheKey, async () => {
    const dbCached = await SearchCache.findOne({ cacheKey }).lean();
    if (dbCached && (!dbCached.expiresAt || new Date(dbCached.expiresAt) > new Date())) {
      const data = {
        page: dbCached.page,
        totalPages: dbCached.totalPages,
        totalResults: dbCached.totalResults,
        results: dbCached.results,
      };
      ramCache.set(cacheKey, data, ttlSeconds);
      return { ...data, fromCache: 'mongodb' };
    }

    const tmdbData = await tmdbFetch('/search/movie', {
      query: normalizedQuery,
      page: safePage,
      include_adult: false,
      language: 'en-US',
    });

    const parsedResults = (tmdbData.results || []).map((item) => ({
      tmdbId: item.id,
      mediaType: 'movie',
      title: item.title,
      overview: item.overview || '',
      posterPath: item.poster_path || null,
      backdropPath: item.backdrop_path || null,
      releaseDate: item.release_date || '',
      voteAverage: item.vote_average || 0,
      voteCount: item.vote_count || 0,
      genreIds: item.genre_ids || [],
    }));

    const resultPayload = {
      page: tmdbData.page || safePage,
      totalPages: tmdbData.total_pages || 1,
      totalResults: tmdbData.total_results || parsedResults.length,
      results: parsedResults,
    };

    await SearchCache.findOneAndUpdate(
      { cacheKey },
      {
        cacheKey,
        category: 'movie',
        query: normalizedQuery,
        ...resultPayload,
        expiresAt: new Date(Date.now() + ttlSeconds * 1000),
        createdAt: new Date(),
      },
      { upsert: true, new: true }
    );

    ramCache.set(cacheKey, resultPayload, ttlSeconds);
    return { ...resultPayload, fromCache: 'tmdb' };
  });
}

// ── 5B. Search Content (Movies, Shows, Anime via Multi Search - 10m TTL) ──
export async function searchMulti(rawQuery, page = 1) {
  const normalizedQuery = (rawQuery || '').trim().replace(/\s+/g, ' ').toLowerCase();
  if (!normalizedQuery) {
    return { page: 1, totalPages: 0, totalResults: 0, results: [] };
  }

  const safePage = Math.max(1, Number(page) || 1);
  const cacheKey = `search_multi:${normalizedQuery}:p${safePage}`;
  const ttlSeconds = 600; // 10 minutes

  const ramCached = ramCache.get(cacheKey);
  if (ramCached) return { ...ramCached, fromCache: 'ram' };

  return deduplicateRequest(cacheKey, async () => {
    const dbCached = await SearchCache.findOne({ cacheKey }).lean();
    if (dbCached && (!dbCached.expiresAt || new Date(dbCached.expiresAt) > new Date())) {
      const data = {
        page: dbCached.page,
        totalPages: dbCached.totalPages,
        totalResults: dbCached.totalResults,
        results: dbCached.results,
      };
      ramCache.set(cacheKey, data, ttlSeconds);
      return { ...data, fromCache: 'mongodb' };
    }

    const tmdbData = await tmdbFetch('/search/multi', {
      query: normalizedQuery,
      page: safePage,
      include_adult: false,
      language: 'en-US',
    });

    const seenKeys = new Set();
    const parsedResults = [];

    for (const item of tmdbData.results || []) {
      if (item.media_type !== 'movie' && item.media_type !== 'tv') continue;
      const dedupeKey = `${item.media_type}:${item.id}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      const genreIds = Array.isArray(item.genre_ids) ? item.genre_ids : [];
      const isAnime = item.original_language === 'ja' && genreIds.includes(16);

      parsedResults.push({
        tmdbId: item.id,
        mediaType: item.media_type,
        isAnime,
        title: item.title || item.name || 'Untitled',
        overview: item.overview || '',
        posterPath: item.poster_path || null,
        backdropPath: item.backdrop_path || null,
        releaseDate: item.release_date || item.first_air_date || '',
        voteAverage: item.vote_average || 0,
        voteCount: item.vote_count || 0,
        genreIds,
        popularity: item.popularity || 0,
      });
    }

    const resultPayload = {
      page: tmdbData.page || safePage,
      totalPages: Math.min(tmdbData.total_pages || 1, 500),
      totalResults: tmdbData.total_results || parsedResults.length,
      results: parsedResults,
    };

    await SearchCache.findOneAndUpdate(
      { cacheKey },
      {
        cacheKey,
        category: 'content',
        query: normalizedQuery,
        ...resultPayload,
        expiresAt: new Date(Date.now() + ttlSeconds * 1000),
        createdAt: new Date(),
      },
      { upsert: true, new: true }
    );

    ramCache.set(cacheKey, resultPayload, ttlSeconds);
    return { ...resultPayload, fromCache: 'tmdb' };
  });
}

// ── 5C. Search People (Cast & Crew via TMDB - 45 min TTL) ──────────────
export async function searchPeople(rawQuery, page = 1) {
  const normalizedQuery = (rawQuery || '').trim().replace(/\s+/g, ' ').toLowerCase();
  if (!normalizedQuery) {
    return { page: 1, totalPages: 0, totalResults: 0, results: [] };
  }

  const safePage = Math.max(1, Number(page) || 1);
  const cacheKey = `search_people:${normalizedQuery}:p${safePage}`;
  const ttlSeconds = 2700; // 45 minutes

  const ramCached = ramCache.get(cacheKey);
  if (ramCached) return { ...ramCached, fromCache: 'ram' };

  return deduplicateRequest(cacheKey, async () => {
    const dbCached = await SearchCache.findOne({ cacheKey }).lean();
    if (dbCached && (!dbCached.expiresAt || new Date(dbCached.expiresAt) > new Date())) {
      const data = {
        page: dbCached.page,
        totalPages: dbCached.totalPages,
        totalResults: dbCached.totalResults,
        results: dbCached.results,
      };
      ramCache.set(cacheKey, data, ttlSeconds);
      return { ...data, fromCache: 'mongodb' };
    }

    const tmdbData = await tmdbFetch('/search/person', {
      query: normalizedQuery,
      page: safePage,
      include_adult: false,
      language: 'en-US',
    });

    const seenIds = new Set();
    const parsedResults = [];

    for (const item of tmdbData.results || []) {
      if (!item.id || seenIds.has(item.id)) continue;
      seenIds.add(item.id);

      const knownForTitles = (item.known_for || [])
        .filter((k) => k.id && (k.title || k.name))
        .slice(0, 3)
        .map((k) => ({
          tmdbId: k.id,
          mediaType: k.media_type === 'tv' ? 'tv' : 'movie',
          title: k.title || k.name,
        }));

      parsedResults.push({
        id: item.id,
        tmdbId: item.id,
        name: item.name || 'Unknown',
        profilePath: item.profile_path || null,
        knownForDepartment: item.known_for_department || 'Acting',
        knownFor: knownForTitles.map((k) => k.title).join(', '),
        knownForTitles,
        popularity: item.popularity || 0,
      });
    }

    const resultPayload = {
      page: tmdbData.page || safePage,
      totalPages: Math.min(tmdbData.total_pages || 1, 500),
      totalResults: tmdbData.total_results || parsedResults.length,
      results: parsedResults,
    };

    await SearchCache.findOneAndUpdate(
      { cacheKey },
      {
        cacheKey,
        category: 'people',
        query: normalizedQuery,
        ...resultPayload,
        expiresAt: new Date(Date.now() + ttlSeconds * 1000),
        createdAt: new Date(),
      },
      { upsert: true, new: true }
    );

    ramCache.set(cacheKey, resultPayload, ttlSeconds);
    return { ...resultPayload, fromCache: 'tmdb' };
  });
}

// ── 5D. Get Full Person Details & Combined Filmography (2-Layer Cache) ─
export async function getPersonDetails(personId) {
  const numericId = Number(personId);
  if (!numericId || isNaN(numericId) || numericId <= 0) {
    const err = new Error('Valid numeric personId is required');
    err.status = 400;
    throw err;
  }

  const cacheKey = `person:${numericId}`;
  const ttlSeconds = 3600; // 1 hour RAM cache

  // 1. Check RAM cache
  const ramCached = ramCache.get(cacheKey);
  if (ramCached) {
    return { ...ramCached, fromCache: 'ram' };
  }

  // 2. Request deduplication + MongoDB 14-day cache + TMDB combined fetch
  return deduplicateRequest(cacheKey, async () => {
    const dbPerson = await Person.findOne({ tmdbId: numericId }).lean();
    if (dbPerson) {
      ramCache.set(cacheKey, dbPerson, ttlSeconds);
      return { ...dbPerson, fromCache: 'mongodb' };
    }

    // Single TMDB request with combined_credits & external_ids
    const data = await tmdbFetch(`/person/${numericId}`, {
      append_to_response: 'combined_credits,external_ids',
      language: 'en-US',
    });

    const rawCast = data.combined_credits?.cast || [];
    const rawCrew = data.combined_credits?.crew || [];

    // Deduplicate cast by (tmdbId, mediaType) merging characters if repeated
    const castMap = new Map();
    for (const c of rawCast) {
      if (!c.id || (c.media_type !== 'movie' && c.media_type !== 'tv')) continue;
      const key = `${c.media_type}:${c.id}`;
      const existing = castMap.get(key);
      const title = c.title || c.name || 'Untitled';
      const releaseDate = c.release_date || c.first_air_date || '';
      if (existing) {
        if (c.character && !existing.character.includes(c.character)) {
          existing.character = existing.character ? `${existing.character} / ${c.character}` : c.character;
        }
        if (c.episode_count) existing.episodeCount = Math.max(existing.episodeCount || 0, c.episode_count);
      } else {
        castMap.set(key, {
          tmdbId: c.id,
          mediaType: c.media_type,
          title,
          posterPath: c.poster_path || null,
          releaseDate,
          voteAverage: c.vote_average || 0,
          voteCount: c.vote_count || 0,
          popularity: c.popularity || 0,
          character: c.character || '',
          job: 'Actor',
          department: 'Acting',
          episodeCount: c.episode_count || 0,
        });
      }
    }

    // Deduplicate crew by (tmdbId, mediaType, department) merging multiple jobs in the same work
    const crewMap = new Map();
    for (const c of rawCrew) {
      if (!c.id || (c.media_type !== 'movie' && c.media_type !== 'tv')) continue;
      const dept = c.department || 'Crew';
      const key = `${c.media_type}:${c.id}:${dept}`;
      const existing = crewMap.get(key);
      const title = c.title || c.name || 'Untitled';
      const releaseDate = c.release_date || c.first_air_date || '';
      const job = c.job || dept;

      if (existing) {
        if (job && !existing.job.includes(job)) {
          existing.job = existing.job ? `${existing.job}, ${job}` : job;
        }
      } else {
        crewMap.set(key, {
          tmdbId: c.id,
          mediaType: c.media_type,
          title,
          posterPath: c.poster_path || null,
          releaseDate,
          voteAverage: c.vote_average || 0,
          voteCount: c.vote_count || 0,
          popularity: c.popularity || 0,
          character: '',
          job,
          department: dept,
          episodeCount: c.episode_count || 0,
        });
      }
    }

    const sortByDateDesc = (a, b) => {
      if (!a.releaseDate && !b.releaseDate) return (b.popularity || 0) - (a.popularity || 0);
      if (!a.releaseDate) return 1;
      if (!b.releaseDate) return -1;
      return b.releaseDate.localeCompare(a.releaseDate);
    };

    const castCredits = Array.from(castMap.values()).sort(sortByDateDesc);
    const crewCredits = Array.from(crewMap.values()).sort(sortByDateDesc);

    // Compute Known For highlights (top prominent distinct titles prioritizing person's knownForDepartment)
    const primaryPool =
      data.known_for_department && data.known_for_department !== 'Acting'
        ? [...crewCredits.filter((c) => c.department === data.known_for_department), ...crewCredits, ...castCredits]
        : [...castCredits, ...crewCredits];

    const knownForMap = new Map();
    for (const item of primaryPool) {
      const k = `${item.mediaType}:${item.tmdbId}`;
      if (!knownForMap.has(k)) {
        knownForMap.set(k, item);
      }
    }

    const knownFor = Array.from(knownForMap.values())
      .filter((item) => item.posterPath || item.voteCount > 0)
      .sort((a, b) => {
        const scoreA = (a.voteCount || 0) * 0.5 + (a.popularity || 0) * 15 + (a.posterPath ? 100 : 0);
        const scoreB = (b.voteCount || 0) * 0.5 + (b.popularity || 0) * 15 + (b.posterPath ? 100 : 0);
        return scoreB - scoreA;
      })
      .slice(0, 12);

    const extIds = data.external_ids || {};

    const personDoc = {
      tmdbId: data.id,
      name: data.name || 'Unknown',
      biography: (data.biography || '').trim(),
      birthday: data.birthday || null,
      deathday: data.deathday || null,
      placeOfBirth: data.place_of_birth || null,
      knownForDepartment: data.known_for_department || 'Acting',
      alsoKnownAs: Array.isArray(data.also_known_as) ? data.also_known_as.slice(0, 10) : [],
      gender: typeof data.gender === 'number' ? data.gender : 0,
      profilePath: data.profile_path || null,
      popularity: data.popularity || 0,
      homepage: data.homepage || null,
      imdbId: data.imdb_id || extIds.imdb_id || null,
      externalIds: {
        imdbId: extIds.imdb_id || data.imdb_id || null,
        instagramId: extIds.instagram_id || null,
        twitterId: extIds.twitter_id || null,
        facebookId: extIds.facebook_id || null,
        wikidataId: extIds.wikidata_id || null,
      },
      knownFor,
      credits: {
        cast: castCredits,
        crew: crewCredits,
      },
      cachedAt: new Date(),
    };

    const saved = await Person.findOneAndUpdate(
      { tmdbId: numericId },
      personDoc,
      { upsert: true, new: true }
    );

    const result = saved.toObject();
    ramCache.set(cacheKey, result, ttlSeconds);
    return { ...result, fromCache: 'tmdb' };
  });
}

// ── 6. Get Movie or TV Details with 2-Layer Cache ──────────────────────
export async function getMovieDetails(tmdbId, mediaType = 'movie') {
  const numericId = Number(tmdbId);
  if (!numericId || isNaN(numericId)) {
    throw new Error('Valid numeric tmdbId is required');
  }

  const requestedType = mediaType === 'tv' ? 'tv' : 'movie';
  const cacheKey = `details:${requestedType}:${numericId}`;

  // 1. Check RAM Cache
  const ramCached = ramCache.get(cacheKey);
  if (ramCached) {
    return { ...ramCached, fromCache: 'ram' };
  }

  // 2. Request deduplication for DB check + TMDB fetch
  return deduplicateRequest(cacheKey, async () => {
    // Check MongoDB Movie / TV (30-day TTL)
    const dbItem = await Movie.findOne({ tmdbId: numericId, mediaType: requestedType });
    if (dbItem) {
      // If it's a TV show but seasons are empty, or if watchProviders is missing, refresh from TMDB
      const needsRefresh =
        (requestedType === 'tv' && (!dbItem.seasons || dbItem.seasons.length === 0)) ||
        !dbItem.watchProviders ||
        dbItem.watchProviders.length === 0;

      if (!needsRefresh) {
        const itemObj = dbItem.toObject();
        ramCache.set(cacheKey, itemObj);
        return { ...itemObj, fromCache: 'mongodb' };
      }
    }

    // Attempt TMDB fetch with credits, videos & watch/providers for BOTH movies and TV shows
    let data;
    let resolvedType = requestedType;

    try {
      data = await tmdbFetch(`/${resolvedType}/${numericId}`, {
        append_to_response: resolvedType === 'movie'
          ? 'credits,videos,release_dates,keywords,watch/providers'
          : 'credits,videos,content_ratings,keywords,watch/providers',
        language: 'en-US',
      });
    } catch (err) {
      // If 404 and requested was movie, try tv (or vice-versa)
      if (err.status === 404) {
        const alternateType = resolvedType === 'movie' ? 'tv' : 'movie';
        try {
          data = await tmdbFetch(`/${alternateType}/${numericId}`, {
            append_to_response: alternateType === 'movie'
              ? 'credits,videos,release_dates,keywords,watch/providers'
              : 'credits,videos,content_ratings,keywords,watch/providers',
            language: 'en-US',
          });
          resolvedType = alternateType;
        } catch (altErr) {
          throw err; // throw original error if alternate also fails
        }
      } else {
        throw err;
      }
    }

    // Parse top 15 cast
    const cast = (data.credits?.cast || []).slice(0, 15).map((c) => ({
      id: c.id,
      name: c.name,
      character: c.character || '',
      profilePath: c.profile_path || null,
    }));

    // Parse Director & Crew with strict role prioritization
    const rawCrew = data.credits?.crew || [];
    const dirCrew = rawCrew.find((c) => c.job === 'Director') || (data.created_by && data.created_by[0] ? { id: data.created_by[0].id, name: data.created_by[0].name, profile_path: data.created_by[0].profile_path } : null);
    const director = {
      id: dirCrew?.id || null,
      name: dirCrew?.name || 'Various',
      profilePath: dirCrew?.profile_path || null,
    };

    const rolePriority = {
      'Director': 1,
      'Writer': 2,
      'Screenplay': 3,
      'Story': 3,
      'Producer': 4,
      'Executive Producer': 5,
      'Director of Photography': 6,
      'Cinematography': 6,
      'Original Music Composer': 7,
      'Composer': 7,
      'Music': 7,
      'Editor': 8,
    };

    const crewCandidates = [];
    const seenCrewIds = new Set();

    for (const c of rawCrew) {
      const priority = rolePriority[c.job];
      if (priority && !seenCrewIds.has(c.id || c.name)) {
        seenCrewIds.add(c.id || c.name);
        crewCandidates.push({
          id: c.id,
          name: c.name,
          job: c.job,
          profilePath: c.profile_path || null,
          priority,
        });
      }
    }

    // Sort crew by defined priority
    crewCandidates.sort((a, b) => a.priority - b.priority);
    const crew = crewCandidates.slice(0, 15).map(({ id, name, job, profilePath }) => ({
      id,
      name,
      job,
      profilePath,
    }));

    // Parse Country
    let country = 'USA';
    if (data.production_countries && data.production_countries.length > 0) {
      const cIso = data.production_countries[0].iso_3166_1;
      const cName = data.production_countries[0].name;
      country = cIso === 'US' ? 'USA' : (cIso === 'IN' ? 'India' : cName || cIso);
    } else if (data.origin_country && data.origin_country.length > 0) {
      country = data.origin_country[0] === 'US' ? 'USA' : (data.origin_country[0] === 'IN' ? 'India' : data.origin_country[0]);
    }

    // Parse Language
    const langObj = (data.spoken_languages || [])[0];
    const language = langObj?.english_name || langObj?.name || (data.original_language === 'en' ? 'English' : (data.original_language === 'hi' ? 'Hindi' : data.original_language?.toUpperCase() || 'English'));

    // Parse Age Rating
    let ageRating = '16+';
    if (resolvedType === 'movie' && data.release_dates?.results) {
      const inRel = data.release_dates.results.find((r) => r.iso_3166_1 === 'IN');
      const usRel = data.release_dates.results.find((r) => r.iso_3166_1 === 'US');
      const inCert = inRel?.release_dates?.find((x) => x.certification)?.certification;
      const usCert = usRel?.release_dates?.find((x) => x.certification)?.certification;
      ageRating = inCert || usCert || '16+';
    } else if (resolvedType === 'tv' && data.content_ratings?.results) {
      const inRate = data.content_ratings.results.find((r) => r.iso_3166_1 === 'IN');
      const usRate = data.content_ratings.results.find((r) => r.iso_3166_1 === 'US');
      ageRating = inRate?.rating || usRate?.rating || '16+';
    }

    // Parse Tags (Genres + Keywords)
    const genreTags = (data.genres || []).map((g) => g.name);
    const kwList = (data.keywords?.keywords || data.keywords?.results || [])
      .map((k) => k.name)
      .filter(Boolean)
      .map((k) => k.charAt(0).toUpperCase() + k.slice(1));
    const tags = Array.from(new Set([...genreTags, ...kwList])).slice(0, 10);

    // Production Companies with logo support
    const productionCompanies = (data.production_companies || []).map((p) => ({
      id: p.id,
      name: p.name,
      logoPath: p.logo_path || null,
    })).slice(0, 10);

    // Prefer Official YouTube Trailers
    const videos = data.videos?.results || [];
    const ytVideos = videos.filter((v) => v.site === 'YouTube');
    const officialTrailer = ytVideos.find((v) => v.type === 'Trailer' && v.official === true);
    const anyTrailer = ytVideos.find((v) => v.type === 'Trailer');
    const officialTeaser = ytVideos.find((v) => v.type === 'Teaser' && v.official === true);
    const anyTeaser = ytVideos.find((v) => v.type === 'Teaser');
    const selectedVideo = officialTrailer || anyTrailer || officialTeaser || anyTeaser || ytVideos[0];
    const trailerKey = selectedVideo ? selectedVideo.key : null;

    // Genres as string array
    const genres = (data.genres || []).map((g) => g.name);

    // Resolve title and date based on movie vs tv
    const title = data.title || data.name || '';
    const releaseDate = data.release_date || data.first_air_date || '';
    const runtime = data.runtime || (data.episode_run_time && data.episode_run_time[0]) || null;

    // Theatrical Status: Verified India Theatrical Window Check
    let inTheaters = false;
    let bookingProviders = [];

    if (resolvedType === 'movie') {
      const now = Date.now();
      let verifiedTheatricalDate = null;

      // 1. Check Indian release dates for Theatrical release (Type 2 = Limited, Type 3 = Theatrical)
      if (data.release_dates?.results) {
        const inRelease = data.release_dates.results.find((r) => r.iso_3166_1 === 'IN');
        if (inRelease?.release_dates) {
          const inTheatrical = inRelease.release_dates.find((d) => d.type === 3 || d.type === 2);
          if (inTheatrical?.release_date) {
            verifiedTheatricalDate = new Date(inTheatrical.release_date).getTime();
          }
        }

        // Fallback to primary release dates if India entry not explicit
        if (!verifiedTheatricalDate) {
          const usRelease = data.release_dates.results.find((r) => r.iso_3166_1 === 'US');
          const anyTheatrical = usRelease?.release_dates?.find((d) => d.type === 3 || d.type === 2);
          if (anyTheatrical?.release_date) {
            verifiedTheatricalDate = new Date(anyTheatrical.release_date).getTime();
          }
        }
      }

      if (!verifiedTheatricalDate && releaseDate) {
        verifiedTheatricalDate = new Date(releaseDate).getTime();
      }

      if (verifiedTheatricalDate) {
        const daysDiff = (now - verifiedTheatricalDate) / (1000 * 60 * 60 * 24);
        // Active in theaters if released within the last 45 days, or releasing in the next 14 days (advance booking)
        if (daysDiff >= -14 && daysDiff <= 45) {
          inTheaters = true;
          bookingProviders = [
            {
              name: 'BookMyShow',
              url: `https://in.bookmyshow.com/explore/movies?q=${encodeURIComponent(title)}`,
              logo: 'https://in.bmscdn.com/webin/common/favicon.ico',
            },
            {
              name: 'District',
              url: `https://www.district.in/movies?q=${encodeURIComponent(title)}`,
              logo: 'https://www.district.in/favicon.ico',
            },
          ];
        }
      }
    }

    const ticketUrl = inTheaters
      ? `https://in.bookmyshow.com/explore/movies?q=${encodeURIComponent(title)}`
      : null;

    // TV Specific parsing
    let seasons = [];
    let numberOfSeasons = 1;
    let createdBy = [];
    let networks = [];
    let watchProviders = [];

    if (resolvedType === 'tv') {
      seasons = (data.seasons || [])
        .filter((s) => s.season_number > 0)
        .map((s) => ({
          id: s.id,
          name: s.name || `Season ${s.season_number}`,
          seasonNumber: s.season_number,
          episodeCount: s.episode_count || 0,
          airDate: s.air_date || null,
          airYear: s.air_date ? parseInt(s.air_date.slice(0, 4), 10) : null,
          posterPath: s.poster_path || null,
          overview: s.overview || '',
          voteAverage: s.vote_average || 0,
        }));

      numberOfSeasons = data.number_of_seasons || (seasons.length > 0 ? seasons.length : 1);

      createdBy = (data.created_by || []).map((c) => ({
        id: c.id,
        name: c.name,
        profilePath: c.profile_path || null,
      }));

      // If director is Various or empty, set Showrunner/Creator
      if ((!director.name || director.name === 'Various') && createdBy.length > 0) {
        director.name = createdBy[0].name;
        director.profilePath = createdBy[0].profilePath;
      }

      networks = (data.networks || []).map((n) => ({
        id: n.id,
        name: n.name,
        logoPath: n.logo_path || null,
      }));
    }

    // Watch Providers (India-first with fallback to US, including flatrate, ads/free, buy, and rent for BOTH Movies & TV Shows)
    const rawProviders = data['watch/providers']?.results || {};
    const inProviders = rawProviders.IN || rawProviders.US || {};
    const seenProviders = new Set();
    const tmdbLink = inProviders.link || null;

    const appendProviderGroup = (arr, typeName) => {
      if (Array.isArray(arr)) {
        for (const p of arr) {
          if (!seenProviders.has(p.provider_id)) {
            seenProviders.add(p.provider_id);
            watchProviders.push({
              providerId: p.provider_id,
              providerName: p.provider_name,
              logoPath: p.logo_path ? `https://image.tmdb.org/t/p/w185${p.logo_path}` : null,
              type: typeName,
              url: tmdbLink,
            });
          }
        }
      }
    };

    appendProviderGroup(inProviders.flatrate, 'flatrate');
    appendProviderGroup(inProviders.ads, 'ads');
    appendProviderGroup(inProviders.free, 'free');
    appendProviderGroup(inProviders.buy, 'buy');
    appendProviderGroup(inProviders.rent, 'rent');

    const movieDocument = {
      tmdbId: data.id,
      mediaType: resolvedType,
      imdbId: data.imdb_id || (data.external_ids && data.external_ids.imdb_id) || null,
      title,
      overview: data.overview || '',
      posterPath: data.poster_path || null,
      backdropPath: data.backdrop_path || null,
      releaseDate,
      runtime,
      genres,
      director,
      crew,
      country,
      language,
      originalLanguage: data.original_language || '',
      status: data.status || '',
      ageRating,
      tags,
      productionCompanies,
      inTheaters,
      ticketUrl,
      bookingProviders,
      voteAverage: data.vote_average || 0,
      voteCount: data.vote_count || 0,
      cast,
      trailerKey,
      seasons,
      numberOfSeasons,
      createdBy,
      networks,
      watchProviders,
      cachedAt: new Date(),
    };

    // Upsert to MongoDB with 30-day TTL
    const saved = await Movie.findOneAndUpdate(
      { tmdbId: numericId, mediaType: resolvedType },
      movieDocument,
      { upsert: true, new: true }
    );

    const result = saved.toObject();
    ramCache.set(`details:${resolvedType}:${numericId}`, result);
    return { ...result, fromCache: 'tmdb' };
  });
}

// ── 7. OTT Weekly Rotation with Deduplication & Anti-Repeat History ──
const WEEKLY_RAM_TTL_SECONDS = 21600; // 6 hours (aligned with talkCache)

const OTT_PROVIDERS = [
  { id: 8, name: 'Netflix', sectionTitle: "Don't Miss These on Netflix", mediaType: 'movie' },
  { id: 2336, name: 'JioHotstar', sectionTitle: "Don't Miss These on JioHotstar", mediaType: 'movie' },
  { id: 119, name: 'Amazon Prime Video', sectionTitle: 'Worth Watching on Prime', mediaType: 'movie' },
  { id: 283, name: 'Crunchyroll', sectionTitle: 'Worth Watching on Crunchyroll', mediaType: 'tv' },
  { id: 237, name: 'Sony LIV', sectionTitle: "Don't Miss These on Sony LIV", mediaType: 'movie' },
];

export function invalidateWeeklySpotlightRamCache() {
  const weekKey = getISOWeekKey();
  ramCache.del(`ott:weekly:v2:${weekKey}`);
  ramCache.del(`editors_pick:${weekKey}`);
}

export async function preWarmWeeklySpotlights() {
  try {
    const weekKey = getISOWeekKey();
    const providerIds = OTT_PROVIDERS.map((p) => p.id);
    const docs = await OttWeeklySpotlight.find({
      weekKey,
      providerId: { $in: [0, ...providerIds] },
    }).lean();

    if (!docs || docs.length === 0) return;

    const editorsDoc = docs.find((d) => d.providerId === 0);
    if (editorsDoc && Array.isArray(editorsDoc.titles) && editorsDoc.titles.length > 0) {
      ramCache.set(`editors_pick:${weekKey}`, editorsDoc.titles, WEEKLY_RAM_TTL_SECONDS);
    }

    const ottDocs = docs.filter((d) => d.providerId !== 0);
    if (ottDocs.length === OTT_PROVIDERS.length) {
      const platforms = OTT_PROVIDERS.map((providerDef) => {
        const item = ottDocs.find((s) => s.providerId === providerDef.id);
        return {
          providerId: providerDef.id,
          providerName: providerDef.name,
          sectionTitle: providerDef.sectionTitle,
          titles: item?.titles || [],
        };
      });
      ramCache.set(`ott:weekly:v2:${weekKey}`, platforms, WEEKLY_RAM_TTL_SECONDS);
    }
    console.log(`[WEEKLY SPOTLIGHTS] Boot Pre-Warm: Loaded ${docs.length} spotlight docs into RAM (6h TTL).`);
  } catch (err) {
    console.warn('[WEEKLY SPOTLIGHTS] Boot pre-warm error:', err.message);
  }
}

export async function getOttWeeklySpotlights(forceRefresh = false) {
  const weekKey = getISOWeekKey();
  const ramKey = `ott:weekly:v2:${weekKey}`;

  if (forceRefresh) {
    ramCache.del(ramKey);
  }

  // 1. Check RAM Cache
  if (!forceRefresh) {
    const ramCached = ramCache.get(ramKey);
    if (ramCached) {
      return { weekKey, platforms: ramCached, fromCache: 'ram' };
    }
  }

  // 2. Request deduplication
  return deduplicateRequest(`ott:generate:v2:${weekKey}`, async () => {
    // Check MongoDB OttWeeklySpotlight (14-day TTL)
    if (!forceRefresh) {
      const providerIds = OTT_PROVIDERS.map((p) => p.id);
      const existingSpotlights = await OttWeeklySpotlight.find({
        weekKey,
        providerId: { $in: providerIds },
      });
      if (existingSpotlights && existingSpotlights.length === OTT_PROVIDERS.length) {
        const platforms = OTT_PROVIDERS.map((providerDef) => {
          const item = existingSpotlights.find((s) => s.providerId === providerDef.id);
          return {
            providerId: providerDef.id,
            providerName: providerDef.name,
            sectionTitle: providerDef.sectionTitle,
            titles: item?.titles || [],
          };
        });
        ramCache.set(ramKey, platforms, WEEKLY_RAM_TTL_SECONDS);
        return { weekKey, platforms, fromCache: 'mongodb' };
      }
    }

    // Generate new weekly picks concurrently across all 5 platforms
    const providerSettled = await Promise.allSettled(
      OTT_PROVIDERS.map(async (provider) => {
        const mType = provider.mediaType || 'movie';
        const endpoint = mType === 'tv' ? '/discover/tv' : '/discover/movie';

        // Load previously featured IDs strictly scoped to this provider
        const historyDocs = await OttFeaturedHistory.find({ providerId: provider.id })
          .select('tmdbId')
          .lean();
        let historySet = new Set(historyDocs.map((doc) => doc.tmdbId));

        const candidates = [];
        const seenCandidateIds = new Set();
        const maxPagesToScan = 8;

        const scanRegion = async (region, respectHistory = true) => {
          let localPage = 1;
          while (candidates.length < 12 && localPage <= maxPagesToScan) {
            const params = {
              with_watch_providers: provider.id,
              watch_region: region,
              sort_by: 'popularity.desc',
              'vote_count.gte': provider.id === 283 ? 25 : 40,
              page: localPage,
            };
            if (provider.id === 283) {
              params.with_genres = '16';
            }

            const discoverData = await tmdbFetch(endpoint, params);
            const items = discoverData.results || [];
            if (items.length === 0) break;

            for (const item of items) {
              if (candidates.length >= 12) break;
              const tmdbId = item.id;
              const seenBefore = respectHistory && historySet.has(tmdbId);
              if (!seenBefore && !seenCandidateIds.has(tmdbId)) {
                seenCandidateIds.add(tmdbId);
                candidates.push({
                  tmdbId,
                  title: item.title || item.name || 'Untitled',
                  overview: item.overview || '',
                  posterPath: item.poster_path || null,
                  backdropPath: item.backdrop_path || null,
                  releaseDate: item.release_date || item.first_air_date || '',
                  voteAverage: item.vote_average || 0,
                  mediaType: mType,
                  originalLanguage: item.original_language || 'en',
                });
              }
            }
            localPage++;
          }
        };

        await scanRegion('IN', true);

        // Crunchyroll (or niche catalogs) fallback to US region if IN has < 4 candidates
        if (candidates.length < 4 && provider.id === 283) {
          await scanRegion('US', true);
        }

        // If an OTT ran out of unseen titles (< 4 collected), reset history and start fresh
        if (candidates.length < 4) {
          console.log(`[OTT ROTATION] Provider ${provider.name} ran out of unseen titles. Resetting history log.`);
          await OttFeaturedHistory.deleteMany({ providerId: provider.id });
          historySet = new Set();

          await scanRegion('IN', false);
          if (candidates.length < 4 && provider.id === 283) {
            await scanRegion('US', false);
          }
        }

        return { provider, mType, candidates };
      })
    );

    // Deduplicate final 4 picks per provider across the week and persist
    const currentWeekSelectedIds = new Set();
    const generatedPlatforms = [];
    const dbWrites = [];

    for (let idx = 0; idx < OTT_PROVIDERS.length; idx++) {
      const providerDef = OTT_PROVIDERS[idx];
      const settled = providerSettled[idx];
      const candidates = settled.status === 'fulfilled' ? settled.value.candidates : [];
      const mType = providerDef.mediaType || 'movie';

      const picks = [];
      for (const item of candidates) {
        if (picks.length >= 4) break;
        const globalKey = `${mType}:${item.tmdbId}`;
        if (!currentWeekSelectedIds.has(globalKey)) {
          currentWeekSelectedIds.add(globalKey);
          picks.push(item);
        }
      }

      dbWrites.push(
        OttWeeklySpotlight.findOneAndUpdate(
          { weekKey, providerId: providerDef.id },
          {
            weekKey,
            providerId: providerDef.id,
            providerName: providerDef.name,
            titles: picks,
            createdAt: new Date(),
          },
          { upsert: true, new: true }
        )
      );

      for (const pick of picks) {
        dbWrites.push(
          OttFeaturedHistory.updateOne(
            { providerId: providerDef.id, tmdbId: pick.tmdbId },
            { providerId: providerDef.id, tmdbId: pick.tmdbId, mediaType: mType, featuredAt: new Date() },
            { upsert: true }
          )
        );
      }

      generatedPlatforms.push({
        providerId: providerDef.id,
        providerName: providerDef.name,
        sectionTitle: providerDef.sectionTitle,
        titles: picks,
      });
    }

    await Promise.allSettled(dbWrites);

    ramCache.set(ramKey, generatedPlatforms, WEEKLY_RAM_TTL_SECONDS);
    return { weekKey, platforms: generatedPlatforms, fromCache: 'tmdb_generated' };
  });
}

// ── 8. Editor's Pick Of The Week (Live Curated Weekly Rotation) ───────
const EDITORS_PICK_PROVIDER_ID = 0;

export async function getEditorsPickOfTheWeek(forceRefresh = false) {
  const weekKey = getISOWeekKey();
  const ramKey = `editors_pick:${weekKey}`;

  if (forceRefresh) {
    ramCache.del(ramKey);
  }

  if (!forceRefresh) {
    const cached = ramCache.get(ramKey);
    if (cached) return { weekKey, titles: cached, fromCache: 'ram' };
  }

  return deduplicateRequest(`editors_pick:gen:${weekKey}`, async () => {
    if (!forceRefresh) {
      const existing = await OttWeeklySpotlight.findOne({
        weekKey,
        providerId: EDITORS_PICK_PROVIDER_ID,
      });
      if (existing && Array.isArray(existing.titles) && existing.titles.length >= 4) {
        ramCache.set(ramKey, existing.titles, WEEKLY_RAM_TTL_SECONDS);
        return { weekKey, titles: existing.titles, fromCache: 'mongodb' };
      }
    }

    const historyDocs = await OttFeaturedHistory.find({
      providerId: EDITORS_PICK_PROVIDER_ID,
    }).select('tmdbId');
    let historySet = new Set(historyDocs.map((d) => d.tmdbId));

    const recentDateMin = new Date(Date.now() - 1000 * 60 * 60 * 24 * 365 * 4)
      .toISOString()
      .split('T')[0];

    const [movieRes, tvRes] = await Promise.allSettled([
      tmdbFetch('/discover/movie', {
        sort_by: 'popularity.desc',
        'vote_average.gte': 7.4,
        'vote_count.gte': 350,
        'primary_release_date.gte': recentDateMin,
        include_adult: false,
        page: 1,
      }),
      tmdbFetch('/discover/tv', {
        sort_by: 'popularity.desc',
        'vote_average.gte': 7.7,
        'vote_count.gte': 200,
        'first_air_date.gte': recentDateMin,
        include_adult: false,
        page: 1,
      }),
    ]);

    const rawMovies = movieRes.status === 'fulfilled' ? movieRes.value.results || [] : [];
    const rawShows = tvRes.status === 'fulfilled' ? tvRes.value.results || [] : [];

    const mapPick = (it, mediaType) => ({
      tmdbId: it.id,
      title: it.title || it.name || 'Untitled',
      overview: it.overview || '',
      posterPath: it.poster_path || null,
      backdropPath: it.backdrop_path || null,
      releaseDate: it.release_date || it.first_air_date || '',
      voteAverage: it.vote_average || 0,
      mediaType,
      originalLanguage: it.original_language || 'en',
    });

    const selected = [];
    const seenIds = new Set();

    const tryTake = (list, mediaType, maxToTake, respectHistory) => {
      let count = 0;
      for (const item of list) {
        if (count >= maxToTake || selected.length >= 4) break;
        if (seenIds.has(`${mediaType}:${item.id}`)) continue;
        if (respectHistory && historySet.has(item.id)) continue;
        selected.push(mapPick(item, mediaType));
        seenIds.add(`${mediaType}:${item.id}`);
        count++;
      }
    };

    // Aim for 3 acclaimed movies + 1 acclaimed series
    tryTake(rawMovies, 'movie', 3, true);
    tryTake(rawShows, 'tv', 1, true);
    tryTake(rawMovies, 'movie', 4 - selected.length, true);
    tryTake(rawShows, 'tv', 4 - selected.length, true);

    if (selected.length < 4) {
      await OttFeaturedHistory.deleteMany({ providerId: EDITORS_PICK_PROVIDER_ID });
      historySet = new Set();
      tryTake(rawMovies, 'movie', 4 - selected.length, false);
      tryTake(rawShows, 'tv', 4 - selected.length, false);
    }

    await OttWeeklySpotlight.findOneAndUpdate(
      { weekKey, providerId: EDITORS_PICK_PROVIDER_ID },
      {
        weekKey,
        providerId: EDITORS_PICK_PROVIDER_ID,
        providerName: "Editor's Pick",
        titles: selected,
        createdAt: new Date(),
      },
      { upsert: true, new: true }
    );

    for (const pick of selected) {
      await OttFeaturedHistory.updateOne(
        { providerId: EDITORS_PICK_PROVIDER_ID, tmdbId: pick.tmdbId },
        {
          providerId: EDITORS_PICK_PROVIDER_ID,
          tmdbId: pick.tmdbId,
          mediaType: pick.mediaType,
          featuredAt: new Date(),
        },
        { upsert: true }
      );
    }

    ramCache.set(ramKey, selected, WEEKLY_RAM_TTL_SECONDS);
    return { weekKey, titles: selected, fromCache: 'tmdb_generated' };
  });
}

/**
 * Fetches season-specific credits (cast and crew) for a TV show from TMDB
 * GET /tv/{series_id}/season/{season_number}/credits
 */
export async function getSeasonCredits(tmdbId, seasonNumber) {
  const numericId = Number(tmdbId);
  const sNum = Number(seasonNumber) || 1;
  const cacheKey = `season_credits:${numericId}:${sNum}`;

  const cached = ramCache.get(cacheKey);
  if (cached) return cached;

  try {
    const data = await tmdbFetch(`/tv/${numericId}/season/${sNum}/credits`);
    const cast = (data.cast || []).slice(0, 15).map((c) => ({
      id: c.id,
      name: c.name,
      character: c.character || '',
      profilePath: c.profile_path || null,
    }));

    const rawCrew = data.crew || [];
    const crew = rawCrew.slice(0, 15).map((c) => ({
      id: c.id,
      name: c.name,
      job: c.job || 'Crew',
      profilePath: c.profile_path || null,
    }));

    const result = { cast, crew };
    ramCache.set(cacheKey, result);
    return result;
  } catch (err) {
    console.warn(`[TMDB SERVICE] Failed to fetch season credits for TV ${numericId} Season ${sNum}:`, err.message);
    return { cast: [], crew: [] };
  }
}
