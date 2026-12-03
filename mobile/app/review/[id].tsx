import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  TextInput,
  Alert,
} from 'react-native';
import { Image } from 'expo-image';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../src/api/client';
import { useAuth } from '../../src/context/AuthContext';
import { getTmdbImageUrl } from '../../src/utils/tmdbImages';
import { DEVICE_PROFILE } from '../../src/utils/deviceTier';
import { ReviewDetailSkeleton } from '../../src/components/skeletons/ScreenSkeletons';

interface CommentItem {
  _id: string;
  user: {
    _id: string;
    fullName: string;
    username: string;
    picture?: string;
  };
  content: string;
  createdAt: string;
}

interface ReviewDetails {
  _id: string;
  user: {
    _id: string;
    fullName: string;
    username: string;
    picture?: string;
  };
  tmdbId: number;
  mediaType: string;
  movieTitle: string;
  moviePoster?: string;
  rating: number;
  content: string;
  likes: string[];
  commentsCount: number;
  createdAt: string;
}

export default function ReviewDetailScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();
  const insets = useSafeAreaInsets();

  const [review, setReview] = useState<ReviewDetails | null>(null);
  const [comments, setComments] = useState<CommentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [commentText, setCommentText] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [liked, setLiked] = useState(false);
  const [likesCount, setLikesCount] = useState(0);

  const currentUserId = user ? String((user as any)._id || (user as any).id || '') : '';

  useEffect(() => {
    let cancelled = false;
    async function loadReview() {
      if (!id) return;
      try {
        setLoading(true);
        const res = await api.get<{
          success: boolean;
          review: ReviewDetails;
          comments: CommentItem[];
        }>(`/social/reviews/${id}`);
        if (cancelled) return;
        setReview(res.review);
        setComments(res.comments || []);
        setLikesCount(res.review.likes?.length || 0);
      } catch (err: any) {
        console.warn('Failed loading review:', err.message);
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    loadReview();
    return () => {
      cancelled = true;
    };
  }, [id]);

  useEffect(() => {
    if (!currentUserId || !Array.isArray(review?.likes)) {
      setLiked(false);
      return;
    }
    setLiked(
      review.likes.some((u: any) => String(u?._id || u) === currentUserId)
    );
  }, [review, currentUserId]);

  const handleLike = async () => {
    if (!review) return;
    if (!user) {
      router.push('/(auth)/login' as any);
      return;
    }

    const prevLiked = liked;
    const prevCount = likesCount;
    const nextLiked = !prevLiked;

    setLiked(nextLiked);
    setLikesCount(Math.max(0, prevCount + (nextLiked ? 1 : -1)));

    try {
      const res = await api.post<{ success: boolean; isLiked?: boolean; likesCount?: number }>(
        `/social/reviews/${review._id}/like`
      );
      if (res?.success) {
        if (typeof res.isLiked === 'boolean') setLiked(res.isLiked);
        if (typeof res.likesCount === 'number') setLikesCount(res.likesCount);
      }
    } catch {
      setLiked(prevLiked);
      setLikesCount(prevCount);
    }
  };

  const handleSendComment = async () => {
    if (!commentText.trim() || !review || submitting) return;
    try {
      setSubmitting(true);
      const res = await api.post<{ success: boolean; comment: CommentItem }>(
        `/social/reviews/${review._id}/comments`,
        { content: commentText.trim() }
      );
      if (res.comment) {
        setComments((prev) => [...prev, res.comment]);
        setCommentText('');
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to post comment');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header Bar */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          activeOpacity={0.7}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Review Details</Text>
        <View style={{ width: 36 }} />
      </View>

      {loading && !review ? (
        <ReviewDetailSkeleton />
      ) : !review ? (
        <View style={styles.centerContainer}>
          <Ionicons name="alert-circle-outline" size={44} color="#EF4444" />
          <Text style={styles.emptyTitle}>Review Not Found</Text>
          <TouchableOpacity style={styles.backBtn} onPress={() => router.back()}>
            <Text style={styles.backBtnText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          {/* Movie Header Card */}
          <TouchableOpacity
            style={styles.movieHeaderCard}
            activeOpacity={0.8}
            onPress={() =>
              router.push({
                pathname: '/media/[id]',
                params: {
                  id: String(review.tmdbId),
                  tmdbId: String(review.tmdbId),
                  type: review.mediaType || 'movie',
                },
              })
            }
          >
            {(() => {
              const posterUrl = getTmdbImageUrl(review.moviePoster, 'w185');
              return posterUrl ? (
                <Image
                  source={{ uri: posterUrl }}
                  style={styles.moviePoster}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                  transition={DEVICE_PROFILE.imageTransitionMs}
                  recyclingKey={`review-poster-${review.tmdbId}`}
                />
              ) : null;
            })()}
            <View style={styles.movieInfo}>
              <Text style={styles.movieTitle}>{review.movieTitle}</Text>
              <View style={styles.ratingBadge}>
                <Ionicons name="star" size={13} color="#F59E0B" />
                <Text style={styles.ratingText}>{review.rating}/10</Text>
              </View>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#71717A" />
          </TouchableOpacity>

          {/* Author Row */}
          <View style={styles.authorRow}>
            <View style={styles.authorAvatar}>
              <Text style={styles.authorInitial}>
                {review.user?.fullName?.[0]?.toUpperCase() || 'U'}
              </Text>
            </View>
            <View>
              <Text style={styles.authorName}>{review.user?.fullName || 'User'}</Text>
              <Text style={styles.authorUsername}>@{review.user?.username || 'user'}</Text>
            </View>
          </View>

          {/* Review Text */}
          <Text style={styles.reviewContent}>{review.content}</Text>

          {/* Like & Comments Stat Bar */}
          <View style={styles.statsBar}>
            <TouchableOpacity
              style={[styles.likeButton, liked && styles.likeButtonActive]}
              activeOpacity={0.7}
              onPress={handleLike}
            >
              <Ionicons
                name={liked ? 'heart' : 'heart-outline'}
                size={18}
                color={liked ? '#EF4444' : '#A1A1AA'}
              />
              <Text style={[styles.likeText, liked && styles.likeTextActive]}>
                {likesCount} Likes
              </Text>
            </TouchableOpacity>

            <View style={styles.commentCount}>
              <Ionicons name="chatbubble-outline" size={16} color="#A1A1AA" />
              <Text style={styles.commentCountText}>{comments.length} Comments</Text>
            </View>
          </View>

          {/* Comments List */}
          <Text style={styles.commentsHeading}>Comments</Text>
          {comments.length === 0 ? (
            <Text style={styles.noCommentsText}>No comments yet. Be the first to share your thoughts!</Text>
          ) : (
            comments.map((c) => (
              <View key={c._id} style={styles.commentCard}>
                <View style={styles.commentHeader}>
                  <Text style={styles.commentAuthor}>{c.user?.fullName || c.user?.username}</Text>
                  <Text style={styles.commentDate}>
                    {new Date(c.createdAt).toLocaleDateString()}
                  </Text>
                </View>
                <Text style={styles.commentBody}>{c.content}</Text>
              </View>
            ))
          )}

          <View style={{ height: 100 }} />
        </ScrollView>
      )}

      {/* Comment Input Bar */}
      {review && (
        <View style={[styles.inputBar, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          <TextInput
            style={styles.input}
            placeholder="Write a comment..."
            placeholderTextColor="#71717A"
            value={commentText}
            onChangeText={setCommentText}
          />
          <TouchableOpacity
            style={[styles.sendBtn, !commentText.trim() && styles.sendBtnDisabled]}
            disabled={!commentText.trim() || submitting}
            onPress={handleSendComment}
          >
            <Ionicons name="send" size={16} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#07050E' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1A1627',
  },
  backButton: { padding: 6 },
  headerTitle: { fontSize: 18, fontWeight: '700', color: '#FFFFFF' },
  scroll: { flex: 1 },
  scrollContent: { padding: 16 },
  movieHeaderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F0C1B',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#1D1730',
    marginBottom: 16,
  },
  moviePoster: { width: 44, height: 64, borderRadius: 6, marginRight: 12 },
  movieInfo: { flex: 1 },
  movieTitle: { fontSize: 16, fontWeight: '700', color: '#FFFFFF', marginBottom: 4 },
  ratingBadge: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  ratingText: { fontSize: 13, fontWeight: '600', color: '#F59E0B' },
  authorRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 12, gap: 10 },
  authorAvatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#8B5CF6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  authorInitial: { color: '#FFFFFF', fontWeight: '700', fontSize: 16 },
  authorName: { fontSize: 15, fontWeight: '600', color: '#FFFFFF' },
  authorUsername: { fontSize: 12, color: '#71717A' },
  reviewContent: { fontSize: 15, color: '#E4E4E7', lineHeight: 22, marginBottom: 16 },
  statsBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 12,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#1A1627',
    marginBottom: 16,
  },
  likeButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: '#120E1E',
  },
  likeButtonActive: { backgroundColor: '#2E121E' },
  likeText: { fontSize: 13, color: '#A1A1AA', fontWeight: '600' },
  likeTextActive: { color: '#EF4444' },
  commentCount: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  commentCountText: { fontSize: 13, color: '#A1A1AA' },
  commentsHeading: {
    fontSize: 14,
    fontWeight: '700',
    color: '#71717A',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 10,
  },
  noCommentsText: { fontSize: 13, color: '#71717A', fontStyle: 'italic', marginVertical: 8 },
  commentCard: {
    backgroundColor: '#0F0C1B',
    borderRadius: 10,
    padding: 12,
    borderWidth: 1,
    borderColor: '#1D1730',
    marginBottom: 8,
  },
  commentHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 4,
  },
  commentAuthor: { fontSize: 13, fontWeight: '600', color: '#FFFFFF' },
  commentDate: { fontSize: 11, color: '#71717A' },
  commentBody: { fontSize: 13, color: '#D4D4D8', lineHeight: 18 },
  inputBar: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    backgroundColor: '#0B0817',
    borderTopWidth: 1,
    borderTopColor: '#1A1627',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 10,
    gap: 10,
  },
  input: {
    flex: 1,
    backgroundColor: '#151026',
    borderRadius: 20,
    paddingHorizontal: 16,
    paddingVertical: 10,
    fontSize: 14,
    color: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#261C3D',
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: '#8B5CF6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendBtnDisabled: { opacity: 0.5 },
  centerContainer: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { fontSize: 14, color: '#A1A1AA' },
  emptyTitle: { fontSize: 18, fontWeight: '700', color: '#FFFFFF' },
  backBtn: { backgroundColor: '#8B5CF6', paddingHorizontal: 18, paddingVertical: 8, borderRadius: 8 },
  backBtnText: { color: '#FFFFFF', fontWeight: '600' },
});
