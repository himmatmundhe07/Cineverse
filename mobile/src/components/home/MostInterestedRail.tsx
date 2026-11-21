import React, { useCallback, useState } from 'react';
import {
  FlatList,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Layout } from '../../constants';
import { MediaCard } from '../../types';
import { formatInterestedCount } from '../../utils/formatters';

interface MostInterestedRailProps {
  data: MediaCard[];
  onPressCard: (item: MediaCard) => void;
  onLongPressCard?: (item: MediaCard) => void;
  timeFilter?: string;
  onChangeTimeFilter?: (filter: string) => void;
}

const TIME_FILTER_OPTIONS = [
  { id: 'this_week', label: 'This Week' },
  { id: 'this_month', label: 'This Month' },
  { id: 'this_quarter', label: 'This Quarter' },
  { id: 'this_year', label: 'This Year' },
  { id: 'all_time', label: 'All Time' },
];

export function MostInterestedRail({
  data,
  onPressCard,
  onLongPressCard,
  timeFilter: externalFilter,
  onChangeTimeFilter,
}: MostInterestedRailProps) {
  const [internalFilter, setInternalFilter] = useState('all_time');
  const [isDropdownVisible, setIsDropdownVisible] = useState(false);

  const activeFilterId = externalFilter || internalFilter;
  const activeLabel = TIME_FILTER_OPTIONS.find((o) => o.id === activeFilterId)?.label || 'All Time';

  const handleSelectFilter = (id: string) => {
    setInternalFilter(id);
    onChangeTimeFilter?.(id);
    setIsDropdownVisible(false);
  };

  const renderItem = useCallback(
    ({ item, index }: { item: MediaCard; index: number }) => (
      <HypeCard
        item={item}
        rank={index + 1}
        onPress={() => onPressCard(item)}
        onLongPress={() => onLongPressCard?.(item)}
      />
    ),
    [onPressCard, onLongPressCard]
  );

  return (
    <View style={styles.container}>
      {/* Section Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Image
            source={require('../../../assets/image.png')}
            style={styles.headerFireIcon}
            resizeMode="contain"
          />
          <Text style={styles.headerTitle}>Most Interested</Text>
        </View>

        {/* In-place Dropdown Anchor */}
        <View style={styles.dropdownAnchor}>
          <TouchableOpacity
            style={styles.filterPill}
            onPress={() => setIsDropdownVisible((prev) => !prev)}
            activeOpacity={0.7}
          >
            <Text style={styles.filterPillText}>{activeLabel}</Text>
            <Ionicons
              name={isDropdownVisible ? 'chevron-up' : 'chevron-down'}
              size={12}
              color="#D1D5DB"
              style={{ marginLeft: 4 }}
            />
          </TouchableOpacity>

          {/* Simple Dropdown Menu Right At Its Place */}
          {isDropdownVisible && (
            <View style={styles.inlineDropdownMenu}>
              {TIME_FILTER_OPTIONS.map((option) => {
                const isSelected = option.id === activeFilterId;
                return (
                  <TouchableOpacity
                    key={option.id}
                    style={[styles.inlineDropdownItem, isSelected && styles.inlineDropdownItemActive]}
                    onPress={() => handleSelectFilter(option.id)}
                    activeOpacity={0.7}
                  >
                    <Text style={[styles.inlineDropdownItemText, isSelected && styles.inlineDropdownItemTextActive]}>
                      {option.label}
                    </Text>
                    {isSelected && <Ionicons name="checkmark" size={14} color="#FF6B2C" />}
                  </TouchableOpacity>
                );
              })}
            </View>
          )}
        </View>
      </View>

      {/* Horizontal Hype Cards */}
      <FlatList
        data={data}
        renderItem={renderItem}
        keyExtractor={(item) => item._id}
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.listContent}
        snapToInterval={CARD_WIDTH + 12}
        decelerationRate="fast"
      />
    </View>
  );
}

// ── Individual Hype Card ────────────────────────────────────────

const CARD_WIDTH = 295;
const POSTER_WIDTH = 54;
const POSTER_HEIGHT = 78;

interface HypeCardProps {
  item: MediaCard;
  rank: number;
  onPress: () => void;
  onLongPress: () => void;
}

