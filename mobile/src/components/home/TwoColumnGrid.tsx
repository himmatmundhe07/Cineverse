import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Layout } from '../../constants';
import { MediaCard } from '../../types';
import { getTmdbImageUrl } from '../../utils/tmdbImages';
import { DEVICE_PROFILE } from '../../utils/deviceTier';
import { MAX_CONTENT_WIDTH, useResponsiveLayout } from '../../utils/responsive';

const GRID_GAP = 12;
const GRID_PADDING = Layout.screenPaddingH;

interface TwoColumnGridProps {
  data: MediaCard[];
  onPressCard: (item: MediaCard) => void;
  headerIcon?: React.ReactNode;
  headerTitle: string;
  showMediaTypeTag?: boolean; // "New Movie" / "New Show" tags
  showYearTag?: boolean;      // "Movie • 2023" tags (Editor's Pick style)
}

export const TwoColumnGrid = React.memo(function TwoColumnGrid({
  data,
  onPressCard,
  headerIcon,
  headerTitle,
  showMediaTypeTag = true,
  showYearTag = false,
}: TwoColumnGridProps) {
  const { contentWidth, gridColumns } = useResponsiveLayout();
  const cardWidth = Math.floor(
    (contentWidth - GRID_PADDING * 2 - GRID_GAP * (gridColumns - 1)) / gridColumns
  );
  const cardHeight = Math.round(cardWidth / Layout.posterAspectRatio);

  return (
    <View style={styles.container}>
      {/* Section Header */}
      <View style={styles.header}>
        {headerIcon}
        <Text style={styles.headerTitle}>{headerTitle}</Text>
      </View>

      {/* Responsive Multi-Column Flex Grid (2 cols on phone, 3 on tablet, 4 on desktop) */}
      <View style={styles.gridContent}>
        {data.map((item) => (
          <GridCard
            key={item._id}
            item={item}
            cardWidth={cardWidth}
            cardHeight={cardHeight}
            onPressCard={onPressCard}
            showMediaTypeTag={showMediaTypeTag}
            showYearTag={showYearTag}
          />
        ))}
      </View>
    </View>
  );
});

// ── Individual Grid Card ─────────────────────────────────────────

interface GridCardProps {
  item: MediaCard;
  cardWidth: number;
  cardHeight: number;
  onPressCard: (item: MediaCard) => void;
  showMediaTypeTag: boolean;
  showYearTag: boolean;
}

const GridCard = React.memo(function GridCard({
  item,
  cardWidth,
  cardHeight,
  onPressCard,
  showMediaTypeTag,
  showYearTag,
}: GridCardProps) {
  const posterUri = getTmdbImageUrl(item.posterPath, 'w342');

  const getTag = () => {
    if (item.customTag) {
      return item.customTag;
    }
    if (showYearTag && item.releaseYear) {
      const type = item.mediaType === 'movie' ? 'Movie' : 'Show';
      return `${type} • ${item.releaseYear}`;
    }
    if (showMediaTypeTag) {
      return item.mediaType === 'movie' ? 'New Movie' : 'New Show';
    }
    return null;
  };

  const tag = getTag();

  return (
    <TouchableOpacity
      style={{ width: cardWidth }}
      onPress={() => onPressCard(item)}
      activeOpacity={0.85}
    >
      {/* Poster with 14px rounded corners matching screenshot */}
      <View style={styles.posterWrapper}>
        {posterUri ? (
          <Image
            source={{ uri: posterUri }}
            style={[styles.poster, { width: cardWidth, height: cardHeight }]}
            contentFit="cover"
            cachePolicy="memory-disk"
            recyclingKey={String(item.tmdbId)}
            transition={DEVICE_PROFILE.imageTransitionMs}
          />
        ) : (
          <View style={[styles.poster, styles.posterPlaceholder, { width: cardWidth, height: cardHeight }]}>
            <Ionicons name="film-outline" size={28} color="#555" />
          </View>
        )}
      </View>

      {/* Title */}
      <Text style={styles.title} numberOfLines={1}>
        {item.title}
      </Text>
      {tag && (
        <Text style={styles.tag} numberOfLines={1}>
          {tag}
        </Text>
      )}
    </TouchableOpacity>
  );
});

const styles = StyleSheet.create({
  container: {
    marginBottom: 24,
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: Layout.screenPaddingH,
    marginBottom: 14,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  gridContent: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'flex-start',
    paddingHorizontal: GRID_PADDING,
    gap: GRID_GAP,
  },
  posterWrapper: {
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 8,
  },
  poster: {
    backgroundColor: '#161324',
    borderRadius: 14,
  },
  posterPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#161324',
  },
  title: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  tag: {
    fontSize: 12,
    color: '#9CA3AF',
    marginTop: 2,
  },
});

