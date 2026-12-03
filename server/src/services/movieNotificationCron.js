import cron from 'node-cron';
import { Watchlist } from '../models/Watchlist.js';
import { createNotification } from './notificationService.js';

const TMDB_BASE_URL = 'https://api.themoviedb.org/3';

function getTmdbHeaders() {
  const token = process.env.TMDB_READ_ACCESS_TOKEN || process.env.TMDB_API_KEY;
  if (!token) return {};

  if (token.startsWith('eyJ') || token.length > 50) {
    return {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      Accept: 'application/json',
    };
  }

  return {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
}

async function tmdbFetch(endpoint, params = {}) {
  const url = new URL(`${TMDB_BASE_URL}${endpoint}`);
  const token = process.env.TMDB_READ_ACCESS_TOKEN || process.env.TMDB_API_KEY;

  if (token && !token.startsWith('eyJ') && token.length <= 50) {
    url.searchParams.set('api_key', token);
  }

  Object.entries(params).forEach(([key, val]) => {
    if (val !== undefined && val !== null) {
      url.searchParams.set(key, String(val));
    }
  });

  const response = await fetch(url.toString(), {
    headers: getTmdbHeaders(),
  });

  if (!response.ok) {
    throw new Error(`TMDB error ${response.status}`);
  }

  return response.json();
}

/**
 * Checks TMDB for watchlist updates:
 * 1. Theatrical releases
 * 2. OTT stream availability
 * 3. New trailers
 */
export async function checkWatchlistMovieUpdates() {
  console.log('[CRON] Starting Watchlist movie notification scan...');

  try {
    const allWatchlistItems = await Watchlist.find({}).lean();
    if (allWatchlistItems.length === 0) {
      console.log('[CRON] No watchlisted titles found in database.');
      return { processed: 0, notificationsSent: 0 };
    }

    const todayStr = new Date().toISOString().split('T')[0]; // "YYYY-MM-DD"
    let notificationsSent = 0;

    // Group items by tmdbId and mediaType to deduplicate TMDB API calls
    const grouped = new Map();
    for (const item of allWatchlistItems) {
      const key = `${item.mediaType}:${item.tmdbId}`;
      if (!grouped.has(key)) {
        grouped.set(key, []);
      }
      grouped.get(key).push(item);
    }

    const processGroup = async ([key, items]) => {
      const [mediaType, tmdbId] = key.split(':');

      try {
        const tmdbData = await tmdbFetch(`/${mediaType}/${tmdbId}`, {
          append_to_response: 'videos,watch/providers',
          language: 'en-US',
        });

        const releaseDate = tmdbData.release_date || tmdbData.first_air_date || '';
        const title = tmdbData.title || tmdbData.name || items[0].title;
        const posterPath = tmdbData.poster_path || items[0].posterPath;

        const isReleasingOrReleased = Boolean(releaseDate && releaseDate <= todayStr);
        const watchProviders = tmdbData['watch/providers']?.results;
        const inProviders = watchProviders?.IN || watchProviders?.US;
        const flatrate = inProviders?.flatrate;
        const topProvider = flatrate && flatrate.length > 0 ? flatrate[0].provider_name : null;

        const videos = tmdbData.videos?.results || [];
        const trailer =
          videos.find((v) => v.site === 'YouTube' && v.type === 'Trailer') ||
          videos.find((v) => v.site === 'YouTube');

        for (const item of items) {
          const updates = {};

          // 1. Check Theatrical Release
          if (isReleasingOrReleased && !item.inTheatresNotified) {
            await createNotification({
              recipientId: item.user,
              type: 'movie_theatre_release',
              title: `${title} is in theatres!`,
              message: `Your watchlisted title ${title} is playing in theatres. Check showtimes now!`,
              posterPath,
              data: { tmdbId: item.tmdbId, mediaType: item.mediaType },
            });
            updates.inTheatresNotified = true;
            updates.releaseDate = releaseDate;
            notificationsSent++;
          }

          // 2. Check OTT Streaming Availability
          if (topProvider && !item.ottNotified) {
            await createNotification({
              recipientId: item.user,
              type: 'movie_ott_release',
              title: `${title} is now streaming!`,
              message: `${title} is now available to watch on ${topProvider}.`,
              posterPath,
              data: {
                tmdbId: item.tmdbId,
                mediaType: item.mediaType,
                ottProvider: topProvider,
              },
            });
            updates.ottNotified = true;
            notificationsSent++;
          }

          // 3. Check for New Trailer
          if (trailer && trailer.key) {
            const isNewTrailer = !item.trailerKey || item.trailerKey !== trailer.key;
            if (isNewTrailer && !item.trailerNotified) {
              await createNotification({
                recipientId: item.user,
                type: 'movie_trailer',
                title: `New trailer for ${title}!`,
                message: `Watch the brand new trailer for ${title} now on Cineverse.`,
                posterPath,
                data: {
                  tmdbId: item.tmdbId,
                  mediaType: item.mediaType,
                  trailerKey: trailer.key,
                },
              });
              updates.trailerNotified = true;
              updates.trailerKey = trailer.key;
              notificationsSent++;
            }
          }

          if (Object.keys(updates).length > 0) {
            await Watchlist.updateOne({ _id: item._id }, { $set: updates });
          }
        }
      } catch (itemErr) {
        console.warn(`[CRON ERROR] Failed checking ${key}:`, itemErr.message);
      }
    };

    const entries = Array.from(grouped.entries());
    const CHUNK_SIZE = 5;
    for (let i = 0; i < entries.length; i += CHUNK_SIZE) {
      const chunk = entries.slice(i, i + CHUNK_SIZE);
      await Promise.allSettled(chunk.map(processGroup));
    }

    console.log(`[CRON] Watchlist scan finished. Notifications sent: ${notificationsSent}`);
    return { processed: allWatchlistItems.length, notificationsSent };
  } catch (cronErr) {
    console.error('[CRON ERROR] checkWatchlistMovieUpdates:', cronErr.message);
    throw cronErr;
  }
}

/**
 * Initializes the background scheduled job running every 6 hours
 */
export function initMovieNotificationCron() {
  // Runs at minute 0 of every 6th hour (00:00, 06:00, 12:00, 18:00)
  cron.schedule('0 */6 * * *', () => {
    checkWatchlistMovieUpdates().catch((err) => {
      console.error('[CRON SCHEDULED JOB ERROR]', err.message);
    });
  });
  console.log('[CRON] Movie notification scheduler initialized (runs every 6h)');
}
