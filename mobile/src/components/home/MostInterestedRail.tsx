import React, { useCallback, useState } from 'react';
import {
  FlatList,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { Layout } from '../../constants';
import { formatInterestedCount } from '../../utils/formatters';
import { getTmdbImageUrl } from '../../utils/tmdbImages';
import { DEVICE_PROFILE } from '../../utils/deviceTier';
import { MAX_CONTENT_WIDTH } from '../../utils/responsive';
import {
  MostInterestedItem,
  MostInterestedPeriod,
} from '../../services/mostInterestedService';
import { MostInterestedSkeleton } from '../skeletons/DashboardSkeletons';

interface MostInterestedRailProps {
  data: MostInterestedItem[];
  totalEligible?: number;
  isLoading?: boolean;
  error?: string | null;
  onRetry?: () => void;
  onExploreUpcoming?: () => void;
  onPressCard: (item: MostInterestedItem) => void;
  timeFilter: MostInterestedPeriod;
  onChangeTimeFilter: (filter: MostInterestedPeriod) => void;
}

const TIME_FILTER_OPTIONS: Array<{ id: MostInterestedPeriod; label: string }> = [
  { id: 'this_week', label: 'This Week' },
  { id: 'this_month', label: 'This Month' },
  { id: 'this_quarter', label: 'This Quarter' },
  { id: 'this_year', label: 'This Year' },
  { id: 'all_time', label: 'All Time' },
];

function formatShortReleaseDate(dateStr?: string): string {
  if (!dateStr) return 'TBA';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return 'TBA';
  return d.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  });
}

