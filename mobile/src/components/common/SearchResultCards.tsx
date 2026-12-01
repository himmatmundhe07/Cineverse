import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { getTmdbImageUrl } from '../../utils/tmdbImages';
import { DEVICE_PROFILE } from '../../utils/deviceTier';
import { UserAvatar } from './UserAvatar';

// ── 1. Content Card (Movie / TV / Anime) ───────────────────────────────
interface ContentCardProps {
  item: any;
  onPress: (item: any) => void;
}

export const ContentResultCard = React.memo<ContentCardProps>(({ item, onPress }) => {
  const posterUrl = getTmdbImageUrl(item.posterPath, 'w185');
  const year = item.releaseDate ? item.releaseDate.substring(0, 4) : '';
  const isTv = item.mediaType === 'tv';
  const typeLabel = item.isAnime ? 'Anime' : isTv ? 'Show' : 'Movie';

  return (
    <TouchableOpacity
      style={styles.contentCard}
      onPress={() => onPress(item)}
      activeOpacity={0.75}
    >
      {posterUrl ? (
        <Image
          source={{ uri: posterUrl }}
          style={styles.poster}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={DEVICE_PROFILE.imageTransitionMs}
        />
      ) : (
        <View style={[styles.poster, styles.posterPlaceholder]}>
          <Ionicons name="film-outline" size={24} color="#555" />
        </View>
      )}
      <View style={styles.contentDetails}>
        <Text style={styles.contentTitle} numberOfLines={1}>
          {item.title}
        </Text>
        <View style={styles.contentMetaRow}>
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
          {item.voteAverage > 0 ? (
            <View style={styles.ratingBadge}>
              <Ionicons name="star" size={12} color="#F59E0B" />
              <Text style={styles.ratingText}>{Number(item.voteAverage).toFixed(1)}</Text>
            </View>
          ) : null}
        </View>
        {item.overview ? (
          <Text style={styles.overviewText} numberOfLines={2}>
            {item.overview}
          </Text>
        ) : (
          <Text style={styles.overviewMuted}>No synopsis available</Text>
        )}
      </View>
    </TouchableOpacity>
  );
});

// ── 2. Collection Card ─────────────────────────────────────────────────
interface CollectionCardProps {
  item: any;
  isSaved: boolean;
  onPress: (item: any) => void;
  onToggleSave: (collectionId: string) => void;
}

export const CollectionResultCard = React.memo<CollectionCardProps>(
  ({ item, isSaved, onPress, onToggleSave }) => {
    const coverUrl = getTmdbImageUrl(item.coverImageUrl, 'w342');
    const colId = String(item._id || item.id);

    return (
      <TouchableOpacity
        style={styles.collectionCard}
        onPress={() => onPress(item)}
        activeOpacity={0.75}
      >
        {coverUrl ? (
          <Image
            source={{ uri: coverUrl }}
            style={styles.collectionCover}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={DEVICE_PROFILE.imageTransitionMs}
          />
        ) : (
          <View style={styles.collectionIconBox}>
            <Ionicons name="albums" size={24} color="#A855F7" />
          </View>
        )}

        <View style={styles.collectionDetails}>
          <Text style={styles.contentTitle} numberOfLines={1}>
            {item.title}
          </Text>

          <View style={styles.creatorRow}>
            <UserAvatar
              uri={item.owner?.picture}
              name={item.owner?.fullName}
              username={item.owner?.username}
              size={18}
            />
            <Text style={styles.creatorHandle} numberOfLines={1}>
              @{item.owner?.username || 'user'}
            </Text>
          </View>

          <View style={styles.collectionStatsRow}>
            <Text style={styles.metaText}>{`${item.itemCount || 0} titles`}</Text>
            <Text style={styles.metaDot}>•</Text>
            <View style={styles.inlineIconText}>
              <Ionicons name="heart" size={11} color="#EC4899" />
              <Text style={styles.metaText}>{item.likesCount || 0}</Text>
            </View>
          </View>

          {item.description ? (
            <Text style={styles.overviewText} numberOfLines={1}>
              {item.description}
            </Text>
          ) : null}
        </View>

        <TouchableOpacity
          style={[styles.saveColBtn, isSaved && styles.saveColBtnActive]}
          onPress={() => onToggleSave(colId)}
          hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
          activeOpacity={0.7}
        >
          <Ionicons
            name={isSaved ? 'bookmark' : 'bookmark-outline'}
            size={18}
            color={isSaved ? '#A855F7' : '#9CA3AF'}
          />
        </TouchableOpacity>
      </TouchableOpacity>
    );
  }
);

