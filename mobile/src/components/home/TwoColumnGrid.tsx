import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  Dimensions,
  FlatList,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Layout } from '../../constants';
import { MediaCard } from '../../types';

const { width: SCREEN_WIDTH } = Dimensions.get('window');
const GRID_GAP = 12;
const GRID_PADDING = Layout.screenPaddingH;
const CARD_WIDTH = (SCREEN_WIDTH - GRID_PADDING * 2 - GRID_GAP) / 2;
const CARD_HEIGHT = CARD_WIDTH / Layout.posterAspectRatio;

interface TwoColumnGridProps {
  data: MediaCard[];
  onPressCard: (item: MediaCard) => void;
  headerIcon?: React.ReactNode;
  headerTitle: string;
  showMediaTypeTag?: boolean; // "New Movie" / "New Show" tags
  showYearTag?: boolean;      // "Movie • 2023" tags (Editor's Pick style)
}

export function TwoColumnGrid({
  data,
  onPressCard,
  headerIcon,
  headerTitle,
  showMediaTypeTag = true,
  showYearTag = false,
}: TwoColumnGridProps) {
  const renderItem = ({ item }: { item: MediaCard }) => (
    <GridCard
      item={item}
      onPress={() => onPressCard(item)}
      showMediaTypeTag={showMediaTypeTag}
      showYearTag={showYearTag}
    />
  );

  return (
    <View style={styles.container}>
      {/* Section Header */}
      <View style={styles.header}>
        {headerIcon}
        <Text style={styles.headerTitle}>{headerTitle}</Text>
      </View>

      {/* 2-Column Grid */}
      <FlatList
        data={data}
        renderItem={renderItem}
        keyExtractor={(item) => item._id}
        numColumns={2}
        scrollEnabled={false}
        columnWrapperStyle={styles.row}
        contentContainerStyle={styles.gridContent}
      />
    </View>
  );
}

// ── Individual Grid Card ─────────────────────────────────────────

interface GridCardProps {
  item: MediaCard;
  onPress: () => void;
  showMediaTypeTag: boolean;
  showYearTag: boolean;
}

function GridCard({ item, onPress, showMediaTypeTag, showYearTag }: GridCardProps) {
  const posterUri = item.posterPath
    ? item.posterPath.startsWith('http')
      ? item.posterPath
      : `https://image.tmdb.org/t/p/w500${item.posterPath}`
    : null;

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
      onPress={onPress}
      activeOpacity={0.85}
    >
      {/* Poster with 14px rounded corners matching screenshot */}
      <View style={styles.posterWrapper}>
        {posterUri ? (
          <Image
            source={{ uri: posterUri }}
            style={styles.poster}
            resizeMode="cover"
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
}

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
    paddingHorizontal: GRID_PADDING,
    gap: GRID_GAP,
  },
  row: {
    gap: GRID_GAP,
    marginBottom: GRID_GAP,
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