export const MostInterestedRail = React.memo(function MostInterestedRail({
  data,
  totalEligible = 0,
  isLoading = false,
  error = null,
  onRetry,
  onExploreUpcoming,
  onPressCard,
  timeFilter,
  onChangeTimeFilter,
}: MostInterestedRailProps) {
  const [isDropdownVisible, setIsDropdownVisible] = useState(false);
  const [isExploreModalVisible, setIsExploreModalVisible] = useState(false);

  const activeLabel =
    TIME_FILTER_OPTIONS.find((o) => o.id === timeFilter)?.label || 'All Time';

  const topFiveData = data.slice(0, 5);
  const hasMoreThanFive = totalEligible > 5 || data.length > 5;

  const handleSelectFilter = (id: MostInterestedPeriod) => {
    onChangeTimeFilter(id);
    setIsDropdownVisible(false);
  };

  const renderItem = useCallback(
    ({ item, index }: { item: MostInterestedItem; index: number }) => (
      <HypeCard
        item={item}
        rank={item.rank || index + 1}
        onPress={() => onPressCard(item)}
      />
    ),
    [onPressCard]
  );

  return (
    <View style={styles.container}>
      {/* Section Header */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Image
            source={require('../../../assets/image.png')}
            style={styles.headerFireIcon}
            contentFit="contain"
          />
          <Text style={styles.headerTitle}>Most Interested</Text>
        </View>

        <View style={styles.headerRightControls}>
          {hasMoreThanFive && !isLoading ? (
            <TouchableOpacity
              style={styles.seeAllPill}
              onPress={() => setIsExploreModalVisible(true)}
              activeOpacity={0.75}
            >
              <Text style={styles.seeAllText}>Explore</Text>
            </TouchableOpacity>
          ) : null}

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
                  const isSelected = option.id === timeFilter;
                  return (
                    <TouchableOpacity
                      key={option.id}
                      style={[
                        styles.inlineDropdownItem,
                        isSelected && styles.inlineDropdownItemActive,
                      ]}
                      onPress={() => handleSelectFilter(option.id)}
                      activeOpacity={0.7}
                    >
                      <Text
                        style={[
                          styles.inlineDropdownItemText,
                          isSelected && styles.inlineDropdownItemTextActive,
                        ]}
                      >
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
      </View>

      {/* States: Loading Skeleton | Error | Empty | Ranked List */}
      {isLoading ? (
        <MostInterestedSkeleton hideHeader />
      ) : error && topFiveData.length === 0 ? (
        <View style={styles.stateBox}>
          <Ionicons name="cloud-offline-outline" size={24} color="#EF4444" />
          <Text style={styles.stateTitle}>Unable to load Most Interested</Text>
          <Text style={styles.stateSubText}>{error}</Text>
          {onRetry ? (
            <TouchableOpacity style={styles.retryBtn} onPress={onRetry} activeOpacity={0.8}>
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : topFiveData.length === 0 ? (
        <View style={styles.stateBox}>
          <Image
            source={require('../../../assets/image.png')}
            style={{ width: 28, height: 28, opacity: 0.75 }}
            contentFit="contain"
          />
          <Text style={styles.stateTitle}>No upcoming interest rankings yet</Text>
          <Text style={styles.stateSubText}>
            Tap "I'm Interested" on upcoming movies or shows to track them here.
          </Text>
          {onExploreUpcoming ? (
            <TouchableOpacity
              style={styles.exploreEmptyBtn}
              onPress={onExploreUpcoming}
              activeOpacity={0.8}
            >
              <Text style={styles.exploreEmptyBtnText}>Browse Upcoming</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : (
        <FlatList
          data={topFiveData}
          renderItem={renderItem}
          keyExtractor={(item) => `${item.mediaType}:${item.tmdbId}`}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.listContent}
          snapToInterval={CARD_WIDTH + 12}
          decelerationRate="fast"
          ListFooterComponent={
            hasMoreThanFive ? (
              <TouchableOpacity
                style={styles.moreCard}
                onPress={() => setIsExploreModalVisible(true)}
                activeOpacity={0.8}
              >
                <Ionicons name="arrow-forward-circle-outline" size={28} color="#FF6B2C" />
                <Text style={styles.moreCardText}>View All ({data.length})</Text>
              </TouchableOpacity>
            ) : undefined
          }
        />
      )}

      {/* Full Ranked Vertical List Modal when > 5 titles exist */}
      <Modal
        visible={isExploreModalVisible}
        animationType="slide"
        transparent
        onRequestClose={() => setIsExploreModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalSheet}>
            <View style={styles.modalHeader}>
              <View style={styles.headerLeft}>
                <Image
                  source={require('../../../assets/image.png')}
                  style={styles.headerFireIcon}
                  contentFit="contain"
                />
                <Text style={styles.modalTitle}>Most Interested ({activeLabel})</Text>
              </View>
              <TouchableOpacity
                onPress={() => setIsExploreModalVisible(false)}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={22} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <FlatList
              data={data}
              keyExtractor={(item) => `full:${item.mediaType}:${item.tmdbId}`}
              contentContainerStyle={styles.modalListContent}
              renderItem={({ item, index }) => (
                <HypeCard
                  item={item}
                  rank={item.rank || index + 1}
                  fullWidth
                  onPress={() => {
                    setIsExploreModalVisible(false);
                    onPressCard(item);
                  }}
                />
              )}
            />
          </View>
        </View>
      </Modal>
    </View>
  );
});

// ── Individual Hype Card ────────────────────────────────────────

const CARD_WIDTH = 295;
const POSTER_WIDTH = 54;
const POSTER_HEIGHT = 78;

interface HypeCardProps {
  item: MostInterestedItem;
  rank: number;
  fullWidth?: boolean;
  onPress: () => void;
}

const HypeCard = React.memo<HypeCardProps>(({ item, rank, fullWidth = false, onPress }) => {
  const releaseInfo = formatShortReleaseDate(item.releaseDate);
  const posterUri = getTmdbImageUrl(item.posterPath);
  const availabilityLabel = item.releaseType || (item.mediaType === 'tv' ? 'Show' : 'In Theatre');

  return (
    <TouchableOpacity
      style={[styles.card, fullWidth && styles.cardFullWidth]}
      onPress={onPress}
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
            contentFit="cover"
            cachePolicy="memory-disk"
            recyclingKey={String(item.tmdbId)}
            transition={DEVICE_PROFILE.imageTransitionMs}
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
          {releaseInfo} • {availabilityLabel}
        </Text>
        <View style={styles.hypeRow}>
          <Image
            source={require('../../../assets/image.png')}
            style={styles.cardFireIcon}
            contentFit="contain"
          />
          <Text style={styles.hypeCount}>
            {formatInterestedCount(item.interestedCount || 0)} Interested
          </Text>
        </View>
      </View>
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
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: Layout.screenPaddingH,
    marginBottom: 14,
    zIndex: 100,
  },
  headerRightControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  seeAllPill: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 6,
    backgroundColor: 'rgba(255, 107, 44, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(255, 107, 44, 0.35)',
  },
  seeAllText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FF6B2C',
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

  // ── Loading / Empty / Error Box ──
  stateBox: {
    marginHorizontal: Layout.screenPaddingH,
    backgroundColor: '#120F24',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#241E3A',
    paddingVertical: 20,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 6,
  },
  stateTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    marginTop: 2,
  },
  stateSubText: {
    color: '#9CA3AF',
    fontSize: 12.5,
    textAlign: 'center',
    lineHeight: 17,
  },
  retryBtn: {
    marginTop: 6,
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 16,
    paddingVertical: 7,
    borderRadius: 16,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  exploreEmptyBtn: {
    marginTop: 6,
    backgroundColor: 'rgba(255, 107, 44, 0.16)',
    borderWidth: 1,
    borderColor: '#FF6B2C',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
  },
  exploreEmptyBtnText: {
    color: '#FF6B2C',
    fontSize: 12,
    fontWeight: '700',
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
  cardFullWidth: {
    width: '100%',
    marginBottom: 10,
  },
  moreCard: {
    width: 112,
    height: 104,
    backgroundColor: '#120F24',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#241E3A',
    justifyContent: 'center',
    alignItems: 'center',
    gap: 6,
  },
  moreCardText: {
    color: '#FF6B2C',
    fontSize: 12,
    fontWeight: '700',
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

  // ── Full List Modal ─────────────────────────────────────────────
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#0B0B0F',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '85%',
    borderWidth: 1,
    borderColor: '#241E3A',
    paddingBottom: 24,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
    borderBottomColor: '#1D1830',
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  modalListContent: {
    padding: 16,
  },
});
