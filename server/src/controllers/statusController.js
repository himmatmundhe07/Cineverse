/**
 * statusController.js
 * Lightweight per-media status checks for the global sync system.
 * Used by UserActivityContext to populate per-screen watched/watchlisted state.
 */
import { Watchlist } from '../models/Watchlist.js';
import { WatchHistory } from '../models/WatchHistory.js';

/**
 * GET /api/social/watchlist/status/:tmdbId?type=movie|tv
 * Returns whether the authenticated user has this item in their watchlist.
 */
export async function getWatchlistStatus(req, res) {
  try {
    const userId = req.user._id;
    const tmdbId = Number(req.params.tmdbId);
    const mediaType = req.query.type || 'movie';

    if (!tmdbId || isNaN(tmdbId)) {
      return res.status(400).json({ success: false, message: 'Invalid tmdbId' });
    }

    const item = await Watchlist.findOne({ user: userId, tmdbId, mediaType }).lean();

    return res.json({
      success: true,
      inWatchlist: !!item,
      priority: item?.priority || null,
    });
  } catch (error) {
    console.error('[STATUS] getWatchlistStatus error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * GET /api/social/watch-history/status/:tmdbId?type=movie|tv
 * Returns whether the authenticated user has watched this item.
 */
export async function getWatchHistoryStatus(req, res) {
  try {
    const userId = req.user._id;
    const tmdbId = Number(req.params.tmdbId);
    const mediaType = req.query.type || 'movie';

    if (!tmdbId || isNaN(tmdbId)) {
      return res.status(400).json({ success: false, message: 'Invalid tmdbId' });
    }

    const item = await WatchHistory.findOne({ user: userId, tmdbId, mediaType }).lean();

    return res.json({
      success: true,
      watched: !!item,
      watchedAt: item?.watchedAt || null,
    });
  } catch (error) {
    console.error('[STATUS] getWatchHistoryStatus error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}