function HypeCard({ item, rank, onPress, onLongPress }: HypeCardProps) {
  const releaseInfo = item.releaseDate
    ? new Date(item.releaseDate).toLocaleDateString('en-GB', {
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      })
    : 'TBA';

  const isUpcoming = item.releaseDate
    ? new Date(item.releaseDate) > new Date()
    : false;

  const posterUri = item.posterPath
    ? item.posterPath.startsWith('http')
      ? item.posterPath
      : `https://image.tmdb.org/t/p/w342${item.posterPath}`
    : null;

  return (
    <TouchableOpacity
      style={styles.card}
      onPress={onPress}
      onLongPress={onLongPress}
      activeOpacity={0.8}
    >
      {/* Giant Rank Number matching screenshot */}
      <Text style={styles.rankNumber}>{rank}</Text>

      {/* Poster Thumbnail */}
      <View style={styles.posterContainer}>
        {posterUri ? (
          <Image
            source={{ uri: posterUri }}
            style={styles.poster}
            resizeMode="cover"
          />
        ) : (
          <View style={[styles.poster, styles.posterPlaceholder]}>
            <Ionicons name="film-outline" size={20} color="#555" />
          </View>
        )}
      </View>

      {/* Metadata */}
      <View style={styles.cardMeta}>
        <Text style={styles.cardTitle} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={styles.cardSubtitle} numberOfLines={1}>
          {releaseInfo} • {isUpcoming ? 'In Theatre' : 'Released'}
        </Text>
        <View style={styles.hypeRow}>
          <Image
            source={require('../../../assets/image.png')}
            style={styles.cardFireIcon}
            resizeMode="contain"
          />
          <Text style={styles.hypeCount}>
            {formatInterestedCount(item.communityStats.interestedCount)} Interested
          </Text>
        </View>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    marginBottom: 24,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Layout.screenPaddingH,
    marginBottom: 14,
    zIndex: 100,
  },
  dropdownAnchor: {
    position: 'relative',
    zIndex: 100,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  headerTitle: {
    fontSize: 20,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: 0.3,
  },
  headerFireIcon: {
    width: 24,
    height: 24,
  },
  cardFireIcon: {
    width: 14,
    height: 14,
  },
  filterPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.08)',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    flexDirection: 'row',
    alignItems: 'center',
  },
  filterPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#E5E7EB',
  },
  listContent: {
    paddingHorizontal: Layout.screenPaddingH,
    gap: 12,
  },

  // ── Card Styles ────────────────────────────────────────────────
  card: {
    width: CARD_WIDTH,
    backgroundColor: '#120F24',
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
    gap: 12,
    borderWidth: 1,
    borderColor: '#241E3A',
  },
  rankNumber: {
    fontSize: 52,
    fontWeight: '900',
    color: '#635E7D',
    width: 38,
    textAlign: 'center',
    lineHeight: 56,
  },
  posterContainer: {
    borderRadius: 8,
    overflow: 'hidden',
  },
  poster: {
    width: POSTER_WIDTH,
    height: POSTER_HEIGHT,
    borderRadius: 8,
    backgroundColor: '#1C1833',
  },
  posterPlaceholder: {
    backgroundColor: '#1C1833',
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardMeta: {
    flex: 1,
    justifyContent: 'center',
    gap: 3,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  cardSubtitle: {
    fontSize: 12,
    color: '#9CA3AF',
  },
  hypeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 2,
  },
  hypeCount: {
    fontSize: 12,
    fontWeight: '700',
    color: '#FF6B2C',
  },

  // ── In-place Dropdown Menu ─────────────────────────────────────
  inlineDropdownMenu: {
    position: 'absolute',
    top: 28,
    right: 0,
    width: 130,
    backgroundColor: '#120F22',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#2F2748',
    paddingVertical: 3,
    zIndex: 999,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.6,
    shadowRadius: 8,
    elevation: 12,
  },
  inlineDropdownItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 8,
    paddingHorizontal: 10,
  },
  inlineDropdownItemActive: {
    backgroundColor: '#201938',
  },
  inlineDropdownItemText: {
    fontSize: 12,
    fontWeight: '500',
    color: '#9CA3AF',
  },
  inlineDropdownItemTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
});
