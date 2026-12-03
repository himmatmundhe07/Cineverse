import User from '../models/User.js';
import { Notification } from '../models/Notification.js';
import { sendExpoPushNotification } from './pushNotificationService.js';
import { ramCache } from './tmdbService.js';

const UNREAD_CACHE_TTL_SECONDS = 30;

export function invalidateUnreadCountCache(userId) {
  if (!userId) return;
  ramCache.del(`unread:${userId.toString()}`);
}

export async function getCachedUnreadNotificationCount(userId) {
  if (!userId) return 0;
  const uid = userId.toString();
  const key = `unread:${uid}`;
  const cached = ramCache.get(key);
  if (typeof cached === 'number') return cached;

  const count = await Notification.countDocuments({ recipient: userId, read: false });
  ramCache.set(key, count, UNREAD_CACHE_TTL_SECONDS);
  return count;
}

/**
 * Creates an in-app notification and dispatches a push notification if enabled.
 */
export async function createNotification({
  recipientId,
  senderId = null,
  type,
  title,
  message = '',
  posterPath = null,
  userAvatar = null,
  data = {},
}) {
  try {
    // 1. Fetch recipient to check notification preferences & push tokens
    const recipient = await User.findById(recipientId);
    if (!recipient) {
      return null;
    }

    // Determine category
    const isSocial = ['follow', 'review_like', 'review_comment', 'comment_reply'].includes(type);
    const category = isSocial ? 'social' : 'movie';

    // 2. Check user notification preferences
    const preferences = recipient.notificationPreferences || { social: true, movie: true, push: true };

    if (category === 'social' && preferences.social === false) {
      console.log(`[NOTIFICATIONS] Social notifications disabled for user ${recipient.username}`);
      return null;
    }

    if (category === 'movie' && preferences.movie === false) {
      console.log(`[NOTIFICATIONS] Movie notifications disabled for user ${recipient.username}`);
      return null;
    }

    // Don't send notification to oneself
    if (senderId && senderId.toString() === recipientId.toString()) {
      return null;
    }

    // 3. Prevent duplicate notifications for follows / likes
    if (['follow', 'review_like'].includes(type)) {
      const existing = await Notification.findOne({
        recipient: recipientId,
        sender: senderId,
        type,
        ...(type === 'review_like' ? { 'data.reviewId': data.reviewId } : {}),
      });

      if (existing) {
        // Already notified recently
        return existing;
      }
    }

    // 4. Save In-App Notification Document
    const notification = await Notification.create({
      recipient: recipientId,
      sender: senderId,
      type,
      category,
      title,
      message,
      posterPath,
      userAvatar,
      data,
      read: false,
    });

    invalidateUnreadCountCache(recipientId);

    // 5. Send Expo Push Notification if user has push enabled & tokens exist
    if (preferences.push !== false && recipient.pushTokens && recipient.pushTokens.length > 0) {
      sendExpoPushNotification({
        pushTokens: recipient.pushTokens,
        title,
        body: message || title,
        data: {
          notificationId: notification._id.toString(),
          type,
          category,
          ...data,
        },
      }).catch((pushErr) => {
        console.error('[NOTIFICATIONS PUSH ERROR]', pushErr.message);
      });
    }

    return notification;
  } catch (error) {
    console.error('[NOTIFICATION SERVICE ERROR] createNotification:', error);
    throw error;
  }
}
