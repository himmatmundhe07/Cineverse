import React, { useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Layout } from '../../constants';
import { MediaCard } from '../../types';
import { formatInterestedCount } from '../../utils/formatters';
import { getTmdbImageUrl } from '../../utils/tmdbImages';
import { DEVICE_PROFILE } from '../../utils/deviceTier';
import { MAX_CONTENT_WIDTH, useResponsiveLayout } from '../../utils/responsive';

const PHONE_CARD_WIDTH = 120;
const TABLET_CARD_WIDTH = 148;

interface HorizontalPosterRailProps {
  data: MediaCard[];
  onPressCard: (item: MediaCard) => void;
  headerIcon?: React.ReactNode;
  headerTitle: string;
  showHypeCount?: boolean;
  showRating?: boolean;
  rightAction?: React.ReactNode;
}

const PosterRailCard = React.memo(function PosterRailCard({
  item,
  cardWidth,
  cardHeight,
  onPressCard,
  showHypeCount,
  showRating,
}: {
  item: MediaCard;
  cardWidth: number;
  cardHeight: number;
  onPressCard: (item: MediaCard) => void;
  showHypeCount: boolean;
  showRating: boolean;
}) {
  const posterUri = getTmdbImageUrl(item.posterPath, 'w342');

  return (
    <TouchableOpacity
      style={{ width: cardWidth }}
      onPress={() => onPressCard(item)}
      activeOpacity={0.85}
    >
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
            <Ionicons name="film-outline" size={24} color="#666" />
          </View>
        )}

        {/* Industry tag badge */}
        {item.industry && (
          <View style={styles.industryBadge}>
            <Text style={styles.industryBadgeText}>
              {getIndustryShort(item.industry)}
            </Text>
          </View>
        )}
      </View>

      <Text style={styles.title} numberOfLines={2}>
        {item.title}
      </Text>

      {showHypeCount && item.communityStats?.interestedCount > 0 && (
        <View style={styles.statRow}>
          <Ionicons name="flame" size={12} color="#FF6B2C" />
          <Text style={styles.hypeText}>
            {formatInterestedCount(item.communityStats.interestedCount)}
          </Text>
        </View>
      )}

      {showRating && item.communityStats?.averageStars > 0 && (
        <View style={styles.statRow}>
          <Ionicons name="star" size={11} color="#F59E0B" />
          <Text style={styles.ratingText}>
            {item.communityStats.averageStars.toFixed(1)}
          </Text>
        </View>
      )}
    </TouchableOpacity>
  );
});

export const HorizontalPosterRail = React.memo(function HorizontalPosterRail({
  data,
  onPressCard,
  headerIcon,
  headerTitle,
  showHypeCount = false,
  showRating = false,
  rightAction,
}: HorizontalPosterRailProps) {
  const { isTablet } = useResponsiveLayout();
  const cardWidth = isTablet ? TABLET_CARD_WIDTH : PHONE_CARD_WIDTH;
  const cardHeight = Math.round(cardWidth / Layout.posterAspectRatio);

  const renderItem = useCallback(
    ({ item }: { item: MediaCard }) => (
      <PosterRailCard
        item={item}
        cardWidth={cardWidth}
        cardHeight={cardHeight}
        onPressCard={onPressCard}
        showHypeCount={showHypeCount}
        showRating={showRating}
      />
    ),
    [cardWidth, cardHeight, onPressCard, showHypeCount, showRating]
  );

  const keyExtractor = useCallback((item: MediaCard) => item._id, []);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          {headerIcon}
          <Text style={styles.headerTitle}>{headerTitle}</Text>
        </View>
        {rightAction}
      </View>

      {data.length === 0 ? (
        // Empty state: exactly 4 empty movie slots matching user requirement
        <View style={styles.emptyRow}>
          {[1, 2, 3, 4].map((slot) => (
            <View key={slot} style={{ width: cardWidth }}>
              <View style={[styles.emptySlotPoster, { width: cardWidth, height: cardHeight }]}>
                <Ionicons name="film-outline" size={24} color="#45415C" />
                <Text style={styles.emptySlotText}>Slot {slot}</Text>
              </View>
              <View style={styles.emptySlotBar} />
            </View>
          ))}
        </View>
      ) : (
        <FlatList
          data={data}
          renderItem={renderItem}
          keyExtractor={keyExtractor}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          initialNumToRender={4}
          maxToRenderPerBatch={4}
          windowSize={DEVICE_PROFILE.listWindowSize}
        />
      )}
    </View>
  );
});

function getIndustryShort(industry: string): string {
  const map: Record<string, string> = {
    Bollywood: 'HI',
    Tollywood: 'TE',
    Kollywood: 'TA',
    Mollywood: 'ML',
    Sandalwood: 'KN',
    Marathi: 'MR',
    Bengali: 'BN',
    Hollywood: 'EN',
    Korean: 'KO',
    Japanese: 'JA',
  };
  return map[industry] || 'IN';
}

const styles = StyleSheet.create({
  container: {
    marginBottom: Layout.spacing.xl,
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Layout.screenPaddingH,
    marginBottom: Layout.spacing.md,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  listContent: {
    paddingHorizontal: Layout.screenPaddingH,
    gap: Layout.spacing.md,
  },
  posterWrapper: {
    borderRadius: Layout.radius.lg,
    overflow: 'hidden',
    marginBottom: Layout.spacing.sm,
    position: 'relative',
  },
  poster: {
    backgroundColor: '#161324',
  },
  posterPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#161324',
  },
  industryBadge: {
    position: 'absolute',
    top: 6,
    left: 6,
    backgroundColor: 'rgba(0,0,0,0.65)',
    borderRadius: Layout.radius.sm,
    paddingHorizontal: 5,
    paddingVertical: 2,
  },
  industryBadgeText: {
    fontSize: 10,
    color: '#FFFFFF',
    fontWeight: '700',
  },
  title: {
    fontSize: 13,
    fontWeight: '600',
    color: '#FFFFFF',
    lineHeight: 17,
  },
  statRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  hypeText: {
    fontSize: 11,
    color: '#FF6B2C',
    fontWeight: '600',
  },
  ratingText: {
    fontSize: 11,
    color: '#F59E0B',
    fontWeight: '600',
  },

  // ── 4 Empty Slots Styling ──────────────────────────────────────
  emptyRow: {
    flexDirection: 'row',
    paddingHorizontal: Layout.screenPaddingH,
    gap: Layout.spacing.md,
  },
  emptySlotPoster: {
    backgroundColor: '#100D1C',
    borderRadius: Layout.radius.lg,
    borderWidth: 1,
    borderColor: '#231E38',
    borderStyle: 'dashed',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
    marginBottom: Layout.spacing.sm,
  },
  emptySlotText: {
    fontSize: 11,
    color: '#5C5778',
    fontWeight: '600',
  },
  emptySlotBar: {
    height: 10,
    width: '70%',
    backgroundColor: '#181429',
    borderRadius: 4,
  },
});

