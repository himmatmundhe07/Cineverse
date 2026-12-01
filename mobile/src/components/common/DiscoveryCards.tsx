import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { getTmdbImageUrl } from '../../utils/tmdbImages';
import { UserAvatar } from './UserAvatar';
import type { FollowingActivityItem, RankedDiscoveryItem } from '../../services/accountService';

const VERDICT_META: Record<
  string,
  { label: string; bg: string; text: string }
> = {
  perfection: { label: 'Perfection', bg: '#7C3AED', text: '#FFFFFF' },
  go_for_it: { label: 'Go For It', bg: '#10B981', text: '#FFFFFF' },
  timepass: { label: 'Timepass', bg: '#F59E0B', text: '#111827' },
  skip: { label: 'Skip', bg: '#EF4444', text: '#FFFFFF' },
};

function formatRelativeTime(isoString?: string): string {
  if (!isoString) return '';
  const diffMs = Date.now() - new Date(isoString).getTime();
  if (Number.isNaN(diffMs) || diffMs < 0) return 'Just now';
  const mins = Math.floor(diffMs / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  const weeks = Math.floor(days / 7);
  if (weeks < 5) return `${weeks}w ago`;
  return new Date(isoString).toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
  });
}

// ── 1. Following Activity Card ──────────────────────────────────────────
interface FollowingActivityCardProps {
  item: FollowingActivityItem;
  onPressItem: (item: FollowingActivityItem) => void;
  onPressActor: (actorId: string) => void;
}

export const FollowingActivityCard = React.memo<FollowingActivityCardProps>(
  ({ item, onPressItem, onPressActor }) => {
    const isReview = item.activityType === 'review';
    const posterUrl = item.posterPath
      ? item.posterPath.startsWith('http')
        ? item.posterPath
        : getTmdbImageUrl(item.posterPath, 'w185')
      : null;

    const verdictInfo = item.verdict ? VERDICT_META[item.verdict] : null;
    const actionLabel = isReview ? 'reviewed' : 'created a collection';
    const timeLabel = formatRelativeTime(item.createdAt);

    return (
      <TouchableOpacity
        style={styles.card}
        onPress={() => onPressItem(item)}
        activeOpacity={0.78}
      >
        {/* Actor header */}
        <View style={styles.actorHeader}>
          <TouchableOpacity
            style={styles.actorTouch}
            onPress={() => onPressActor(item.actor._id)}
            activeOpacity={0.75}
          >
            <UserAvatar
              uri={item.actor.picture}
              name={item.actor.fullName}
              username={item.actor.username}
              size={34}
            />
            <View style={styles.actorMeta}>
              <Text style={styles.actorLine} numberOfLines={1}>
                <Text style={styles.actorName}>
                  {item.actor.fullName || `@${item.actor.username}`}
                </Text>{' '}
                <Text style={styles.actionVerb}>{actionLabel}</Text>
              </Text>
              <Text style={styles.actorSub} numberOfLines={1}>
                @{item.actor.username} {timeLabel ? `• ${timeLabel}` : ''}
              </Text>
            </View>
          </TouchableOpacity>

          <View
            style={[
              styles.activityTypeBadge,
              isReview ? styles.reviewTypeBadge : styles.collectionTypeBadge,
            ]}
          >
            <Ionicons
              name={isReview ? 'chatbubble-ellipses-outline' : 'albums-outline'}
              size={12}
              color="#FFFFFF"
            />
            <Text style={styles.activityTypeText}>
              {isReview ? 'Review' : 'Collection'}
            </Text>
          </View>
        </View>

        {/* Body */}
        <View style={styles.activityBody}>
          {posterUrl ? (
            <Image
              source={{ uri: posterUrl }}
              style={styles.activityPoster}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={150}
            />
          ) : (
            <View style={[styles.activityPoster, styles.posterPlaceholder]}>
              <Ionicons
                name={isReview ? 'film-outline' : 'albums-outline'}
                size={22}
                color="#555"
              />
            </View>
          )}

          <View style={styles.activityContent}>
            <Text style={styles.titleText} numberOfLines={1}>
              {item.title}
              {item.seasonNumber ? ` (S${item.seasonNumber})` : ''}
            </Text>

            <View style={styles.badgesRow}>
              {isReview && verdictInfo ? (
                <View style={[styles.verdictPill, { backgroundColor: verdictInfo.bg }]}>
                  <Text style={[styles.verdictPillText, { color: verdictInfo.text }]}>
                    {verdictInfo.label}
                  </Text>
                </View>
              ) : null}

              {isReview && typeof item.rating === 'number' && item.rating > 0 ? (
                <View style={styles.ratingInline}>
                  <Ionicons name="star" size={12} color="#F59E0B" />
                  <Text style={styles.ratingInlineText}>{item.rating}/10</Text>
                </View>
              ) : null}

              {!isReview ? (
                <Text style={styles.collectionStatsText}>
                  {item.itemCount ?? 0} titles • {item.likesCount ?? 0} likes
                </Text>
              ) : null}
            </View>

            {item.isSpoiler ? (
              <View style={styles.spoilerRow}>
                <Ionicons name="warning-outline" size={13} color="#F59E0B" />
                <Text style={styles.spoilerLabel}>Contains spoilers — tap to view</Text>
              </View>
            ) : item.snippet ? (
              <Text style={styles.snippetText} numberOfLines={2}>
                {item.snippet}
              </Text>
            ) : (
              <Text style={styles.snippetMuted}>
                {isReview ? 'Rated without written review' : 'Public collection'}
              </Text>
            )}
          </View>
        </View>
      </TouchableOpacity>
    );
  }
);

