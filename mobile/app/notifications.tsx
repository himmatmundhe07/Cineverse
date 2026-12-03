import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  RefreshControl,
  Alert,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Layout } from '../src/constants';
import { NotificationsSkeleton } from '../src/components/skeletons/ScreenSkeletons';
import { getTmdbImageUrl } from '../src/utils/tmdbImages';
import { DEVICE_PROFILE } from '../src/utils/deviceTier';
import {
  CineverseNotification,
  fetchNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  groupNotificationsByDate,
  handleNotificationNavigation,
} from '../src/services/notificationService';

type FilterCategory = 'all' | 'social' | 'movie';

export default function NotificationsScreen() {
  const insets = useSafeAreaInsets();
  const [activeTab, setActiveTab] = useState<FilterCategory>('all');
  const [notifications, setNotifications] = useState<CineverseNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [loading, setLoading] = useState<boolean>(true);
  const [refreshing, setRefreshing] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const loadData = useCallback(async (isRefresh = false) => {
    try {
      if (!isRefresh) setLoading(true);
      setError(null);
      const res = await fetchNotifications(activeTab, 1, 50);
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    } catch (err: any) {
      setError(err.message || 'Failed to load notifications');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [activeTab]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleRefresh = () => {
    setRefreshing(true);
    loadData(true);
  };

  const handleNotificationPress = async (item: CineverseNotification) => {
    if (!item.read) {
      setNotifications((prev) =>
        prev.map((n) => (n._id === item._id ? { ...n, read: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      markNotificationAsRead(item._id).catch(() => {});
    }
    handleNotificationNavigation(item.data);
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
    await markAllNotificationsAsRead();
  };

  const handleDeleteItem = async (id: string) => {
    setNotifications((prev) => prev.filter((n) => n._id !== id));
    await deleteNotification(id);
  };

  const { today, yesterday, earlier } = groupNotificationsByDate(notifications);

  const renderNotificationCard = (item: CineverseNotification) => {
    const isSocial = item.category === 'social';
    const initial =
      item.sender?.fullName?.[0]?.toUpperCase() ||
      item.sender?.username?.[0]?.toUpperCase() ||
      'U';

    const posterUri = getTmdbImageUrl(item.posterPath, 'w185');

    return (
      <TouchableOpacity
        key={item._id}
        style={[styles.notificationCard, !item.read && styles.unreadCard]}
        activeOpacity={0.8}
        onPress={() => handleNotificationPress(item)}
      >
        {/* Left Thumbnail: Movie Poster or User Avatar */}
        <View style={styles.thumbnailWrapper}>
          {isSocial ? (
            item.userAvatar ? (
              <Image
                source={{ uri: item.userAvatar }}
                style={styles.avatarImage}
                contentFit="cover"
                cachePolicy="memory-disk"
                transition={DEVICE_PROFILE.imageTransitionMs}
                recyclingKey={`notif-avatar-${item._id}`}
              />
            ) : (
              <View style={styles.avatarPlaceholder}>
                <Text style={styles.avatarInitial}>{initial}</Text>
              </View>
            )
          ) : posterUri ? (
            <Image
              source={{ uri: posterUri }}
              style={styles.moviePoster}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={DEVICE_PROFILE.imageTransitionMs}
              recyclingKey={`notif-poster-${item._id}`}
            />
          ) : (
            <View style={styles.moviePlaceholder}>
              <Ionicons name="film-outline" size={20} color="#8B5CF6" />
            </View>
          )}

          {/* Social/Movie Badge Pill */}
          <View style={[styles.typeBadge, isSocial ? styles.socialBadge : styles.movieBadge]}>
            <Ionicons
              name={
                item.type === 'follow'
                  ? 'person-add'
                  : item.type === 'review_like'
                  ? 'heart'
                  : item.type === 'review_comment' || item.type === 'comment_reply'
                  ? 'chatbubble'
                  : item.type === 'movie_trailer'
                  ? 'videocam'
                  : 'film'
              }
              size={10}
              color="#FFFFFF"
            />
          </View>
        </View>

        {/* Center Content */}
        <View style={styles.cardContent}>
          <View style={styles.titleRow}>
            <Text style={[styles.cardTitle, !item.read && styles.unreadTitle]} numberOfLines={2}>
              {item.title}
            </Text>
            {!item.read && <View style={styles.unreadDot} />}
          </View>

          {item.message ? (
            <Text style={styles.cardMessage} numberOfLines={2}>
              {item.message}
            </Text>
          ) : null}

          <Text style={styles.timestampText}>
            {formatRelativeTime(item.createdAt)}
          </Text>
        </View>

        {/* Right Action: Delete Button */}
        <TouchableOpacity
          style={styles.deleteButton}
          activeOpacity={0.7}
          onPress={() => handleDeleteItem(item._id)}
          hitSlop={{ top: 12, bottom: 12, left: 12, right: 12 }}
        >
          <Ionicons name="close" size={16} color="#71717A" />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  const renderSection = (title: string, items: CineverseNotification[]) => {
    if (items.length === 0) return null;
    return (
      <View style={styles.sectionContainer}>
        <Text style={styles.sectionTitle}>{title}</Text>
        {items.map(renderNotificationCard)}
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Top Header Bar */}
      <View style={styles.headerBar}>
        <TouchableOpacity
          style={styles.backButton}
          activeOpacity={0.7}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
        </TouchableOpacity>

        <Text style={styles.headerTitle}>Notifications</Text>

        <View style={styles.headerRightActions}>
          {unreadCount > 0 && (
            <TouchableOpacity
              style={styles.markReadButton}
              activeOpacity={0.7}
              onPress={handleMarkAllRead}
            >
              <Ionicons name="checkmark-done" size={16} color="#8B5CF6" />
              <Text style={styles.markReadText}>Read All</Text>
            </TouchableOpacity>
          )}
          <TouchableOpacity
            style={styles.settingsIconButton}
            activeOpacity={0.7}
            onPress={() => router.push('/notification-settings')}
          >
            <Ionicons name="settings-outline" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Filter Tabs */}
      <View style={styles.filterTabsRow}>
        {(
          [
            { key: 'all', label: 'All' },
            { key: 'social', label: 'Social' },
            { key: 'movie', label: 'Movies & TV' },
          ] as const
        ).map((tab) => {
          const isActive = activeTab === tab.key;
          return (
            <TouchableOpacity
              key={tab.key}
              style={[styles.filterTab, isActive && styles.activeFilterTab]}
              activeOpacity={0.7}
              onPress={() => setActiveTab(tab.key)}
            >
              <Text style={[styles.filterTabText, isActive && styles.activeFilterTabText]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Main List */}
      {loading && notifications.length === 0 ? (
        <NotificationsSkeleton />
      ) : error ? (
        <View style={styles.centerContainer}>
          <Ionicons name="alert-circle-outline" size={44} color="#EF4444" />
          <Text style={styles.errorTitle}>Connection Error</Text>
          <Text style={styles.errorSubtitle}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => loadData()}>
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : notifications.length === 0 ? (
        <ScrollView
          contentContainerStyle={styles.centerContainer}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#FF6B2C" />}
        >
          <Ionicons name="notifications-off-outline" size={54} color="#5C5778" />
          <Text style={styles.emptyTitle}>No Notifications</Text>
          <Text style={styles.emptySubtitle}>
            {activeTab === 'social'
              ? 'Follows, likes, and comments on your reviews will appear here.'
              : activeTab === 'movie'
              ? 'Watchlist releases, OTT updates, and new trailers will appear here.'
              : 'You are all caught up! New updates will appear here.'}
          </Text>
        </ScrollView>
      ) : (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={handleRefresh} tintColor="#FF6B2C" />}
        >
          {renderSection('Today', today)}
          {renderSection('Yesterday', yesterday)}
          {renderSection('Earlier', earlier)}
          <View style={{ height: 40 }} />
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

function formatRelativeTime(dateString: string): string {
  const date = new Date(dateString);
  const now = new Date();
  const diffSec = Math.floor((now.getTime() - date.getTime()) / 1000);

  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHours = Math.floor(diffMin / 60);
  if (diffHours < 24) return `${diffHours}h ago`;
  const diffDays = Math.floor(diffHours / 24);
  if (diffDays === 1) return 'Yesterday';
  if (diffDays < 7) return `${diffDays}d ago`;

  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#07050E',
  },
  headerBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1A1627',
  },
  backButton: {
    padding: 6,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  headerRightActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  markReadButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1E1435',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
  },
  markReadText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8B5CF6',
  },
  settingsIconButton: {
    padding: 6,
  },
  filterTabsRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#120E1E',
  },
  filterTab: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    backgroundColor: '#120E1E',
    borderWidth: 1,
    borderColor: '#201933',
  },
  activeFilterTab: {
    backgroundColor: '#8B5CF6',
    borderColor: '#8B5CF6',
  },
  filterTabText: {
    fontSize: 13,
    fontWeight: '600',
    color: '#A1A1AA',
  },
  activeFilterTabText: {
    color: '#FFFFFF',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 8,
  },
  sectionContainer: {
    marginTop: 16,
  },
  sectionTitle: {
    fontSize: 13,
    fontWeight: '700',
    color: '#71717A',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 8,
    marginLeft: 4,
  },
  notificationCard: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    backgroundColor: '#0F0C1B',
    borderWidth: 1,
    borderColor: '#1D1730',
    borderRadius: 14,
    padding: 12,
    marginBottom: 8,
  },
  unreadCard: {
    backgroundColor: '#171228',
    borderColor: '#3B2963',
  },
  thumbnailWrapper: {
    position: 'relative',
    marginRight: 12,
  },
  avatarImage: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#201A38',
  },
  avatarPlaceholder: {
    width: 46,
    height: 46,
    borderRadius: 23,
    backgroundColor: '#FF6B2C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarInitial: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  moviePoster: {
    width: 42,
    height: 60,
    borderRadius: 6,
    backgroundColor: '#201A38',
  },
  moviePlaceholder: {
    width: 42,
    height: 60,
    borderRadius: 6,
    backgroundColor: '#1C1630',
    alignItems: 'center',
    justifyContent: 'center',
  },
  typeBadge: {
    position: 'absolute',
    bottom: -4,
    right: -4,
    width: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1.5,
    borderColor: '#07050E',
  },
  socialBadge: {
    backgroundColor: '#8B5CF6',
  },
  movieBadge: {
    backgroundColor: '#FF6B2C',
  },
  cardContent: {
    flex: 1,
    paddingRight: 8,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  cardTitle: {
    fontSize: 14,
    fontWeight: '600',
    color: '#D4D4D8',
    flex: 1,
  },
  unreadTitle: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  unreadDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
    backgroundColor: '#FF6B2C',
    marginLeft: 6,
  },
  cardMessage: {
    fontSize: 13,
    color: '#A1A1AA',
    lineHeight: 18,
    marginBottom: 4,
  },
  timestampText: {
    fontSize: 11,
    color: '#71717A',
    fontWeight: '500',
  },
  deleteButton: {
    padding: 4,
    marginLeft: 2,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: '#A1A1AA',
  },
  emptyTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 8,
  },
  emptySubtitle: {
    fontSize: 14,
    color: '#71717A',
    textAlign: 'center',
    lineHeight: 20,
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#EF4444',
  },
  errorSubtitle: {
    fontSize: 13,
    color: '#A1A1AA',
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 8,
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontWeight: '600',
    fontSize: 14,
  },
});
