import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  Alert,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useAuth } from '../../context/AuthContext';
import { getTmdbImageUrl } from '../../utils/tmdbImages';
import { DEVICE_PROFILE } from '../../utils/deviceTier';
import {
  CineverseNotification,
  fetchNotifications,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  registerForPushNotificationsAsync,
  handleNotificationNavigation,
  groupNotificationsByDate,
} from '../../services/notificationService';

// ═══════════════════════════════════════════════════════════════════════
// 1. MENU OVERLAY (3-Dots: Profile, Reviews, Contributions, Settings, Logout)
// ═══════════════════════════════════════════════════════════════════════
interface MenuOverlayProps {
  onClose: () => void;
}

export function MenuOverlay({ onClose }: MenuOverlayProps) {
  const { logout } = useAuth();

  const handleLogout = async () => {
    try {
      await logout();
      onClose();
      router.replace('/(auth)/login');
    } catch {
      router.replace('/(auth)/login');
    }
  };

  const menuItems = [
    {
      id: 'profile',
      label: 'My Profile',
      icon: 'person-outline' as const,
      onPress: () => {
        onClose();
        router.push('/(tabs)/profile');
      },
    },
    {
      id: 'reviews',
      label: 'My Reviews',
      icon: 'create-outline' as const,
      onPress: () => {
        onClose();
        router.push('/(tabs)/profile');
      },
    },
    {
      id: 'contributions',
      label: 'My Contributions',
      icon: 'add-circle-outline' as const,
      onPress: () => {
        onClose();
        router.push('/(tabs)/profile');
      },
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: 'settings-outline' as const,
      onPress: () => {
        onClose();
        router.push('/(tabs)/profile');
      },
    },
  ];

  return (
    <ScrollView style={styles.overlayContainer} contentContainerStyle={styles.menuScrollContent} showsVerticalScrollIndicator={false}>
      {/* Menu Cards */}
      <View style={styles.menuList}>
        {menuItems.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={styles.menuCard}
            activeOpacity={0.7}
            onPress={item.onPress}
          >
            <Ionicons name={item.icon} size={20} color="#FFFFFF" style={styles.menuIcon} />
            <Text style={styles.menuCardText}>{item.label}</Text>
          </TouchableOpacity>
        ))}

        {/* Logout Card in Red */}
        <TouchableOpacity
          style={[styles.menuCard, styles.logoutCard]}
          activeOpacity={0.7}
          onPress={handleLogout}
        >
          <Ionicons name="log-out-outline" size={20} color="#EF4444" style={styles.menuIcon} />
          <Text style={[styles.menuCardText, styles.logoutText]}>Logout</Text>
        </TouchableOpacity>
      </View>

      {/* Footer Legal Links */}
      <View style={styles.legalLinksRow}>
        <TouchableOpacity activeOpacity={0.7}>
          <Text style={styles.legalLinkText}>Advertise with Us</Text>
        </TouchableOpacity>
        <TouchableOpacity activeOpacity={0.7}>
          <Text style={styles.legalLinkText}>Privacy Policy</Text>
        </TouchableOpacity>
        <TouchableOpacity activeOpacity={0.7}>
          <Text style={styles.legalLinkText}>Terms of Service</Text>
        </TouchableOpacity>
        <TouchableOpacity activeOpacity={0.7}>
          <Text style={styles.legalLinkText}>Contact Us</Text>
        </TouchableOpacity>
      </View>

      {/* Copyright Notice */}
      <Text style={styles.copyrightText}>
        © 2026 Men of Culture Media Pvt. Ltd.
      </Text>
    </ScrollView>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// 2. BROWSE BY OVERLAY (Explore / Grid)
// ═══════════════════════════════════════════════════════════════════════
interface BrowseByOverlayProps {
  onClose: () => void;
}