// ── 2. Ranked Media Card (Monthly Ranking / Top 100) ────────────────────
interface RankedMediaCardProps {
  item: RankedDiscoveryItem;
  onPress: (item: RankedDiscoveryItem) => void;
}

export const RankedMediaCard = React.memo<RankedMediaCardProps>(
  ({ item, onPress }) => {
    const posterUrl = getTmdbImageUrl(item.posterPath, 'w185');
    const year = item.releaseDate ? item.releaseDate.substring(0, 4) : '';
    const isTv = item.mediaType === 'tv';
    const typeLabel = item.isAnime ? 'Anime' : isTv ? 'Show' : 'Movie';
    const verdictInfo = item.dominantVerdict
      ? VERDICT_META[item.dominantVerdict]
      : null;

    const isTopThree = item.rank <= 3;

    return (
      <TouchableOpacity
        style={styles.rankedCard}
        onPress={() => onPress(item)}
        activeOpacity={0.78}
      >
        <View style={[styles.rankBox, isTopThree && styles.rankBoxTop]}>
          <Text style={[styles.rankText, isTopThree && styles.rankTextTop]}>
            #{item.rank}
          </Text>
        </View>

        {posterUrl ? (
          <Image
            source={{ uri: posterUrl }}
            style={styles.poster}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={150}
          />
        ) : (
          <View style={[styles.poster, styles.posterPlaceholder]}>
            <Ionicons name="film-outline" size={22} color="#555" />
          </View>
        )}

        <View style={styles.rankedDetails}>
          <Text style={styles.titleText} numberOfLines={1}>
            {item.title}
            {item.seasonNumber ? ` (S${item.seasonNumber})` : ''}
          </Text>

          <View style={styles.metaRow}>
            <View
              style={[
                styles.typeBadge,
                isTv && styles.tvBadge,
                item.isAnime && styles.animeBadge,
              ]}
            >
              <Text style={styles.typeBadgeText}>{typeLabel}</Text>
            </View>
            {year ? <Text style={styles.metaText}>{year}</Text> : null}
            {verdictInfo ? (
              <View style={[styles.verdictPill, { backgroundColor: verdictInfo.bg }]}>
                <Text style={[styles.verdictPillText, { color: verdictInfo.text }]}>
                  {verdictInfo.label}
                </Text>
              </View>
            ) : null}
          </View>

          <View style={styles.meterRow}>
            <View style={styles.meterPill}>
              <Ionicons name="flame" size={13} color="#A78BFA" />
              <Text style={styles.meterScoreText}>{item.meterScore}% Meter</Text>
            </View>
            <Text style={styles.votesText}>
              {item.totalVotes} {item.totalVotes === 1 ? 'vote' : 'votes'}
              {item.averageRating > 0 ? ` • ${item.averageRating.toFixed(1)}/10` : ''}
            </Text>
            {item.isProvisional ? (
              <Text style={styles.provisionalText}>Provisional</Text>
            ) : null}
          </View>
        </View>
      </TouchableOpacity>
    );
  }
);

