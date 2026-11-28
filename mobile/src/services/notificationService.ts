// Notification Service using expo-notifications and Cineverse API
import * as Notifications from 'expo-notifications';
import { Platform } from 'react-native';
import Constants, { ExecutionEnvironment } from 'expo-constants';
import { router } from 'expo-router';
import { api } from '../api/client';

// Configure notification behavior when app is in foreground
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowAlert: true,
    shouldPlaySound: true,
    shouldSetBadge: true,
    shouldShowBanner: true,
    shouldShowList: true,
  }),
});

export interface NotificationData {
  userId?: string;
  reviewId?: string;
  commentId?: string;
  tmdbId?: number;
  mediaType?: 'movie' | 'tv';
  trailerKey?: string;
  ottProvider?: string;
  notificationId?: string;
}

export interface CineverseNotification {
  _id: string;
  recipient: string;
  sender?: {
    _id: string;
    fullName?: string;
    username?: string;
    picture?: string;
  } | null;
  type:
    | 'follow'
    | 'review_like'
    | 'review_comment'
    | 'comment_reply'
    | 'movie_theatre_release'
    | 'movie_ott_release'
    | 'movie_trailer';
  category: 'social' | 'movie';
  title: string;
  message: string;
  posterPath?: string | null;
  userAvatar?: string | null;
  read: boolean;
  data?: NotificationData;
  createdAt: string;
  updatedAt: string;
}

export interface NotificationPreferences {
  social: boolean;
  movie: boolean;
  push: boolean;
}

/** Request push / local notification permissions & register token with backend */
export async function registerForPushNotificationsAsync(): Promise<string | null> {
  try {
    if (Platform.OS === 'web') return null;

    const isExpoGo =
      Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
      (Constants as any).appOwnership === 'expo';

    // Expo Go on Android SDK 53 removed remote push; local and in-app notifications remain active
    if (isExpoGo && Platform.OS === 'android') {
      console.log('[PUSH] Android Expo Go (SDK 53+): Remote push requires a dev build. In-app notification center active.');
      return null;
    }

    const { status: existingStatus } = await Notifications.getPermissionsAsync();
    let finalStatus = existingStatus;

    if (existingStatus !== 'granted') {
      const { status } = await Notifications.requestPermissionsAsync();
      finalStatus = status;
    }

    if (finalStatus !== 'granted') {
      console.log('[PUSH] Permission not granted by user. In-app notifications will continue.');
      return null;
    }

    if (Platform.OS === 'android') {
      try {
        await Notifications.setNotificationChannelAsync('default', {
          name: 'Cineverse Updates',
          importance: Notifications.AndroidImportance.MAX,
          sound: 'default',
        });
      } catch (channelErr) {
        console.warn('Android notification channel setup skipped:', channelErr);
      }
    }

    // Retrieve Expo Push Token
    let token: string | null = null;
    try {
      const tokenData = await Notifications.getExpoPushTokenAsync();
      token = tokenData.data;
    } catch (tokenErr) {
      console.warn('[PUSH] Could not generate remote Expo token (simulator or dev config):', tokenErr);
    }

    if (token) {
      try {
        await api.post('/notifications/push-token', { token });
        console.log('[PUSH] Token successfully registered with backend:', token);
      } catch (apiErr) {
        console.warn('[PUSH] Failed saving token to backend:', apiErr);
      }
    }

    return token;
  } catch (error) {
    console.warn('registerForPushNotificationsAsync error:', error);
    return null;
  }
}

/** Setup listener for user tapping a push notification */
export function setupNotificationTapListener(customNavigate?: (data: NotificationData) => void) {
  const subscription = Notifications.addNotificationResponseReceivedListener((response) => {
    const data = response.notification.request.content.data as NotificationData;
    console.log('[NOTIFICATION TAP] Opened push with data:', data);

    if (customNavigate) {
      customNavigate(data);
      return;
    }

    handleNotificationNavigation(data);
  });

  return subscription;
}

