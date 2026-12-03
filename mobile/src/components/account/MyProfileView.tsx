import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
  ActivityIndicator,
  FlatList,
  Alert,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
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
import { UserAvatar } from '../common/UserAvatar';
import { ReviewCalendarView } from './ReviewCalendarView';
import { getTmdbImageUrl } from '../../utils/tmdbImages';
import { ProfileSkeleton } from '../skeletons/ScreenSkeletons';

interface MyProfileViewProps {
  stats?: UserProfileStats | null;
  onRefreshStats?: () => Promise<void> | void;
  onOpenSettings: () => void;
  onOpenEditProfile: () => void;
  onOpenContributions?: () => void;
}

export const MyProfileView: React.FC<MyProfileViewProps> = ({
  stats: propStats,
  onRefreshStats,
  onOpenSettings,
  onOpenEditProfile,
  onOpenContributions,
}) => {
  const { user } = useAuth();
  const { reviewsVersion, profileVersion, interestVersion, triggerReviewsSync } = useUserActivity();

  const isStatsManagedByParent = propStats !== undefined;
  const [stats, setStats] = useState<UserProfileStats | null>(propStats ?? null);
  const [reviews, setReviews] = useState<UserReviewItem[]>([]);
  const [interestedItems, setInterestedItems] = useState<InterestedMediaItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    if (propStats !== undefined) {
      setStats(propStats);
    }
  }, [propStats]);

  // Activity Tab: 'reviews' | 'calendar'
  const [activeTab, setActiveTab] = useState<'reviews' | 'calendar'>('reviews');

  // Calendar Month & Year State
  const now = new Date();
  const [calMonth, setCalMonth] = useState(now.getMonth());
  const [calYear, setCalYear] = useState(now.getFullYear());

  // Followers / Following Modal
  const [followModalType, setFollowModalType] = useState<'followers' | 'following' | null>(null);
  const [followList, setFollowList] = useState<FollowUserItem[]>([]);
  const [isLoadingFollows, setIsLoadingFollows] = useState(false);

  // Fetch all profile data (only fetches stats if parent did not pass stats prop)
  const loadProfileData = useCallback(async () => {
    try {
      const [statsRes, reviewsRes, interestRes] = await Promise.all([
        isStatsManagedByParent ? Promise.resolve(null) : accountService.getProfileStats(),
        accountService.getUserReviews(),
        accountService.getInterestedMedia(),
      ]);

      if (statsRes?.success) setStats(statsRes.user);
      if (reviewsRes.success) setReviews(reviewsRes.reviews || []);
      if (interestRes.success) setInterestedItems(interestRes.items || []);
    } catch (err) {
      console.error('Failed to load profile data:', err);
    } finally {
      setIsLoading(false);
    }
  }, [isStatsManagedByParent]);

  useEffect(() => {
    loadProfileData();
  }, [loadProfileData, reviewsVersion, profileVersion, interestVersion]);

  // Handle Review Delete
  const handleDeleteReview = async (reviewId: string) => {
    try {
      await accountService.deleteReview(reviewId);
      triggerReviewsSync();
      setReviews((prev) => prev.filter((r) => r._id !== reviewId));
      if (stats) {
        setStats({ ...stats, reviewsCount: Math.max(0, stats.reviewsCount - 1) });
      }
      onRefreshStats?.();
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

  // Format joined date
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
    return 'Joined recently';
  }, [stats?.createdAt, user?.createdAt]);

  const displayName = stats?.fullName || user?.fullName || 'Cineverse Member';
  const displayUsername = stats?.username || user?.username || 'user';
  const displayGenres = stats?.favoriteGenres || user?.favoriteGenres || [];

  return (
    <View style={styles.container}>
      {/* Top Header */}
      <View style={styles.header}>
        <Image
          source={require('../../../assets/cineverse_rainbow_logo_transparent_8k.png')}
          style={styles.logo}
          contentFit="contain"
          cachePolicy="memory-disk"
        />
        <View style={styles.headerRight}>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => router.push('/search')}
            activeOpacity={0.7}
          >
            <Ionicons name="search" size={19} color="#FFFFFF" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => router.push('/notifications')}
            activeOpacity={0.7}
          >
            <Ionicons name="notifications-outline" size={19} color="#FFFFFF" />
          </TouchableOpacity>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={onOpenSettings}
            activeOpacity={0.7}
          >
            <Ionicons name="settings-outline" size={19} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      {isLoading && !stats && reviews.length === 0 ? (
        <ProfileSkeleton variant="self" />
      ) : (
        <ScrollView contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <>
            {/* ── Ambient Gradient + Profile Hero Card ── */}
            <LinearGradient
              colors={['#211138', '#0F0C1B', '#0B0B0F']}
              locations={[0, 0.55, 1]}
              style={styles.heroGradient}
            >
              {/* Avatar + Stats Grid */}
              <View style={styles.avatarRow}>
                {/* Tappable Avatar with Camera Edit Badge */}
                <TouchableOpacity
                  style={styles.avatarRing}
                  onPress={onOpenEditProfile}
                  activeOpacity={0.85}
                >
                  <UserAvatar
                    uri={stats?.picture ?? user?.picture}
                    name={displayName}
                    username={displayUsername}
                    size={86}
                  />
                  <View style={styles.avatarEditBadge}>
                    <Ionicons name="camera" size={13} color="#FFFFFF" />
                  </View>
                </TouchableOpacity>

                {/* Stats Cards Row */}
                <View style={styles.statsContainer}>
                  <View style={styles.statBox}>
                    <Text style={styles.statNumber}>{stats?.reviewsCount ?? reviews.length}</Text>
                    <Text style={styles.statLabel}>Reviews</Text>
                  </View>
                  <View style={styles.statDivider} />
                  <View style={styles.statBox}>
                    <Text style={styles.statNumber}>{stats?.publicCollectionsCount ?? 0}</Text>
                    <Text style={styles.statLabel}>Collections</Text>
                  </View>
                  <View style={styles.statDivider} />
                  <TouchableOpacity
                    style={styles.statBox}
                    onPress={() => handleOpenFollows('followers')}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.statNumber}>{stats?.followersCount ?? 0}</Text>
                    <Text style={styles.statLabel}>Followers</Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* Name, Username & Bio */}
              <View style={styles.identityBlock}>
                <Text style={styles.fullName}>{displayName}</Text>
                <View style={styles.handleJoinedRow}>
                  <View style={styles.usernamePill}>
                    <Text style={styles.username}>@{displayUsername}</Text>
                  </View>
                  <TouchableOpacity
                    onPress={() => handleOpenFollows('following')}
                    style={styles.followingInlineBtn}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.followingInlineText}>
                      {stats?.followingCount ?? 0} Following
                    </Text>
                  </TouchableOpacity>
                </View>

                {stats?.bio ? (
                  <Text style={styles.bioText}>{stats.bio}</Text>
                ) : (
                  <TouchableOpacity onPress={onOpenEditProfile} activeOpacity={0.7}>
                    <Text style={styles.bioPlaceholder}>+ Add a short bio about your taste in cinema</Text>
                  </TouchableOpacity>
                )}

                {/* Favorite Genres Chips */}
                {displayGenres.length > 0 ? (
                  <View style={styles.genresRow}>
                    {displayGenres.map((g, i) => (
                      <View key={`${g}:${i}`} style={styles.genrePill}>
                        <Text style={styles.genrePillText}>{g}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}

                {/* Joined Info */}
                <View style={styles.joinedRow}>
                  <Ionicons name="calendar-outline" size={14} color="#8E8A9F" />
                  <Text style={styles.joinedText}>{joinedText}</Text>
                  {stats?.age ? (
                    <>
                      <Text style={styles.metaDot}>•</Text>
                      <Text style={styles.joinedText}>{stats.age} yrs</Text>
                    </>
                  ) : null}
                </View>
              </View>

              {/* Primary Action Row: Edit Profile + Contributions / Settings */}
              <View style={styles.actionsRow}>
                <TouchableOpacity
                  style={styles.editProfileBtn}
                  onPress={onOpenEditProfile}
                  activeOpacity={0.8}
                >
                  <Ionicons name="create-outline" size={16} color="#FFFFFF" />
                  <Text style={styles.editProfileBtnText}>Edit Profile</Text>
                </TouchableOpacity>

                {onOpenContributions ? (
                  <TouchableOpacity
                    style={styles.secondaryActionBtn}
                    onPress={onOpenContributions}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="add-circle-outline" size={16} color="#C4B5FD" />
                    <Text style={styles.secondaryActionText}>Contributions</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </LinearGradient>

            {/* ── Interested In Section ── */}
            <View style={styles.interestedSection}>
              <Text style={styles.sectionTitle}>Interested In</Text>

              {interestedItems.length === 0 ? (
                <View style={styles.emptyInterestBox}>
                  <Ionicons name="flame-outline" size={20} color="#FF6B2C" style={{ marginRight: 8 }} />
                  <Text style={styles.emptyInterestText}>
                    Tap "I'm Interested" on upcoming movies or shows to track them here.
                  </Text>
                </View>
              ) : (
                <ScrollView
                  horizontal
                  showsHorizontalScrollIndicator={false}
                  contentContainerStyle={styles.interestedRail}
                >
                  {interestedItems.map((item) => {
                    const posterUrl = getTmdbImageUrl(item.posterPath, 'w185');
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
                            contentFit="cover"
                            cachePolicy="memory-disk"
                            transition={150}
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
              <TouchableOpacity
                style={[styles.activityTab, activeTab === 'reviews' && styles.activityTabActive]}
                onPress={() => setActiveTab('reviews')}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="create-outline"
                  size={20}
                  color={activeTab === 'reviews' ? '#FFFFFF' : '#6B7280'}
                />
                <Text
                  style={[
                    styles.activityTabText,
                    activeTab === 'reviews' && styles.activityTabTextActive,
                  ]}
                >
                  Reviews
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.activityTab, activeTab === 'calendar' && styles.activityTabActive]}
                onPress={() => setActiveTab('calendar')}
                activeOpacity={0.7}
              >
                <Ionicons
                  name="calendar-outline"
                  size={20}
                  color={activeTab === 'calendar' ? '#FFFFFF' : '#6B7280'}
                />
                <Text
                  style={[
                    styles.activityTabText,
                    activeTab === 'calendar' && styles.activityTabTextActive,
                  ]}
                >
                  Calendar
                </Text>
              </TouchableOpacity>
            </View>

            {/* Active Activity Content */}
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
        </ScrollView>
      )}

      {/* Followers / Following Modal */}
      <Modal
        visible={!!followModalType}
        transparent
        animationType="slide"
        onRequestClose={() => setFollowModalType(null)}
      >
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
              <ActivityIndicator size="large" color="#A855F7" style={{ marginVertical: 40 }} />
            ) : followList.length === 0 ? (
              <View style={styles.emptyFollowBox}>
                <Ionicons name="people-outline" size={40} color="#444455" />
                <Text style={styles.emptyFollowText}>
                  {followModalType === 'followers'
                    ? 'No followers yet'
                    : 'Not following anyone yet'}
                </Text>
              </View>
            ) : (
              <FlatList
                data={followList}
                keyExtractor={(item) => item._id}
                renderItem={({ item }) => (
                  <TouchableOpacity
                    style={styles.followItem}
                    onPress={() => {
                      setFollowModalType(null);
                      router.push(`/user/${item._id}` as any);
                    }}
                    activeOpacity={0.75}
                  >
                    <UserAvatar
                      uri={item.picture}
                      name={item.fullName}
                      username={item.username}
                      size={40}
                    />
                    <View style={styles.followInfo}>
                      <Text style={styles.followName}>{item.fullName}</Text>
                      <Text style={styles.followHandle}>@{item.username}</Text>
                    </View>
                  </TouchableOpacity>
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
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: '#171526',
    backgroundColor: '#0B0B0F',
  },
  logo: {
    width: 122,
    height: 34,
  },
  headerRight: {
    flexDirection: 'row',
    gap: 10,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#161423',
    borderWidth: 1,
    borderColor: '#25213B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: {
    paddingBottom: 40,
  },
  loadingBox: {
    paddingTop: 90,
    alignItems: 'center',
  },
  heroGradient: {
    paddingHorizontal: 16,
    paddingTop: 20,
    paddingBottom: 18,
  },
  avatarRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 18,
    marginBottom: 16,
  },
  avatarRing: {
    position: 'relative',
    padding: 3,
    borderRadius: 49,
    borderWidth: 2,
    borderColor: 'rgba(139, 92, 246, 0.55)',
  },
  avatarEditBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: '#8B5CF6',
    borderWidth: 2,
    borderColor: '#0F0C1B',
    alignItems: 'center',
    justifyContent: 'center',
  },
  statsContainer: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-around',
    backgroundColor: 'rgba(20, 17, 36, 0.72)',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#26213F',
    paddingVertical: 12,
    paddingHorizontal: 8,
  },
  statBox: {
    alignItems: 'center',
    flex: 1,
  },
  statDivider: {
    width: 1,
    height: 28,
    backgroundColor: '#27223D',
  },
  statNumber: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  statLabel: {
    color: '#9CA3AF',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },
  identityBlock: {
    marginBottom: 16,
  },
  fullName: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    letterSpacing: 0.2,
  },
  handleJoinedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 6,
  },
  usernamePill: {
    backgroundColor: 'rgba(139, 92, 246, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(139, 92, 246, 0.35)',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 12,
  },
  username: {
    color: '#C4B5FD',
    fontSize: 12.5,
    fontWeight: '700',
  },
  followingInlineBtn: {
    paddingVertical: 3,
  },
  followingInlineText: {
    color: '#9CA3AF',
    fontSize: 12.5,
    fontWeight: '600',
  },
  bioText: {
    color: '#E5E7EB',
    fontSize: 13.5,
    lineHeight: 19,
    marginTop: 10,
  },
  bioPlaceholder: {
    color: '#8B5CF6',
    fontSize: 13,
    fontWeight: '600',
    marginTop: 10,
  },
  genresRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 10,
  },
  genrePill: {
    backgroundColor: '#19152B',
    borderWidth: 1,
    borderColor: '#2D274A',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  genrePillText: {
    color: '#D1D5DB',
    fontSize: 11,
    fontWeight: '600',
  },
  joinedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 10,
  },
  joinedText: {
    color: '#8E8A9F',
    fontSize: 12.5,
  },
  metaDot: {
    color: '#6B7280',
    fontSize: 12,
  },
  actionsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  editProfileBtn: {
    flex: 1.2,
    height: 44,
    flexDirection: 'row',
    gap: 7,
    backgroundColor: '#8B5CF6',
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  editProfileBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  secondaryActionBtn: {
    flex: 1,
    height: 44,
    flexDirection: 'row',
    gap: 6,
    backgroundColor: '#161326',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2B2545',
    alignItems: 'center',
    justifyContent: 'center',
  },
  secondaryActionText: {
    color: '#C4B5FD',
    fontSize: 13.5,
    fontWeight: '700',
  },

  // Interested In
  interestedSection: {
    paddingTop: 8,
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
    width: 244,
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
    marginHorizontal: 16,
    backgroundColor: '#12101D',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#221E36',
    paddingHorizontal: 14,
    paddingVertical: 12,
    flexDirection: 'row',
    alignItems: 'center',
  },
  emptyInterestText: {
    flex: 1,
    color: '#8E8A9F',
    fontSize: 12.5,
    lineHeight: 17,
  },

  // Activity Tabs
  activityTabsRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#181626',
    borderBottomWidth: 1,
    borderBottomColor: '#181626',
    marginTop: 4,
  },
  activityTab: {
    flex: 1,
    flexDirection: 'row',
    gap: 7,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
  },
  activityTabActive: {
    borderBottomWidth: 2,
    borderBottomColor: '#8B5CF6',
  },
  activityTabText: {
    color: '#6B7280',
    fontSize: 13.5,
    fontWeight: '600',
  },
  activityTabTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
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
    fontSize: 12,
  },
});