const styles = StyleSheet.create({
  // Shared
  card: {
    backgroundColor: '#13131A',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#1F1F29',
  },
  posterPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  titleText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  verdictPill: {
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 2,
  },
  verdictPillText: {
    fontSize: 11,
    fontWeight: '700',
  },

  // Following Activity
  actorHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 10,
    gap: 8,
  },
  actorTouch: {
    flexDirection: 'row',
    alignItems: 'center',
    flex: 1,
    gap: 9,
  },
  actorMeta: {
    flex: 1,
  },
  actorLine: {
    fontSize: 13,
    color: '#FFFFFF',
  },
  actorName: {
    fontWeight: '700',
    color: '#FFFFFF',
  },
  actionVerb: {
    color: '#9CA3AF',
    fontWeight: '400',
  },
  actorSub: {
    color: '#6B7280',
    fontSize: 11.5,
    marginTop: 1,
  },
  activityTypeBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 999,
  },
  reviewTypeBadge: {
    backgroundColor: '#5B21B6',
  },
  collectionTypeBadge: {
    backgroundColor: '#1D4ED8',
  },
  activityTypeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  activityBody: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  activityPoster: {
    width: 56,
    height: 84,
    borderRadius: 8,
    backgroundColor: '#1C1C26',
  },
  activityContent: {
    flex: 1,
    marginLeft: 12,
  },
  badgesRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 5,
    marginBottom: 5,
  },
  ratingInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  ratingInlineText: {
    color: '#FBBF24',
    fontSize: 12,
    fontWeight: '700',
  },
  collectionStatsText: {
    color: '#9CA3AF',
    fontSize: 12,
    fontWeight: '600',
  },
  snippetText: {
    color: '#9CA3AF',
    fontSize: 12.5,
    lineHeight: 17,
  },
  snippetMuted: {
    color: '#6B7280',
    fontSize: 12,
    fontStyle: 'italic',
  },
  spoilerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
  },
  spoilerLabel: {
    color: '#F59E0B',
    fontSize: 12,
    fontWeight: '600',
  },

  // Ranked Card
  rankedCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#13131A',
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#1F1F29',
  },
  rankBox: {
    width: 36,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 8,
  },
  rankBoxTop: {
    backgroundColor: 'rgba(167, 139, 250, 0.16)',
    borderRadius: 8,
    paddingVertical: 6,
  },
  rankText: {
    color: '#9CA3AF',
    fontSize: 14,
    fontWeight: '800',
  },
  rankTextTop: {
    color: '#A78BFA',
  },
  poster: {
    width: 62,
    height: 92,
    borderRadius: 8,
    backgroundColor: '#1C1C26',
  },
  rankedDetails: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'center',
  },
  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 5,
    marginBottom: 6,
  },
  typeBadge: {
    backgroundColor: '#8B5CF6',
    borderRadius: 4,
    paddingHorizontal: 6,
    paddingVertical: 2,
  },
  tvBadge: {
    backgroundColor: '#3B82F6',
  },
  animeBadge: {
    backgroundColor: '#EC4899',
  },
  typeBadgeText: {
    color: '#FFFFFF',
    fontSize: 10.5,
    fontWeight: '700',
  },
  metaText: {
    color: '#9CA3AF',
    fontSize: 12,
  },
  meterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  meterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1E1B2E',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  meterScoreText: {
    color: '#DDD6FE',
    fontSize: 11.5,
    fontWeight: '700',
  },
  votesText: {
    color: '#9CA3AF',
    fontSize: 11.5,
  },
  provisionalText: {
    color: '#6B7280',
    fontSize: 11,
    fontStyle: 'italic',
  },
});