// ── 3. User Card ───────────────────────────────────────────────────────
interface UserCardProps {
  item: any;
  onPress: (userId: string) => void;
}

export const UserResultCard = React.memo<UserCardProps>(({ item, onPress }) => {
  return (
    <TouchableOpacity
      style={styles.userCard}
      onPress={() => onPress(String(item._id))}
      activeOpacity={0.75}
    >
      <UserAvatar
        uri={item.picture}
        name={item.fullName}
        username={item.username}
        size={52}
      />
      <View style={styles.userDetails}>
        <Text style={styles.contentTitle} numberOfLines={1}>
          {item.fullName || item.username}
        </Text>
        <Text style={styles.userHandle}>@{item.username}</Text>
        {item.bio ? (
          <Text style={styles.userBio} numberOfLines={1}>
            {item.bio}
          </Text>
        ) : null}
        <Text style={styles.metaText}>
          {item.followersCount || 0} followers • {item.followingCount || 0} following
        </Text>
      </View>
      <Ionicons name="chevron-forward" size={18} color="#6B7280" />
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  // Content Card
  contentCard: {
    flexDirection: 'row',
    backgroundColor: '#13131A',
    borderRadius: 12,
    padding: 10,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#1F1F29',
  },
  poster: {
    width: 68,
    height: 102,
    borderRadius: 8,
    backgroundColor: '#1C1C26',
  },
  posterPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  contentDetails: {
    flex: 1,
    marginLeft: 12,
    justifyContent: 'center',
  },
  contentTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  contentMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 5,
    marginBottom: 5,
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
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  metaText: {
    color: '#9CA3AF',
    fontSize: 12,
    fontWeight: '500',
  },
  metaDot: {
    color: '#6B7280',
    fontSize: 12,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  ratingText: {
    color: '#F59E0B',
    fontSize: 12,
    fontWeight: '700',
  },
  overviewText: {
    color: '#9CA3AF',
    fontSize: 12,
    lineHeight: 16,
  },
  overviewMuted: {
    color: '#6B7280',
    fontSize: 12,
    fontStyle: 'italic',
  },

  // Collection Card
  collectionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#13131A',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#1F1F29',
  },
  collectionCover: {
    width: 60,
    height: 76,
    borderRadius: 10,
    backgroundColor: '#1E1B33',
  },
  collectionIconBox: {
    width: 60,
    height: 76,
    borderRadius: 10,
    backgroundColor: '#1E1B33',
    justifyContent: 'center',
    alignItems: 'center',
  },
  collectionDetails: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
    gap: 4,
  },
  creatorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    marginTop: 2,
  },
  creatorHandle: {
    color: '#C4B5FD',
    fontSize: 12,
    fontWeight: '600',
  },
  collectionStatsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  inlineIconText: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  saveColBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#1B182C',
    borderWidth: 1,
    borderColor: '#2A2542',
    justifyContent: 'center',
    alignItems: 'center',
  },
  saveColBtnActive: {
    borderColor: '#8B5CF6',
    backgroundColor: 'rgba(139, 92, 246, 0.16)',
  },

  // User Card
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#13131A',
    borderRadius: 12,
    padding: 12,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#1F1F29',
  },
  userDetails: {
    flex: 1,
    marginLeft: 14,
    marginRight: 8,
  },
  userHandle: {
    color: '#A855F7',
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 2,
    marginBottom: 2,
  },
  userBio: {
    color: '#9CA3AF',
    fontSize: 12,
    marginBottom: 3,
  },
});