/** Navigates to appropriate screen based on notification data payload */
export function handleNotificationNavigation(data?: NotificationData) {
  if (!data) return;

  if (data.tmdbId) {
    // Navigate to Movie / TV Details
    router.push({
      pathname: '/media/[id]',
      params: {
        id: String(data.tmdbId),
        tmdbId: String(data.tmdbId),
        type: data.mediaType || 'movie',
      },
    });
    return;
  }

  if (data.reviewId) {
    // Navigate to Review details screen
    router.push({
      pathname: '/review/[id]',
      params: { id: data.reviewId },
    } as any);
    return;
  }

  if (data.userId) {
    // Navigate to user profile
    router.push({
      pathname: '/(tabs)/profile',
      params: { userId: data.userId },
    });
    return;
  }
}

/** Fetch user's notifications with optional filter & pagination */
export async function fetchNotifications(
  category: 'all' | 'social' | 'movie' = 'all',
  page = 1,
  limit = 25
): Promise<{
  notifications: CineverseNotification[];
  unreadCount: number;
  hasMore: boolean;
}> {
  try {
    const res = await api.get<{
      success: boolean;
      notifications: CineverseNotification[];
      unreadCount: number;
      pagination: { hasMore: boolean };
    }>(`/notifications?category=${category}&page=${page}&limit=${limit}`);

    return {
      notifications: res.notifications || [],
      unreadCount: res.unreadCount || 0,
      hasMore: res.pagination?.hasMore || false,
    };
  } catch (error) {
    console.warn('[NOTIFICATION API ERROR] fetchNotifications:', error);
    return { notifications: [], unreadCount: 0, hasMore: false };
  }
}

/** Mark single notification as read */
export async function markNotificationAsRead(id: string): Promise<boolean> {
  try {
    await api.patch(`/notifications/${id}/read`);
    return true;
  } catch (error) {
    console.warn('[NOTIFICATION API ERROR] markNotificationAsRead:', error);
    return false;
  }
}

/** Mark all notifications as read */
export async function markAllNotificationsAsRead(): Promise<boolean> {
  try {
    await api.patch('/notifications/read-all');
    return true;
  } catch (error) {
    console.warn('[NOTIFICATION API ERROR] markAllNotificationsAsRead:', error);
    return false;
  }
}

/** Delete single notification */
export async function deleteNotification(id: string): Promise<boolean> {
  try {
    await api.delete(`/notifications/${id}`);
    return true;
  } catch (error) {
    console.warn('[NOTIFICATION API ERROR] deleteNotification:', error);
    return false;
  }
}

/** Fetch user preferences */
export async function fetchNotificationPreferences(): Promise<NotificationPreferences> {
  try {
    const res = await api.get<{ success: boolean; preferences: NotificationPreferences }>(
      '/notifications/preferences'
    );
    return res.preferences;
  } catch (error) {
    console.warn('[NOTIFICATION API ERROR] fetchPreferences:', error);
    return { social: true, movie: true, push: true };
  }
}

/** Update user preferences */
export async function updateNotificationPreferences(
  prefs: Partial<NotificationPreferences>
): Promise<NotificationPreferences> {
  const res = await api.put<{ success: boolean; preferences: NotificationPreferences }>(
    '/notifications/preferences',
    prefs
  );
  return res.preferences;
}

/** Helper to group notifications into Today, Yesterday, and Earlier */
export function groupNotificationsByDate(notifications: CineverseNotification[]): {
  today: CineverseNotification[];
  yesterday: CineverseNotification[];
  earlier: CineverseNotification[];
} {
  const today: CineverseNotification[] = [];
  const yesterday: CineverseNotification[] = [];
  const earlier: CineverseNotification[] = [];

  const now = new Date();
  const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  const yesterdayStart = todayStart - 86400000;

  notifications.forEach((item) => {
    const itemTime = new Date(item.createdAt).getTime();
    if (itemTime >= todayStart) {
      today.push(item);
    } else if (itemTime >= yesterdayStart) {
      yesterday.push(item);
    } else {
      earlier.push(item);
    }
  });

  return { today, yesterday, earlier };
}
