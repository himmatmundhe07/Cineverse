import dns from 'dns';
import NodeCache from 'node-cache';
import { Movie } from '../models/Movie.js';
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

// ── 1. Layer-1 In-Memory RAM Cache (10-minute TTL) ────────────────────
const ramCache = new NodeCache({
  stdTTL: 600, // 10 minutes in seconds
  checkperiod: 120, // purge expired keys every 2 minutes
  useClones: false,
});

// ── 2. In-flight Request Deduplication Map ─────────────────────────────
const inFlightRequests = new Map();

/**
 * Deduplicates concurrent identical requests
 */
async function deduplicateRequest(key, fetchFn) {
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

// ── 5. Search Movies with 2-Layer Cache ────────────────────────────────
export async function searchMovies(rawQuery, page = 1) {
  const normalizedQuery = (rawQuery || '').trim().toLowerCase();
  if (!normalizedQuery) {
    return { page: 1, totalPages: 0, totalResults: 0, results: [] };
  }

  const cacheKey = `search:${normalizedQuery}:p${page}`;

  // 1. Check RAM Cache
  const ramCached = ramCache.get(cacheKey);
  if (ramCached) {
    return { ...ramCached, fromCache: 'ram' };
  }

  // 2. Request deduplication for MongoDB check + TMDB fetch
  return deduplicateRequest(cacheKey, async () => {
    // Check MongoDB SearchCache (12-hour TTL)
    const dbCached = await SearchCache.findOne({ cacheKey });
    if (dbCached) {
      const data = {
        page: dbCached.page,
        totalPages: dbCached.totalPages,
        totalResults: dbCached.totalResults,
        results: dbCached.results,
      };
      ramCache.set(cacheKey, data);
      return { ...data, fromCache: 'mongodb' };
    }

    // Fetch from TMDB
    const tmdbData = await tmdbFetch('/search/movie', {
      query: normalizedQuery,
      page,
      include_adult: false,
      language: 'en-US',
    });

    const parsedResults = (tmdbData.results || []).map((item) => ({
      tmdbId: item.id,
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
      page: tmdbData.page || 1,
      totalPages: tmdbData.total_pages || 1,
      totalResults: tmdbData.total_results || 0,
      results: parsedResults,
    };

    // Upsert to MongoDB with 12h TTL
    await SearchCache.findOneAndUpdate(
      { cacheKey },
      {
        cacheKey,
        query: normalizedQuery,
        ...resultPayload,
        createdAt: new Date(),
      },
      { upsert: true, new: true }
    );

    // Save to RAM cache
    ramCache.set(cacheKey, resultPayload);
    return { ...resultPayload, fromCache: 'tmdb' };
  });
}

// ── 5B. Search Content (Movies, Shows, Anime via Multi Search) ────────
export async function searchMulti(rawQuery, page = 1) {
  const normalizedQuery = (rawQuery || '').trim().toLowerCase();
  if (!normalizedQuery) {
    return { page: 1, totalPages: 0, totalResults: 0, results: [] };
  }

  const cacheKey = `search_multi:${normalizedQuery}:p${page}`;
  const ramCached = ramCache.get(cacheKey);
  if (ramCached) return { ...ramCached, fromCache: 'ram' };

  return deduplicateRequest(cacheKey, async () => {
    const tmdbData = await tmdbFetch('/search/multi', {
      query: normalizedQuery,
      page,
      include_adult: false,
      language: 'en-US',
    });

    const parsedResults = (tmdbData.results || [])
      .filter((item) => item.media_type === 'movie' || item.media_type === 'tv')
      .map((item) => ({
        tmdbId: item.id,
        mediaType: item.media_type,
        title: item.title || item.name,
        overview: item.overview || '',
        posterPath: item.poster_path || null,
        backdropPath: item.backdrop_path || null,
        releaseDate: item.release_date || item.first_air_date || '',
        voteAverage: item.vote_average || 0,
        voteCount: item.vote_count || 0,
        genreIds: item.genre_ids || [],
      }));

    const resultPayload = {
      page: tmdbData.page || 1,
      totalPages: tmdbData.total_pages || 1,
      totalResults: parsedResults.length,
      results: parsedResults,
    };

    ramCache.set(cacheKey, resultPayload);
    return { ...resultPayload, fromCache: 'tmdb' };
  });
}

// ── 5C. Search People (Cast & Crew via TMDB) ──────────────────────────
export async function searchPeople(rawQuery, page = 1) {
  const normalizedQuery = (rawQuery || '').trim().toLowerCase();
  if (!normalizedQuery) {
    return { page: 1, totalPages: 0, totalResults: 0, results: [] };
  }

  const cacheKey = `search_people:${normalizedQuery}:p${page}`;
  const ramCached = ramCache.get(cacheKey);
  if (ramCached) return { ...ramCached, fromCache: 'ram' };

  return deduplicateRequest(cacheKey, async () => {
    const tmdbData = await tmdbFetch('/search/person', {
      query: normalizedQuery,
      page,
      include_adult: false,
      language: 'en-US',
    });

    const parsedResults = (tmdbData.results || []).map((item) => ({
      id: item.id,
      name: item.name,
      profilePath: item.profile_path || null,
      knownForDepartment: item.known_for_department || 'Acting',
      knownFor: (item.known_for || [])
        .map((k) => k.title || k.name)
        .filter(Boolean)
        .join(', '),
    }));

    const resultPayload = {
      page: tmdbData.page || 1,
      totalPages: tmdbData.total_pages || 1,
      totalResults: tmdbData.total_results || 0,
      results: parsedResults,
    };

    ramCache.set(cacheKey, resultPayload);
    return { ...resultPayload, fromCache: 'tmdb' };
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
    const dirCrew = rawCrew.find((c) => c.job === 'Director') || (data.created_by && data.created_by[0] ? { name: data.created_by[0].name, profile_path: data.created_by[0].profile_path } : null);
    const director = {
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
const OTT_PROVIDERS = [
  { id: 8, name: 'Netflix', sectionTitle: "Don't Miss These on Netflix" },
  { id: 119, name: 'Amazon Prime Video', sectionTitle: 'Worth Watching on Prime' },
  { id: 122, name: 'JioHotstar', sectionTitle: "Don't Miss These on JioHotstar" },
  { id: 237, name: 'Sony LIV', sectionTitle: "Don't Miss These on Sony LIV" },
];

export async function getOttWeeklySpotlights(forceRefresh = false) {
  const weekKey = getISOWeekKey();
  const ramKey = `ott:weekly:${weekKey}`;

  // 1. Check RAM Cache
  if (!forceRefresh) {
    const ramCached = ramCache.get(ramKey);
    if (ramCached) {
      return { weekKey, platforms: ramCached, fromCache: 'ram' };
    }
  }

  // 2. Request deduplication
  return deduplicateRequest(`ott:generate:${weekKey}`, async () => {
    // Check MongoDB OttWeeklySpotlight (14-day TTL)
    if (!forceRefresh) {
      const existingSpotlights = await OttWeeklySpotlight.find({ weekKey });
      if (existingSpotlights && existingSpotlights.length === OTT_PROVIDERS.length) {
        const platforms = existingSpotlights.map((item) => {
          const providerDef = OTT_PROVIDERS.find((p) => p.id === item.providerId);
          return {
            providerId: item.providerId,
            providerName: item.providerName,
            sectionTitle: providerDef ? providerDef.sectionTitle : item.providerName,
            titles: item.titles,
          };
        });
        ramCache.set(ramKey, platforms);
        return { weekKey, platforms, fromCache: 'mongodb' };
      }
    }

    // Generate new weekly picks across all 4 platforms
    const currentWeekSelectedIds = new Set();
    const generatedPlatforms = [];

    for (const provider of OTT_PROVIDERS) {
      // Load all previously featured IDs for this provider into a Set
      const historyDocs = await OttFeaturedHistory.find({ providerId: provider.id }).select('tmdbId');
      let historySet = new Set(historyDocs.map((doc) => doc.tmdbId));

      let picks = [];
      let page = 1;
      let maxPagesToScan = 8;

      while (picks.length < 4 && page <= maxPagesToScan) {
        const discoverData = await tmdbFetch('/discover/movie', {
          with_watch_providers: provider.id,
          watch_region: 'IN',
          sort_by: 'popularity.desc',
          'vote_count.gte': 50,
          page,
        });

        const items = discoverData.results || [];
        if (items.length === 0) break;

        for (const item of items) {
          if (picks.length >= 4) break;

          const tmdbId = item.id;
          // Must not be in historical picks for this provider AND not picked in another OTT this week
          if (!historySet.has(tmdbId) && !currentWeekSelectedIds.has(tmdbId)) {
            picks.push({
              tmdbId,
              title: item.title,
              overview: item.overview || '',
              posterPath: item.poster_path || null,
              backdropPath: item.backdrop_path || null,
              releaseDate: item.release_date || '',
              voteAverage: item.vote_average || 0,
              mediaType: 'movie',
            });
            currentWeekSelectedIds.add(tmdbId);
          }
        }

        page++;
      }

      // If an OTT ran out of unseen titles (< 4 collected), reset history and start fresh
      if (picks.length < 4) {
        console.log(`[OTT ROTATION] Provider ${provider.name} ran out of unseen titles. Resetting history log.`);
        await OttFeaturedHistory.deleteMany({ providerId: provider.id });
        historySet = new Set(); // Cleared

        page = 1;
        while (picks.length < 4 && page <= 5) {
          const freshData = await tmdbFetch('/discover/movie', {
            with_watch_providers: provider.id,
            watch_region: 'IN',
            sort_by: 'popularity.desc',
            page,
          });

          const items = freshData.results || [];
          if (items.length === 0) break;

          for (const item of items) {
            if (picks.length >= 4) break;
            const tmdbId = item.id;
            if (!currentWeekSelectedIds.has(tmdbId)) {
              picks.push({
                tmdbId,
                title: item.title,
                overview: item.overview || '',
                posterPath: item.poster_path || null,
                backdropPath: item.backdrop_path || null,
                releaseDate: item.release_date || '',
                voteAverage: item.vote_average || 0,
                mediaType: 'movie',
              });
              currentWeekSelectedIds.add(tmdbId);
            }
          }
          page++;
        }
      }

      // Save weekly spotlight into MongoDB
      await OttWeeklySpotlight.findOneAndUpdate(
        { weekKey, providerId: provider.id },
        {
          weekKey,
          providerId: provider.id,
          providerName: provider.name,
          titles: picks,
          createdAt: new Date(),
        },
        { upsert: true, new: true }
      );

      // Record picks in permanent OttFeaturedHistory
      for (const pick of picks) {
        await OttFeaturedHistory.updateOne(
          { providerId: provider.id, tmdbId: pick.tmdbId },
          { providerId: provider.id, tmdbId: pick.tmdbId, mediaType: 'movie', featuredAt: new Date() },
          { upsert: true }
        );
      }

      generatedPlatforms.push({
        providerId: provider.id,
        providerName: provider.name,
        sectionTitle: provider.sectionTitle,
        titles: picks,
      });
    }

    ramCache.set(ramKey, generatedPlatforms);
    return { weekKey, platforms: generatedPlatforms, fromCache: 'tmdb_generated' };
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
