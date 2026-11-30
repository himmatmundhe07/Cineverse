import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  Modal,
  ActivityIndicator,
  FlatList,
  Alert,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import {
  accountService,
  UserProfileStats,
  UserReviewItem,
  InterestedMediaItem,
  FollowUserItem,
} from '../../services/accountService';
import { useAuth } from '../../context/AuthContext';
import { useUserActivity } from '../../context/UserActivityContext';
import { ReviewsListView } from './ReviewsListView';
import { ReviewCalendarView } from './ReviewCalendarView';

interface MyProfileViewProps {
  onBack: () => void;
  onOpenEditProfile: () => void;
}

export const MyProfileView: React.FC<MyProfileViewProps> = ({
  onBack,
  onOpenEditProfile,
}) => {
  const { user } = useAuth();
  const { reviewsVersion, profileVersion, triggerReviewsSync } = useUserActivity();

  const [stats, setStats] = useState<UserProfileStats | null>(null);
  const [reviews, setReviews] = useState<UserReviewItem[]>([]);
  const [interestedItems, setInterestedItems] = useState<InterestedMediaItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Activity Tab: 'reviews' (pen icon) | 'calendar' (calendar icon)
  const [activeTab, setActiveTab] = useState<'reviews' | 'calendar'>('reviews');

  // Calendar Month & Year State
  const now = new Date();
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [calYear, setCalYear] = useState(now.getFullYear());

  // Followers / Following Modal
  const [followModalType, setFollowModalType] = useState<'followers' | 'following' | null>(null);
  const [followList, setFollowList] = useState<FollowUserItem[]>([]);
  const [isLoadingFollows, setIsLoadingFollows] = useState(false);

  // Fetch all profile data
  const loadProfileData = useCallback(async () => {
    try {
      const [statsRes, reviewsRes, interestRes] = await Promise.all([
        accountService.getProfileStats(),
        accountService.getUserReviews(),
        accountService.getInterestedMedia(),
      ]);

      if (statsRes.success) setStats(statsRes.user);
      if (reviewsRes.success) setReviews(reviewsRes.reviews || []);
      if (interestRes.success) setInterestedItems(interestRes.items || []);
    } catch (err) {
      console.error('Failed to load profile data:', err);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfileData();
  }, [loadProfileData, reviewsVersion, profileVersion]);

  // Handle Review Delete
  const handleDeleteReview = async (reviewId: string) => {
    try {
      await accountService.deleteReview(reviewId);
      triggerReviewsSync();
      setReviews((prev) => prev.filter((r) => r._id !== reviewId));
      if (stats) {
        setStats({ ...stats, reviewsCount: Math.max(0, stats.reviewsCount - 1) });
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Could not delete review');
    }
  };

  // Open Followers/Following Modal
  const handleOpenFollows = async (type: 'followers' | 'following') => {
    setFollowModalType(type);
    setIsLoadingFollows(true);
    try {
      if (type === 'followers') {
        const res = await accountService.getFollowers();
        setFollowList(res.followers || []);
      } else {
        const res = await accountService.getFollowing();
        setFollowList(res.following || []);
      }
    } catch (err) {
      console.error('Failed to load follows:', err);
      setFollowList([]);
    } finally {
      setIsLoadingFollows(false);
    }
  };

  // Compute initials
  const initials =
    stats?.fullName?.[0]?.toUpperCase() ||
    user?.fullName?.[0]?.toUpperCase() ||
    stats?.username?.[0]?.toUpperCase() ||
    'HM';

  // Format joined date (e.g. "Joined 1 year ago" or "Joined Nov 2026")
  const joinedText = React.useMemo(() => {
    const dateStr = stats?.createdAt || user?.createdAt;
    if (!dateStr) return 'Joined Cineverse';

    const created = new Date(dateStr);
    const diffMonths = Math.floor((Date.now() - created.getTime()) / (1000 * 60 * 60 * 24 * 30));
    if (diffMonths >= 12) {
      const years = Math.floor(diffMonths / 12);
      return `Joined ${years} year${years > 1 ? 's' : ''} ago`;
    }
    if (diffMonths >= 1) {
      return `Joined ${diffMonths} month${diffMonths > 1 ? 's' : ''} ago`;
    }
    return `Joined recently`;
  }, [stats?.createdAt, user?.createdAt]);

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.7}>
          <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Image
          source={require('../../../assets/cineverse_rainbow_logo_transparent_8k.png')}
          style={styles.logo}
          resizeMode="contain"
        />
        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => router.push('/search')}
            activeOpacity={0.7}
          >
            <Ionicons name="search" size={20} color="#FFFFFF" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => router.push('/notifications')}
            activeOpacity={0.7}
          >
            <Ionicons name="notifications-outline" size={20} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
        {isLoading ? (
          <View style={styles.loadingBox}>
            <ActivityIndicator size="large" color="#FFFFFF" />
          </View>
        ) : (
          <>
            {/* ── Profile Header matching Screenshot 2 ── */}
            <View style={styles.profileHeader}>
              <View style={styles.avatarRow}>
                {/* Avatar with Initials or Photo */}
                {stats?.picture && !stats.picture.includes('dicebear') ? (
                  <Image source={{ uri: stats.picture }} style={styles.avatar} />
                ) : (
                  <View style={styles.avatar}>
                    <Text style={styles.avatarText}>{initials}</Text>
                  </View>
                )}

                {/* Stats Row: Reviews Posted & Public Collections */}
                <View style={styles.statsContainer}>
                  <View style={styles.statBox}>
                    <Text style={styles.statNumber}>{stats?.reviewsCount ?? reviews.length}</Text>
                    <Text style={styles.statLabel}>Reviews{'\n'}Posted</Text>
                  </View>
                  <View style={styles.statBox}>
                    <Text style={styles.statNumber}>{stats?.publicCollectionsCount ?? 0}</Text>
                    <Text style={styles.statLabel}>Public{'\n'}Collections</Text>
                  </View>
                </View>
              </View>

              {/* Name & Username */}
              <Text style={styles.fullName}>{stats?.fullName || user?.fullName || 'Himmat Mundhe'}</Text>
              <Text style={styles.username}>@{stats?.username || user?.username || 'demu'}</Text>

              {/* Bio if present */}
              {stats?.bio ? <Text style={styles.bioText}>{stats.bio}</Text> : null}

              {/* Followers • Following Interactive Row */}
              <View style={styles.socialRow}>
                <Ionicons name="people" size={16} color="#888899" />
                <TouchableOpacity onPress={() => handleOpenFollows('followers')}>
                  <Text style={styles.socialText}>{stats?.followersCount ?? 0} Followers</Text>
                </TouchableOpacity>
                <Text style={styles.socialDot}>•</Text>
                <TouchableOpacity onPress={() => handleOpenFollows('following')}>
                  <Text style={styles.socialText}>{stats?.followingCount ?? 0} Following</Text>
                </TouchableOpacity>
              </View>

              {/* Joined Date */}
              <View style={styles.joinedRow}>
                <Ionicons name="calendar-outline" size={15} color="#888899" />
                <Text style={styles.joinedText}>{joinedText}</Text>
              </View>

              {/* Edit Profile Full Width Button */}
              <TouchableOpacity
                style={styles.editProfileBtn}
                onPress={onOpenEditProfile}
                activeOpacity={0.8}
              >
                <Text style={styles.editProfileBtnText}>Edit Profile</Text>
              </TouchableOpacity>
            </View>

            {/* ── Interested In Section matching Screenshot 2 ── */}
            <View style={styles.interestedSection}>
              <Text style={styles.sectionTitle}>Interested In</Text>

              {interestedItems.length === 0 ? (
                <View style={styles.emptyInterestBox}>
                  <Text style={styles.emptyInterestText}>
                    No interested titles yet. Tap "Interested" on any upcoming movie or show to track it here.
                  </Text>
                </View>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.interestedRail}
                >
                  {interestedItems.map((item) => {
                    const posterUrl = item.posterPath
                      ? `https://image.tmdb.org/t/p/w200${item.posterPath}`
                      : null;
                    const dateFormatted = item.releaseDate
                      ? new Date(item.releaseDate).toLocaleDateString('en-US', {
                          day: 'numeric',
                          month: 'short',
                          year: 'numeric',
                        })
                      : 'Upcoming';

                    return (
                      <TouchableOpacity
                        key={`${item.mediaType}-${item.tmdbId}`}
                        style={styles.interestedCard}
                        onPress={() =>
                          router.push(`/media/${item.tmdbId}?type=${item.mediaType}`)
                        }
                        activeOpacity={0.75}
                      >
                        {posterUrl ? (
                          <Image
                            source={{ uri: posterUrl }}
                            style={styles.interestPoster}
                            resizeMode="cover"
                          />
                        ) : (
                          <View style={[styles.interestPoster, styles.posterFallback]}>
                            <Ionicons name="film-outline" size={20} color="#666" />
                          </View>
                        )}
                        <View style={styles.interestCardInfo}>
                          <Text style={styles.interestCardTitle} numberOfLines={1}>
                            {item.title}
                          </Text>
                          <Text style={styles.interestCardMeta} numberOfLines={1}>
                            {dateFormatted} • {item.releaseType}
                          </Text>
                        </View>
                      </TouchableOpacity>
                    );
                  })}
                </ScrollView>
              )}
            </View>

            {/* ── Activity Tabs (Reviews List vs Review Calendar) ── */}
            <View style={styles.activityTabsRow}>
              {/* Tab 1: Reviews List (Pen Icon) */}
              <TouchableOpacity
                style={[styles.activityTab, activeTab === 'reviews' && styles.activityTabActive]}
                onPress={() => setActiveTab('reviews')}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="create-outline"
                  size={24}
                  color={activeTab === 'reviews' ? '#FFFFFF' : '#666677'}
                />
              </TouchableOpacity>

              {/* Tab 2: Calendar (Calendar Icon) */}
              <TouchableOpacity
                style={[styles.activityTab, activeTab === 'calendar' && styles.activityTabActive]}
                onPress={() => setActiveTab('calendar')}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="calendar-outline"
                  size={24}
                  color={activeTab === 'calendar' ? '#FFFFFF' : '#666677'}
                />
              </TouchableOpacity>
            </View>

            {/* Tab Body */}
            {activeTab === 'reviews' ? (
              <ReviewsListView
                reviews={reviews}
                onDeleteReview={handleDeleteReview}
              />
            ) : (
              <ReviewCalendarView
                reviews={reviews}
                selectedMonth={calMonth}
                selectedYear={calYear}
                onMonthChange={setCalMonth}
                onYearChange={setCalYear}
              />
            )}
          </>
        )}
      </ScrollView>

      {/* ── Followers & Following Modal ── */}
      <Modal visible={!!followModalType} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>
                {followModalType === 'followers' ? 'Followers' : 'Following'}
              </Text>
              <TouchableOpacity onPress={() => setFollowModalType(null)}>
                <Ionicons name="close" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {isLoadingFollows ? (
              <ActivityIndicator color="#FFFFFF" style={{ padding: 40 }} />
            ) : followList.length === 0 ? (
              <View style={styles.emptyFollowBox}>
                <Ionicons name="people-outline" size={44} color="#444" />
                <Text style={styles.emptyFollowText}>
                  {followModalType === 'followers'
                    ? 'No followers yet.'
                    : "You aren't following anyone yet."}
                </Text>
              </View>
            ) : (
              <FlatList
                data={followList}
                keyExtractor={(item) => item._id}
                renderItem={({ item }) => (
                  <View style={styles.followItem}>
                    <View style={styles.followAvatar}>
                      <Text style={styles.followAvatarText}>
                        {item.fullName?.[0]?.toUpperCase() || item.username?.[0]?.toUpperCase() || 'U'}
                      </Text>
                    </View>
                    <View style={styles.followInfo}>
                      <Text style={styles.followName}>{item.fullName}</Text>
                      <Text style={styles.followHandle}>@{item.username}</Text>
                    </View>
                  </View>
                )}
                contentContainerStyle={{ paddingVertical: 8 }}
              />
            )}
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0B0F',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#161622',
  },
  backBtn: {
    padding: 4,
  },
  logo: {
    width: 120,
    height: 36,
  },
  headerRight: {
    flexDirection: 'row',
    gap: 12,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#15151F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  loadingBox: {
    paddingTop: 80,
    alignItems: 'center',
  },
  profileHeader: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 16,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 16,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: '#334155',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: '#FFFFFF',
    fontSize: 28,
    fontWeight: '700',
  },
  statsContainer: {
    flexDirection: 'row',
    gap: 36,
    marginRight: 24,
  },
  statBox: {
    alignItems: 'center',
  },
  statNumber: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    marginBottom: 4,
  },
  statLabel: {
    color: '#828299',
    fontSize: 12,
    textAlign: 'center',
    lineHeight: 15,
  },
  fullName: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 2,
  },
  username: {
    color: '#888899',
    fontSize: 14,
    marginBottom: 10,
  },
  bioText: {
    color: '#CCCCCC',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 10,
  },
  socialRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 8,
  },
  socialText: {
    color: '#A0A0B2',
    fontSize: 13,
    fontWeight: '600',
  },
  socialDot: {
    color: '#666677',
    fontSize: 12,
  },
  joinedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginBottom: 18,
  },
  joinedText: {
    color: '#888899',
    fontSize: 13,
  },
  editProfileBtn: {
    height: 44,
    backgroundColor: '#15151F',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#262638',
    alignItems: 'center',
    justifyContent: 'center',
  },
  editProfileBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  // Interested In
  interestedSection: {
    paddingTop: 10,
    paddingBottom: 16,
  },
  sectionTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    paddingHorizontal: 16,
    marginBottom: 12,
  },
  interestedRail: {
    paddingHorizontal: 16,
    gap: 12,
  },
  interestedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#13131A',
    borderRadius: 12,
    padding: 8,
    borderWidth: 1,
    borderColor: '#20202C',
    width: 240,
    gap: 10,
  },
  interestPoster: {
    width: 44,
    height: 64,
    borderRadius: 6,
    backgroundColor: '#22222E',
  },
  posterFallback: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  interestCardInfo: {
    flex: 1,
  },
  interestCardTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    marginBottom: 4,
  },
  interestCardMeta: {
    color: '#888899',
    fontSize: 11,
  },
  emptyInterestBox: {
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  emptyInterestText: {
    color: '#666677',
    fontSize: 13,
    lineHeight: 18,
  },
  // Activity Tabs
  activityTabsRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#161622',
    borderBottomWidth: 1,
    borderBottomColor: '#161622',
    marginTop: 6,
  },
  activityTab: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
  },
  activityTabActive: {
    borderBottomWidth: 2,
    borderBottomColor: '#FFFFFF',
  },
  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalBox: {
    width: '100%',
    maxHeight: '75%',
    backgroundColor: '#13131A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#242436',
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  emptyFollowBox: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyFollowText: {
    color: '#777788',
    fontSize: 14,
    marginTop: 10,
  },
  followItem: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#1C1C28',
    gap: 12,
  },
  followAvatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#2E384D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  followAvatarText: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
  },
  followInfo: {
    flex: 1,
  },
  followName: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  followHandle: {
    color: '#888899',
    fontSize: 13,
  },
});