export function BrowseByOverlay({ onClose }: BrowseByOverlayProps) {
  const categoryGrid: Array<{
    id: string;
    label: string;
    icon: keyof typeof Ionicons.glyphMap;
  }> = [
    { id: 'category', label: 'Category', icon: 'grid-outline' },
    { id: 'genre', label: 'Genre', icon: 'dice-outline' },
    { id: 'country', label: 'Country', icon: 'globe-outline' },
    { id: 'language', label: 'Language', icon: 'language-outline' },
    { id: 'family', label: 'Family Friendly', icon: 'people-outline' },
    { id: 'awards', label: 'Award Winners', icon: 'trophy-outline' },
    { id: 'select', label: 'Cineverse Select', icon: 'shield-checkmark-outline' },
    { id: 'anime', label: 'Anime', icon: 'sparkles-outline' },
    { id: 'franchise', label: 'Franchise', icon: 'film-outline' },
  ];

  const handleSelectDedicated = (pathname: '/browse/following-activity' | '/browse/monthly-ranking' | '/browse/top-100') => {
    onClose();
    router.push(pathname as any);
  };

  const handleSelectCategory = (categorySlug: string) => {
    onClose();
    router.push({
      pathname: '/browse/[category]',
      params: { category: categorySlug },
    } as any);
  };

  return (
    <ScrollView style={styles.overlayContainer} contentContainerStyle={styles.browseScrollContent} showsVerticalScrollIndicator={false}>
      <Text style={styles.browseHeading}>Browse By</Text>

      {/* 1. Full width: Following Activity */}
      <TouchableOpacity
        style={styles.followingCard}
        activeOpacity={0.7}
        onPress={() => handleSelectDedicated('/browse/following-activity')}
      >
        <Ionicons name="pulse-outline" size={22} color="#A78BFA" />
        <Text style={styles.followingText}>Following Activity</Text>
      </TouchableOpacity>

      {/* 2. Two Columns: Monthly Ranking & Top 100 */}
      <View style={styles.twoColRow}>
        <TouchableOpacity
          style={styles.twoColCard}
          activeOpacity={0.7}
          onPress={() => handleSelectDedicated('/browse/monthly-ranking')}
        >
          <Ionicons name="calendar-outline" size={22} color="#FFFFFF" />
          <Text style={styles.cardLabelText}>Monthly Ranking</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.twoColCard}
          activeOpacity={0.7}
          onPress={() => handleSelectDedicated('/browse/top-100')}
        >
          <Ionicons name="ribbon-outline" size={22} color="#FFFFFF" />
          <Text style={styles.cardLabelText}>Top 100</Text>
        </TouchableOpacity>
      </View>

      {/* 3. 3x3 Category Grid */}
      <View style={styles.gridContainer}>
        {categoryGrid.map((item) => (
          <TouchableOpacity
            key={item.id}
            style={styles.gridCard}
            activeOpacity={0.7}
            onPress={() => handleSelectCategory(item.id)}
          >
            <Ionicons name={item.icon} size={22} color="#FFFFFF" />
            <Text style={styles.cardLabelText} numberOfLines={2}>
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
      </View>
    </ScrollView>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// 3. NOTIFICATIONS OVERLAY (expo-notifications integrated)
// ═══════════════════════════════════════════════════════════════════════
interface NotificationsOverlayProps {
  onClose: () => void;
}

export function NotificationsOverlay({ onClose }: NotificationsOverlayProps) {
  const [activeTab, setActiveTab] = useState<'all' | 'social' | 'movie'>('all');
  const [notifications, setNotifications] = useState<CineverseNotification[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [unreadCount, setUnreadCount] = useState<number>(0);

  const loadData = async () => {
    try {
      setLoading(true);
      const res = await fetchNotifications(activeTab, 1, 30);
      setNotifications(res.notifications);
      setUnreadCount(res.unreadCount);
    } catch {
      // offline fallback
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    registerForPushNotificationsAsync().catch(() => {});
  }, [activeTab]);

  const handleClearAll = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
    await markAllNotificationsAsRead();
  };

  const handlePressItem = async (item: CineverseNotification) => {
    if (!item.read) {
      setNotifications((prev) =>
        prev.map((n) => (n._id === item._id ? { ...n, read: true } : n))
      );
      setUnreadCount((c) => Math.max(0, c - 1));
      markNotificationAsRead(item._id).catch(() => {});
    }
    onClose();
    handleNotificationNavigation(item.data);
  };

  const handleDeleteItem = async (id: string) => {
    setNotifications((prev) => prev.filter((n) => n._id !== id));
    await deleteNotification(id);
  };

  const { today, yesterday, earlier } = groupNotificationsByDate(notifications);

  const renderItem = (notif: CineverseNotification) => {
    const isSocial = notif.category === 'social';
    const posterUri = notif.posterPath
      ? notif.posterPath.startsWith('http')
        ? notif.posterPath
        : getTmdbImageUrl(notif.posterPath, 'w185')
      : null;

    return (
      <TouchableOpacity
        key={notif._id}
        style={[styles.notifItemRow, !notif.read && styles.unreadNotifItemRow]}
        activeOpacity={0.8}
        onPress={() => handlePressItem(notif)}
      >
        {isSocial ? (
          notif.userAvatar ? (
            <Image
              source={{ uri: notif.userAvatar }}
              style={styles.notifAvatar}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={DEVICE_PROFILE.imageTransitionMs}
              recyclingKey={`overlay-avatar-${notif._id}`}
            />
          ) : (
            <View style={styles.notifAvatarPlaceholder}>
              <Text style={styles.notifAvatarInitial}>
                {notif.sender?.fullName?.[0]?.toUpperCase() || 'U'}
              </Text>
            </View>
          )
        ) : posterUri ? (
          <Image
            source={{ uri: posterUri }}
            style={styles.notifThumbnail}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={DEVICE_PROFILE.imageTransitionMs}
            recyclingKey={`overlay-poster-${notif._id}`}
          />
        ) : (
          <View style={[styles.notifThumbnail, styles.thumbnailPlaceholder]}>
            <Ionicons name="film-outline" size={20} color="#8B5CF6" />
          </View>
        )}

        <View style={styles.notifTextContainer}>
          <Text style={[styles.notifItemTitle, !notif.read && styles.unreadItemTitle]} numberOfLines={2}>
            {notif.title}
          </Text>
          {notif.message ? (
            <Text style={styles.notifItemMessage} numberOfLines={2}>
              {notif.message}
            </Text>
          ) : null}
          <Text style={styles.notifItemDate}>
            {new Date(notif.createdAt).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}
          </Text>
        </View>

        {!notif.read && <View style={styles.overlayUnreadDot} />}

        <TouchableOpacity
          style={styles.deleteNotifIcon}
          activeOpacity={0.7}
          onPress={() => handleDeleteItem(notif._id)}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
        >
          <Ionicons name="close" size={14} color="#71717A" />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  };

  return (
    <ScrollView style={styles.overlayContainer} contentContainerStyle={styles.notifScrollContent} showsVerticalScrollIndicator={false}>
      {/* Title & Clear Action Row */}
      <View style={styles.notifHeaderRow}>
        <View style={styles.headerTitleGroup}>
          <Text style={styles.notifTitle}>Notifications</Text>
          {unreadCount > 0 && (
            <View style={styles.headerCountBadge}>
              <Text style={styles.headerCountText}>{unreadCount}</Text>
            </View>
          )}
        </View>

        <View style={styles.headerActionGroup}>
          {unreadCount > 0 && (
            <TouchableOpacity
              activeOpacity={0.7}
              style={styles.clearIconButton}
              onPress={handleClearAll}
            >
              <Ionicons name="checkmark-done" size={20} color="#8B5CF6" />
            </TouchableOpacity>
          )}
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.clearIconButton}
            onPress={() => {
              onClose();
              router.push('/notifications');
            }}
          >
            <Ionicons name="open-outline" size={18} color="#FFFFFF" />
          </TouchableOpacity>
          <TouchableOpacity
            activeOpacity={0.7}
            style={styles.clearIconButton}
            onPress={() => {
              onClose();
              router.push('/notification-settings');
            }}
          >
            <Ionicons name="settings-outline" size={18} color="#A1A1AA" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Tabs */}
      <View style={styles.tabsRow}>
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
              style={[styles.tabButton, isActive && styles.activeTabButton]}
              activeOpacity={0.7}
              onPress={() => setActiveTab(tab.key)}
            >
              <Text style={[styles.tabText, isActive && styles.activeTabText]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Notifications List */}
      <View style={styles.notifList}>
        {loading ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="hourglass-outline" size={32} color="#8B5CF6" />
            <Text style={styles.emptyText}>Loading notifications...</Text>
          </View>
        ) : notifications.length === 0 ? (
          <View style={styles.emptyContainer}>
            <Ionicons name="notifications-off-outline" size={40} color="#5C5778" />
            <Text style={styles.emptyText}>No notifications</Text>
          </View>
        ) : (
          <>
            {today.length > 0 && (
              <>
                <Text style={styles.sectionHeading}>Today</Text>
                {today.map(renderItem)}
              </>
            )}
            {yesterday.length > 0 && (
              <>
                <Text style={styles.sectionHeading}>Yesterday</Text>
                {yesterday.map(renderItem)}
              </>
            )}
            {earlier.length > 0 && (
              <>
                <Text style={styles.sectionHeading}>Earlier</Text>
                {earlier.map(renderItem)}
              </>
            )}
          </>
        )}
      </View>

      {/* Bottom Footer Notice */}
      <Text style={styles.autoRemoveNotice}>
        Tap any notification to view details. Managed in Notification Settings.
      </Text>
    </ScrollView>
  );
}

// ═══════════════════════════════════════════════════════════════════════
// STYLES
// ═══════════════════════════════════════════════════════════════════════
const styles = StyleSheet.create({
  overlayContainer: {
    flex: 1,
    backgroundColor: '#08070B',
  },

  // Menu Overlay Styles
  menuScrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },
  menuList: {
    gap: 10,
    marginBottom: 24,
  },
  menuCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#121217',
    borderWidth: 1,
    borderColor: '#201E28',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 16,
  },
  logoutCard: {
    backgroundColor: '#1C1115',
    borderColor: '#3D1B24',
  },
  menuIcon: {
    marginRight: 14,
  },
  menuCardText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  logoutText: {
    color: '#EF4444',
  },
  legalLinksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
    marginBottom: 10,
    marginTop: 8,
  },
  legalLinkText: {
    fontSize: 12,
    color: '#7E7993',
  },
  copyrightText: {
    fontSize: 12,
    color: '#504D65',
    marginTop: 4,
  },

  // Browse By Styles
  browseScrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },
  browseHeading: {
    fontSize: 22,
    fontWeight: '700',
    color: '#FFFFFF',
    marginBottom: 16,
  },
  followingCard: {
    height: 72,
    backgroundColor: '#151322',
    borderWidth: 1,
    borderColor: '#372A5E',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginBottom: 12,
  },
  followingText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 12,
  },
  twoColCard: {
    flex: 1,
    height: 72,
    backgroundColor: '#14131A',
    borderWidth: 1,
    borderColor: '#22202C',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  gridContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  gridCard: {
    width: '31.3%',
    height: 76,
    backgroundColor: '#14131A',
    borderWidth: 1,
    borderColor: '#22202C',
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 4,
  },
  cardLabelText: {
    fontSize: 11,
    fontWeight: '500',
    color: '#FFFFFF',
    textAlign: 'center',
  },

  // Notifications Styles
  notifScrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },
  notifHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  headerTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  notifTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  headerCountBadge: {
    backgroundColor: '#FF6B2C',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
  },
  headerCountText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  headerActionGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  clearIconButton: {
    width: 36,
    height: 36,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#161420',
    borderRadius: 8,
  },
  tabsRow: {
    flexDirection: 'row',
    borderBottomWidth: 1,
    borderBottomColor: '#201E2A',
    marginBottom: 20,
  },
  tabButton: {
    paddingVertical: 10,
    paddingHorizontal: 16,
    marginRight: 12,
    borderBottomWidth: 2,
    borderBottomColor: 'transparent',
  },
  activeTabButton: {
    borderBottomColor: '#FFFFFF',
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#7E7993',
  },
  activeTabText: {
    color: '#FFFFFF',
  },
  sectionHeading: {
    fontSize: 13,
    fontWeight: '700',
    color: '#A1A1AA',
    marginBottom: 10,
    textTransform: 'uppercase',
    letterSpacing: 0.5,
  },
  notifList: {
    gap: 8,
  },
  notifItemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    paddingHorizontal: 8,
    borderBottomWidth: 1,
    borderBottomColor: '#161420',
    borderRadius: 8,
  },
  unreadNotifItemRow: {
    backgroundColor: '#120E1E',
  },
  notifThumbnail: {
    width: 44,
    height: 60,
    borderRadius: 6,
    marginRight: 12,
    backgroundColor: '#1D1A2A',
  },
  thumbnailPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  notifAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: 12,
    backgroundColor: '#1D1A2A',
  },
  notifAvatarPlaceholder: {
    width: 44,
    height: 44,
    borderRadius: 22,
    marginRight: 12,
    backgroundColor: '#FF6B2C',
    alignItems: 'center',
    justifyContent: 'center',
  },
  notifAvatarInitial: {
    fontSize: 16,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  notifTextContainer: {
    flex: 1,
    justifyContent: 'center',
    paddingRight: 6,
  },
  notifItemTitle: {
    fontSize: 13,
    fontWeight: '600',
    color: '#D4D4D8',
    lineHeight: 18,
  },
  unreadItemTitle: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  notifItemMessage: {
    fontSize: 12,
    color: '#A1A1AA',
    marginTop: 2,
    lineHeight: 16,
  },
  notifItemDate: {
    fontSize: 11,
    color: '#7E7993',
    marginTop: 4,
  },
  overlayUnreadDot: {
    width: 6,
    height: 6,
    borderRadius: 3,
    backgroundColor: '#FF6B2C',
    marginRight: 6,
  },
  deleteNotifIcon: {
    padding: 6,
  },
  emptyContainer: {
    alignItems: 'center',
    paddingVertical: 40,
    gap: 10,
  },
  emptyText: {
    fontSize: 14,
    color: '#5C5778',
  },
  autoRemoveNotice: {
    fontSize: 12,
    color: '#5C5778',
    textAlign: 'center',
    marginTop: 36,
  },
});
