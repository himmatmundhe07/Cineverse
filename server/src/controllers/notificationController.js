import User from '../models/User.js';
import { Notification } from '../models/Notification.js';
import { checkWatchlistMovieUpdates } from '../services/movieNotificationCron.js';
import {
  getCachedUnreadNotificationCount,
  invalidateUnreadCountCache,
} from '../services/notificationService.js';

/**
 * GET /api/notifications?category=all|social|movie&page=1&limit=20
 */
export async function getNotifications(req, res) {
  try {
    const userId = req.user._id;
    const category = req.query.category || 'all';
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, Math.max(1, parseInt(req.query.limit, 10) || 20));
    const skip = (page - 1) * limit;

    const filter = { recipient: userId };
    if (category === 'social' || category === 'movie') {
      filter.category = category;
    }

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .lean(),
      Notification.countDocuments(filter),
      getCachedUnreadNotificationCount(userId),
    ]);

    return res.json({
      success: true,
      notifications,
      unreadCount,
      pagination: {
        page,
        limit,
        total,
        hasMore: skip + notifications.length < total,
      },
    });
  } catch (error) {
    console.error('[NOTIFICATION CONTROLLER] getNotifications error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * PATCH /api/notifications/:id/read
 */
export async function markAsRead(req, res) {
  try {
    const userId = req.user._id;
    const { id } = req.params;

    const notification = await Notification.findOneAndUpdate(
      { _id: id, recipient: userId },
      { read: true },
      { new: true }
    );

    if (!notification) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    invalidateUnreadCountCache(userId);
    const unreadCount = await getCachedUnreadNotificationCount(userId);

    return res.json({
      success: true,
      notification,
      unreadCount,
    });
  } catch (error) {
    console.error('[NOTIFICATION CONTROLLER] markAsRead error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * PATCH /api/notifications/read-all
 */
export async function markAllAsRead(req, res) {
  try {
    const userId = req.user._id;
    await Notification.updateMany({ recipient: userId, read: false }, { read: true });
    invalidateUnreadCountCache(userId);

    return res.json({
      success: true,
      message: 'All notifications marked as read',
      unreadCount: 0,
    });
  } catch (error) {
    console.error('[NOTIFICATION CONTROLLER] markAllAsRead error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * DELETE /api/notifications/:id
 */
export async function deleteNotification(req, res) {
  try {
    const userId = req.user._id;
    const { id } = req.params;

    const deleted = await Notification.findOneAndDelete({ _id: id, recipient: userId });
    if (!deleted) {
      return res.status(404).json({ success: false, message: 'Notification not found' });
    }

    invalidateUnreadCountCache(userId);
    const unreadCount = await getCachedUnreadNotificationCount(userId);

    return res.json({
      success: true,
      message: 'Notification deleted',
      unreadCount,
    });
  } catch (error) {
    console.error('[NOTIFICATION CONTROLLER] deleteNotification error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * POST /api/notifications/push-token
 */
export async function registerPushToken(req, res) {
  try {
    const userId = req.user._id;
    const { token } = req.body;

    if (!token || typeof token !== 'string') {
      return res.status(400).json({ success: false, message: 'Push token string is required' });
    }

    // Add token to user if not already present
    await User.findByIdAndUpdate(userId, {
      $addToSet: { pushTokens: token.trim() },
    });

    return res.json({ success: true, message: 'Push token registered successfully' });
  } catch (error) {
    console.error('[NOTIFICATION CONTROLLER] registerPushToken error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * GET /api/notifications/preferences
 */
export async function getPreferences(req, res) {
  try {
    const user = await User.findById(req.user._id).select('notificationPreferences');
    const preferences = user?.notificationPreferences || { social: true, movie: true, push: true };

    return res.json({
      success: true,
      preferences,
    });
  } catch (error) {
    console.error('[NOTIFICATION CONTROLLER] getPreferences error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * PUT /api/notifications/preferences
 */
export async function updatePreferences(req, res) {
  try {
    const userId = req.user._id;
    const { social, movie, push } = req.body;

    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    user.notificationPreferences = {
      social: typeof social === 'boolean' ? social : user.notificationPreferences?.social ?? true,
      movie: typeof movie === 'boolean' ? movie : user.notificationPreferences?.movie ?? true,
      push: typeof push === 'boolean' ? push : user.notificationPreferences?.push ?? true,
    };

    await user.save();

    return res.json({
      success: true,
      preferences: user.notificationPreferences,
    });
  } catch (error) {
    console.error('[NOTIFICATION CONTROLLER] updatePreferences error:', error);
    return res.status(500).json({ success: false, message: error.message });
  }
}

/**
 * POST /api/notifications/test-movie-check (for development / testing verification)
 */
export async function triggerMovieCheck(req, res) {
  try {
    const result = await checkWatchlistMovieUpdates();
    return res.json({
      success: true,
      ...result,
    });
  } catch (error) {
    return res.status(500).json({ success: false, message: error.message });
  }
}
