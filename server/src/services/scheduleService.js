import NodeCache from 'node-cache';
import { tmdbFetch } from './tmdbService.js';
import { Interest } from '../models/Interest.js';
import { isDailyTvSerial } from './talkOfTheTownService.js';

// RAM cache with 15-minute TTL per date & filter combination
const scheduleCache = new NodeCache({ stdTTL: 900, checkperiod: 180, useClones: false });

/**
 * Normalizes date to YYYY-MM-DD
 */
export function formatDateYMD(d) {
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Fetch schedule items for a single date
 * @param {string} dateStr 'YYYY-MM-DD'
 * @param {string} contentType 'all' | 'movies' | 'shows'
 * @param {string} subFilter 'all' | 'in_theatres' | 'on_ott'
 */
export async function getScheduleForDate(dateStr, contentType = 'all', subFilter = 'all') {
  const cacheKey = `schedule:${dateStr}:${contentType}:${subFilter}`;
  const cached = scheduleCache.get(cacheKey);
  if (cached) {
    return cached;
  }

  const items = [];

  // 1 & 2. Fetch Movies and TV Shows concurrently where possible
  if (subFilter === 'all') {
    const fetchMovies = contentType === 'all' || contentType === 'movies';
    const fetchTv = contentType === 'all' || contentType === 'shows';

    const [inSettled, globalSettled, tvSettled] = await Promise.allSettled([
      fetchMovies
        ? tmdbFetch('/discover/movie', {
            'primary_release_date.gte': dateStr,
            'primary_release_date.lte': dateStr,
            region: 'IN',
            sort_by: 'popularity.desc',
            include_adult: false,
          })
        : Promise.resolve(null),
      fetchMovies
        ? tmdbFetch('/discover/movie', {
            'primary_release_date.gte': dateStr,
            'primary_release_date.lte': dateStr,
            sort_by: 'popularity.desc',
            include_adult: false,
          })
        : Promise.resolve(null),
      fetchTv
        ? tmdbFetch('/discover/tv', {
            'first_air_date.gte': dateStr,
            'first_air_date.lte': dateStr,
            sort_by: 'popularity.desc',
            include_adult: false,
          })
        : Promise.resolve(null),
    ]);

    if (fetchMovies) {
      const inRes = inSettled.status === 'fulfilled' && inSettled.value ? inSettled.value : { results: [] };
      const globalRes = globalSettled.status === 'fulfilled' && globalSettled.value ? globalSettled.value : { results: [] };

      const movieMap = new Map();
      // Add IN releases first so they get priority
      (inRes.results || []).forEach((m) => movieMap.set(m.id, { ...m, isIndian: true }));
      (globalRes.results || []).forEach((m) => {
        if (!movieMap.has(m.id)) {
          movieMap.set(m.id, m);
        }
      });

      movieMap.forEach((m) => {
        const year = m.release_date ? m.release_date.substring(0, 4) : '';
        items.push({
          id: m.id,
          tmdbId: m.id,
          title: m.title || m.original_title,
          mediaType: 'movie',
          posterPath: m.poster_path,
          backdropPath: m.backdrop_path,
          releaseDate: m.release_date || dateStr,
          year,
          availabilityLabel: year ? `In Theatre • ${year}` : 'In Theatre',
          availabilityType: 'theatre',
          popularity: m.popularity || 0,
          voteAverage: m.vote_average || 0,
          voteCount: m.vote_count || 0,
        });
      });
    }

    if (fetchTv && tvSettled.status === 'fulfilled' && tvSettled.value) {
      (tvSettled.value.results || []).forEach((t) => {
        // Filter out daily soap operas, reality TV, and talk shows
        if (isDailyTvSerial(t)) {
          return;
        }

        const year = t.first_air_date ? t.first_air_date.substring(0, 4) : '';
        items.push({
          id: t.id,
          tmdbId: t.id,
          title: t.name || t.original_name,
          mediaType: 'tv',
          posterPath: t.poster_path,
          backdropPath: t.backdrop_path,
          releaseDate: t.first_air_date || dateStr,
          year,
          availabilityLabel: year ? `New Show • ${year}` : 'New Show',
          availabilityType: 'show',
          popularity: t.popularity || 0,
          voteAverage: t.vote_average || 0,
          voteCount: t.vote_count || 0,
        });
      });
    }
  } else {
    // 1. Fetch Movies if contentType is 'all' or 'movies'
    if (contentType === 'all' || contentType === 'movies') {
      try {
        if (subFilter === 'on_ott') {
          const [digitalSettled, ottSettled] = await Promise.allSettled([
            tmdbFetch('/discover/movie', {
              'release_date.gte': dateStr,
              'release_date.lte': dateStr,
              with_release_type: '4|5', // 4=Digital, 5=Physical
              sort_by: 'popularity.desc',
              include_adult: false,
            }),
            tmdbFetch('/discover/movie', {
              'release_date.gte': dateStr,
              'release_date.lte': dateStr,
              with_watch_monetization_types: 'flatrate',
              watch_region: 'IN',
              sort_by: 'popularity.desc',
              include_adult: false,
            }),
          ]);

          const digitalRes = digitalSettled.status === 'fulfilled' && digitalSettled.value ? digitalSettled.value : { results: [] };
          const ottRes = ottSettled.status === 'fulfilled' && ottSettled.value ? ottSettled.value : { results: [] };

          const movieMap = new Map();
          [...(digitalRes.results || []), ...(ottRes.results || [])].forEach((m) => {
            if (!movieMap.has(m.id)) {
              movieMap.set(m.id, m);
            }
          });

          movieMap.forEach((m) => {
            const year = m.release_date ? m.release_date.substring(0, 4) : '';
            items.push({
              id: m.id,
              tmdbId: m.id,
              title: m.title || m.original_title,
              mediaType: 'movie',
              posterPath: m.poster_path,
              backdropPath: m.backdrop_path,
              releaseDate: m.release_date || dateStr,
              year,
              availabilityLabel: year ? `On OTT • ${year}` : 'On OTT',
              availabilityType: 'ott',
              popularity: m.popularity || 0,
              voteAverage: m.vote_average || 0,
              voteCount: m.vote_count || 0,
            });
          });
        } else if (subFilter === 'in_theatres') {
          // Theatrical releases: release_type=3 (Theatrical) or 2 (Limited)
          const theatreRes = await tmdbFetch('/discover/movie', {
            'primary_release_date.gte': dateStr,
            'primary_release_date.lte': dateStr,
            with_release_type: '2|3',
            sort_by: 'popularity.desc',
            include_adult: false,
          }).catch(() => ({ results: [] }));

          (theatreRes.results || []).forEach((m) => {
            const year = m.release_date ? m.release_date.substring(0, 4) : '';
            items.push({
              id: m.id,
              tmdbId: m.id,
              title: m.title || m.original_title,
              mediaType: 'movie',
              posterPath: m.poster_path,
              backdropPath: m.backdrop_path,
              releaseDate: m.release_date || dateStr,
              year,
              availabilityLabel: year ? `In Theatre • ${year}` : 'In Theatre',
              availabilityType: 'theatre',
              popularity: m.popularity || 0,
              voteAverage: m.vote_average || 0,
              voteCount: m.vote_count || 0,
            });
          });
        }
      } catch (err) {
        console.error(`[SCHEDULE SERVICE] Error fetching movies for ${dateStr}:`, err.message);
      }
    }

    // 2. Fetch TV Shows if contentType is 'all' or 'shows' (and subFilter is not theatre specific)
    if ((contentType === 'all' || contentType === 'shows') && subFilter !== 'in_theatres') {
      try {
        const tvRes = await tmdbFetch('/discover/tv', {
          'first_air_date.gte': dateStr,
          'first_air_date.lte': dateStr,
          sort_by: 'popularity.desc',
          include_adult: false,
        }).catch(() => ({ results: [] }));

        (tvRes.results || []).forEach((t) => {
          // Filter out daily soap operas, reality TV, and talk shows
          if (isDailyTvSerial(t)) {
            return;
          }

          const year = t.first_air_date ? t.first_air_date.substring(0, 4) : '';
          items.push({
            id: t.id,
            tmdbId: t.id,
            title: t.name || t.original_name,
            mediaType: 'tv',
            posterPath: t.poster_path,
            backdropPath: t.backdrop_path,
            releaseDate: t.first_air_date || dateStr,
            year,
            availabilityLabel: year ? `New Show • ${year}` : 'New Show',
            availabilityType: 'show',
            popularity: t.popularity || 0,
            voteAverage: t.vote_average || 0,
            voteCount: t.vote_count || 0,
          });
        });
      } catch (err) {
        console.error(`[SCHEDULE SERVICE] Error fetching TV for ${dateStr}:`, err.message);
      }
    }
  }

  // Sort items by popularity descending
  items.sort((a, b) => (b.popularity || 0) - (a.popularity || 0));

  // Query genuine Interest counts from Cineverse database (only if connected)
  if (items.length > 0 && Interest?.db?.readyState === 1) {
    try {
      const tmdbIds = items.map((x) => x.tmdbId);
      const interestCounts = await Interest.aggregate([
        { $match: { tmdbId: { $in: tmdbIds } } },
        { $group: { _id: '$tmdbId', count: { $sum: 1 } } },
      ]);

      const countMap = new Map();
      interestCounts.forEach((c) => countMap.set(c._id, c.count));

      items.forEach((item) => {
        const count = countMap.get(item.tmdbId);
        if (count && count > 0) {
          item.interestedCount = count;
        }
      });
    } catch (err) {
      console.warn('[SCHEDULE SERVICE] Could not aggregate interest counts:', err.message);
    }
  }

  const result = {
    date: dateStr,
    items,
  };

  scheduleCache.set(cacheKey, result);
  return result;
}

/**
 * Fetches schedule for a range of dates [startStr, endStr]
 * @param {string[]} dateList Array of 'YYYY-MM-DD'
 * @param {string} contentType
 * @param {string} subFilter
 */
export async function getScheduleForDates(dateList, contentType = 'all', subFilter = 'all') {
  const promises = dateList.map((d) => getScheduleForDate(d, contentType, subFilter));
  return Promise.all(promises);
}
