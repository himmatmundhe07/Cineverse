import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Dimensions,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Layout } from '../../constants';
import { MediaCard } from '../../types';
import { getTmdbImageUrl } from '../../utils/tmdbImages';
import { DEVICE_PROFILE } from '../../utils/deviceTier';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_GAP = 12;
const GRID_PADDING = Layout.screenPaddingH;
const CARD_WIDTH = Math.floor((SCREEN_WIDTH - GRID_PADDING * 2 - GRID_GAP) / 2);
const CARD_HEIGHT = Math.round(CARD_WIDTH / Layout.posterAspectRatio);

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
  return (
    <View style={styles.container}>
      {/* Section Header */}
      <View style={styles.header}>
        {headerIcon}
        <Text style={styles.headerTitle}>{headerTitle}</Text>
      </View>

      {/* 2-Column Flex Grid (avoids nested VirtualizedList overhead inside outer FlatList) */}
      <View style={styles.gridContent}>
        {data.map((item) => (
          <GridCard
            key={item._id}
            item={item}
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
  onPressCard: (item: MediaCard) => void;
  showMediaTypeTag: boolean;
  showYearTag: boolean;
}

const GridCard = React.memo(function GridCard({
  item,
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
      style={styles.card}
      onPress={() => onPressCard(item)}
      activeOpacity={0.85}
    >
      {/* Poster with 14px rounded corners matching screenshot */}
      <View style={styles.posterWrapper}>
        {posterUri ? (
          <Image
            source={{ uri: posterUri }}
            style={styles.poster}
            contentFit="cover"
            cachePolicy="memory-disk"
            recyclingKey={String(item.tmdbId)}
            transition={DEVICE_PROFILE.imageTransitionMs}
          />
        ) : (
          <View style={[styles.poster, styles.posterPlaceholder]}>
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
    justifyContent: 'space-between',
    paddingHorizontal: GRID_PADDING,
    rowGap: GRID_GAP,
  },
  card: {
    width: CARD_WIDTH,
  },
  posterWrapper: {
    borderRadius: 14,
    overflow: 'hidden',
    marginBottom: 8,
  },
  poster: {
    width: CARD_WIDTH,
    height: CARD_HEIGHT,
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

