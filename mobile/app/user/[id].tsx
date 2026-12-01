import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  accountService,
  UserProfileStats,
  UserReviewItem,
} from '../../src/services/accountService';
import { UserAvatar } from '../../src/components/common/UserAvatar';
import { ProfileSkeleton } from '../../src/components/skeletons/ScreenSkeletons';
import { getTmdbImageUrl } from '../../src/utils/tmdbImages';
import { Image } from 'expo-image';
import { storage } from '../../src/utils/storage';

export default function UserProfileDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const targetUserId = String(id || '').trim();

  const [profile, setProfile] = useState<UserProfileStats | null>(null);
  const [reviews, setReviews] = useState<UserReviewItem[]>([]);
  const [isFollowing, setIsFollowing] = useState(false);
  const [isSelf, setIsSelf] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadUserProfile = useCallback(async () => {
    if (!targetUserId) {
      setError('Invalid user ID.');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError(null);
    try {
      const me = await storage.getUser();
      if (me && String(me._id) === targetUserId) {
        setIsSelf(true);
      }

      const [statsRes, revRes] = await Promise.all([
        accountService.getProfileStats(targetUserId),
        accountService.getUserReviews({ userId: targetUserId }),
      ]);

      if (statsRes.success && statsRes.user) {
        setProfile(statsRes.user);
        setIsFollowing(Boolean(statsRes.user.isFollowing));
      } else {
        setError('User not found.');
      }

      if (revRes.success) {
        setReviews(revRes.reviews || []);
      }
    } catch (err: any) {
      setError(err?.message || 'Failed to load user profile.');
    } finally {
      setLoading(false);
    }
  }, [targetUserId]);

  useEffect(() => {
    loadUserProfile();
  }, [loadUserProfile]);

  const handleFollow = async () => {
    const me = await storage.getUser();
    if (!me) {
      router.push('/(auth)/login' as any);
      return;
    }
    if (isFollowing) return;

    setIsFollowing(true);
    setProfile((prev) =>
      prev ? { ...prev, followersCount: (prev.followersCount || 0) + 1 } : prev
    );
    try {
      await accountService.toggleFollow(targetUserId);
    } catch (err: any) {
      setIsFollowing(false);
      setProfile((prev) =>
        prev ? { ...prev, followersCount: Math.max(0, (prev.followersCount || 1) - 1) } : prev
      );
      Alert.alert('Error', err?.message || 'Could not follow user.');
    }
  };

  if (loading && !profile) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
            <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Profile</Text>
          <View style={{ width: 38 }} />
        </View>
        <ProfileSkeleton variant="public" />
      </SafeAreaView>
    );
  }

  if (error || !profile) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
            <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Profile</Text>
          <View style={{ width: 38 }} />
        </View>
        <View style={styles.center}>
          <Ionicons name="person-outline" size={44} color="#6B7280" />
          <Text style={styles.errorTitle}>{error || 'User not found'}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={loadUserProfile}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const renderHeader = () => (
    <View style={styles.profileTop}>
      <View style={styles.avatarStatsRow}>
        <UserAvatar
          uri={profile.picture}
          name={profile.fullName}
          username={profile.username}
          size={80}
        />
        <View style={styles.statsRow}>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>{profile.reviewsCount ?? reviews.length}</Text>
            <Text style={styles.statLbl}>Reviews</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>{profile.publicCollectionsCount ?? 0}</Text>
            <Text style={styles.statLbl}>Collections</Text>
          </View>
          <View style={styles.statBox}>
            <Text style={styles.statNum}>{profile.followersCount ?? 0}</Text>
            <Text style={styles.statLbl}>Followers</Text>
          </View>
        </View>
      </View>

      <Text style={styles.fullName}>{profile.fullName || profile.username}</Text>
      <Text style={styles.username}>@{profile.username}</Text>
      {profile.bio ? <Text style={styles.bio}>{profile.bio}</Text> : null}

      {!isSelf ? (
        <TouchableOpacity
          style={[styles.followBtn, isFollowing && styles.followBtnActive]}
          onPress={handleFollow}
          activeOpacity={0.8}
          disabled={isFollowing}
        >
          <Ionicons
            name={isFollowing ? 'checkmark-circle' : 'person-add-outline'}
            size={16}
            color="#FFFFFF"
            style={{ marginRight: 6 }}
          />
          <Text style={styles.followBtnText}>
            {isFollowing ? 'Following' : 'Follow'}
          </Text>
        </TouchableOpacity>
      ) : null}

      <Text style={styles.sectionHeading}>Reviews ({reviews.length})</Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          @{profile.username}
        </Text>
        <View style={{ width: 38 }} />
      </View>

      <FlatList
        data={reviews}
        keyExtractor={(item) => item._id}
        ListHeaderComponent={renderHeader}
        contentContainerStyle={{ paddingBottom: 32 }}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="chatbubble-outline" size={36} color="#4B5563" />
            <Text style={styles.emptyText}>No reviews posted yet.</Text>
          </View>
        }
        renderItem={({ item }) => {
          const posterUrl = getTmdbImageUrl(item.moviePoster, 'w185');
          return (
            <TouchableOpacity
              style={styles.reviewCard}
              onPress={() =>
                router.push(`/media/${item.tmdbId}?type=${item.mediaType || 'movie'}`)
              }
              activeOpacity={0.75}
            >
              {posterUrl ? (
                <Image
                  source={{ uri: posterUrl }}
                  style={styles.reviewPoster}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                  transition={150}
                />
              ) : (
                <View style={[styles.reviewPoster, styles.posterFallback]}>
                  <Ionicons name="film-outline" size={20} color="#555" />
                </View>
              )}
              <View style={styles.reviewInfo}>
                <Text style={styles.reviewTitle} numberOfLines={1}>
                  {item.movieTitle}
                </Text>
                <Text style={styles.verdictText}>
                  {item.verdict.replace(/_/g, ' ').toUpperCase()}
                </Text>
                <Text style={styles.reviewBody} numberOfLines={3}>
                  {item.content}
                </Text>
              </View>
            </TouchableOpacity>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B0B0F' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#181822',
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#171526',
    borderWidth: 1,
    borderColor: '#28243E',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginHorizontal: 10,
  },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  errorTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', marginTop: 12 },
  retryBtn: {
    marginTop: 14,
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 18,
  },
  retryText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  profileTop: { padding: 16 },
  avatarStatsRow: { flexDirection: 'row', alignItems: 'center', gap: 18 },
  statsRow: { flex: 1, flexDirection: 'row', justifyContent: 'space-around' },
  statBox: { alignItems: 'center' },
  statNum: { color: '#FFFFFF', fontSize: 18, fontWeight: '800' },
  statLbl: { color: '#9CA3AF', fontSize: 12, marginTop: 2 },
  fullName: { color: '#FFFFFF', fontSize: 20, fontWeight: '800', marginTop: 14 },
  username: { color: '#A855F7', fontSize: 13.5, fontWeight: '600', marginTop: 2 },
  bio: { color: '#D1D5DB', fontSize: 13.5, marginTop: 10, lineHeight: 19 },
  followBtn: {
    marginTop: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#8B5CF6',
    paddingVertical: 11,
    borderRadius: 12,
  },
  followBtnActive: { backgroundColor: '#10B981' },
  followBtnText: { color: '#FFFFFF', fontSize: 14, fontWeight: '700' },
  sectionHeading: { color: '#FFFFFF', fontSize: 17, fontWeight: '800', marginTop: 24 },
  emptyBox: { alignItems: 'center', paddingVertical: 40 },
  emptyText: { color: '#888899', fontSize: 13.5, marginTop: 10 },
  reviewCard: {
    flexDirection: 'row',
    backgroundColor: '#13131A',
    marginHorizontal: 16,
    marginBottom: 12,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1F1F29',
  },
  reviewPoster: {
    width: 56,
    height: 84,
    borderRadius: 8,
    backgroundColor: '#1C192E',
  },
  posterFallback: { justifyContent: 'center', alignItems: 'center' },
  reviewInfo: { flex: 1, marginLeft: 12 },
  reviewTitle: { color: '#FFFFFF', fontSize: 15, fontWeight: '700' },
  verdictText: { color: '#A855F7', fontSize: 11, fontWeight: '700', marginTop: 3 },
  reviewBody: { color: '#D1D5DB', fontSize: 13, marginTop: 5, lineHeight: 18 },
});
