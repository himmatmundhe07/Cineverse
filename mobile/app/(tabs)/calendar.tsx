import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  FlatList,
  ActivityIndicator,
  Modal,
  StatusBar,
} from 'react-native';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../src/api/client';
import { getTmdbImageUrl } from '../../src/utils/tmdbImages';
import { DEVICE_PROFILE } from '../../src/utils/deviceTier';
import { MAX_CONTENT_WIDTH, useResponsiveLayout } from '../../src/utils/responsive';
import { CalendarSkeleton } from '../../src/components/skeletons/ScreenSkeletons';
import { AppHeader } from '../../src/components/ui/AppHeader';
import {
  MenuOverlay,
  BrowseByOverlay,
  NotificationsOverlay,
} from '../../src/components/home/HeaderOverlays';
import { fetchNotifications } from '../../src/services/notificationService';

type MainTab = 'released' | 'today' | 'upcoming';
type ContentType = 'all' | 'movies' | 'shows';
type SubFilter = 'all' | 'in_theatres' | 'on_ott';

interface ScheduleItem {
  id: number;
  tmdbId: number;
  title: string;
  mediaType: 'movie' | 'tv';
  posterPath: string | null;
  backdropPath?: string | null;
  releaseDate: string;
  year: string;
  availabilityLabel: string;
  availabilityType: 'theatre' | 'ott' | 'show';
  popularity: number;
  voteAverage: number;
  voteCount: number;
  interestedCount?: number;
}

interface ScheduleGroup {
  date: string; // YYYY-MM-DD
  items: ScheduleItem[];
}

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const FULL_MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const WEEKDAY_NAMES = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT'];

function parseDateBadge(dateStr: string) {
  const parts = dateStr.split('-');
  if (parts.length !== 3) return { weekday: '', day: '', month: '' };
  const y = parseInt(parts[0], 10);
  const m = parseInt(parts[1], 10) - 1;
  const d = parseInt(parts[2], 10);
  const dateObj = new Date(Date.UTC(y, m, d));

  const weekday = WEEKDAY_NAMES[dateObj.getUTCDay()] || '';
  const day = String(d).padStart(2, '0');
  const month = (MONTH_NAMES[m] || '').toUpperCase();

  return { weekday, day, month };
}

interface CalendarMediaCardProps {
  item: ScheduleItem;
  showInterest: boolean;
  cardWidth: number;
  posterHeight: number;
  onPress: (item: ScheduleItem) => void;
}

const CalendarMediaCard = React.memo(function CalendarMediaCard({
  item,
  showInterest,
  cardWidth,
  posterHeight,
  onPress,
}: CalendarMediaCardProps) {
  const posterUrl = getTmdbImageUrl(item.posterPath, 'w342');

  return (
    <TouchableOpacity
      style={[styles.cardContainer, { width: cardWidth }]}
      onPress={() => onPress(item)}
      activeOpacity={0.85}
    >
      <View style={[styles.posterWrapper, { height: posterHeight }]}>
        {posterUrl ? (
          <Image
            source={{ uri: posterUrl }}
            style={styles.posterImage}
            contentFit="cover"
            cachePolicy="memory-disk"
            transition={DEVICE_PROFILE.imageTransitionMs}
            recyclingKey={`${item.mediaType}-${item.tmdbId}`}
          />
        ) : (
          <View style={styles.posterPlaceholder}>
            <Ionicons
              name={item.mediaType === 'tv' ? 'tv-outline' : 'film-outline'}
              size={32}
              color="#4B5563"
            />
          </View>
        )}

        {/* Genuine Interest Indicator (Upcoming Tab only) */}
        {showInterest && item.interestedCount && item.interestedCount > 0 ? (
          <View style={styles.interestBadge}>
            <Ionicons name="flame" size={12} color="#FF6B2C" />
            <Text style={styles.interestText}>{item.interestedCount}</Text>
          </View>
        ) : null}
      </View>

      <Text style={styles.itemTitle} numberOfLines={1}>
        {item.title}
      </Text>
      <Text style={styles.itemMeta} numberOfLines={1}>
        {item.availabilityLabel}
      </Text>
    </TouchableOpacity>
  );
});

interface CalendarDateGroupProps {
  group: ScheduleGroup;
  isUpcomingTab: boolean;
  cardWidth: number;
  posterHeight: number;
  onPressItem: (item: ScheduleItem) => void;
}

const CalendarDateGroup = React.memo(function CalendarDateGroup({
  group,
  isUpcomingTab,
  cardWidth,
  posterHeight,
  onPressItem,
}: CalendarDateGroupProps) {
  const { weekday, day, month } = parseDateBadge(group.date);

  return (
    <View style={styles.groupContainer}>
      {/* Left Vertical Date Badge */}
      <View style={styles.dateBadgeColumn}>
        <Text style={styles.dateBadgeWeekday}>{weekday}</Text>
        <Text style={styles.dateBadgeDay}>{day}</Text>
        <Text style={styles.dateBadgeMonth}>{month}</Text>
      </View>

      {/* Right Responsive Multi-Column Content Grid */}
      <View style={styles.groupContentColumn}>
        {group.items && group.items.length > 0 ? (
          <View style={styles.itemsGrid}>
            {group.items.map((item) => (
              <CalendarMediaCard
                key={`${item.mediaType}-${item.tmdbId}`}
                item={item}
                showInterest={isUpcomingTab}
                cardWidth={cardWidth}
                posterHeight={posterHeight}
                onPress={onPressItem}
              />
            ))}
          </View>
        ) : (
          <View style={styles.emptyGroupContainer}>
            <Text style={styles.emptyGroupText}>No releases found for this date.</Text>
          </View>
        )}
      </View>
    </View>
  );
});

export default function CalendarTab() {
  const { width, contentWidth } = useResponsiveLayout();
  const calColumns = width >= 1080 ? 4 : width >= 680 ? 3 : 2;
  const calCardWidth = Math.floor(
    (contentWidth - 48 - 34 - 12 * (calColumns - 1)) / calColumns
  );
  const calPosterHeight = Math.round(calCardWidth * 1.48);

  // Navigation & Overlays
  const [activeOverlay, setActiveOverlay] = useState<'none' | 'menu' | 'explore' | 'notifications'>('none');
  const [unreadCount, setUnreadCount] = useState(0);

  // Main Tabs & Filters
  const [activeTab, setActiveTab] = useState<MainTab>('today');
  const [contentType, setContentType] = useState<ContentType>('all');
  const [subFilter, setSubFilter] = useState<SubFilter>('all');

  // Calendar Selection State (independent year & month)
  const [isCalendarModalVisible, setIsCalendarModalVisible] = useState(false);
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState<number | null>(null);
  const [selectedMonth, setSelectedMonth] = useState<number | null>(null); // 1..12

  // Feed Data State
  const [groups, setGroups] = useState<ScheduleGroup[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isLoadingMore, setIsLoadingMore] = useState<boolean>(false);
  const [hasMore, setHasMore] = useState<boolean>(true);

  // Keep track of active fetch to prevent race conditions
  const activeFetchIdRef = useRef<number>(0);

  useEffect(() => {
    fetchNotifications('all', 1, 1)
      .then((res) => setUnreadCount(res.unreadCount))
      .catch(() => {});
  }, []);

  // Fetch initial feed when activeTab, contentType, subFilter, or selected Month changes
  const loadInitialFeed = useCallback(async () => {
    const fetchId = ++activeFetchIdRef.current;
    setIsLoading(true);
    setGroups([]);
    setCursor(null);
    setHasMore(true);

    try {
      const params: Record<string, string> = {
        tab: activeTab,
        type: contentType,
        filter: subFilter,
        limit: activeTab === 'today' ? '1' : '6',
      };

      if (selectedYear && selectedMonth && (activeTab as string) !== 'today') {
        params.year = String(selectedYear);
        params.month = String(selectedMonth);
      }

      const res = await api.get<{
        success: boolean;
        data: {
          groups: ScheduleGroup[];
          nextCursor: string | null;
        };
      }>('/movies/schedule/feed', { params });

      if (fetchId !== activeFetchIdRef.current) return;

      if (res.success && res.data) {
        setGroups(res.data.groups || []);
        setCursor(res.data.nextCursor);
        if (activeTab === 'today' || !res.data.nextCursor) {
          setHasMore(false);
        }
      }
    } catch (err) {
      console.error('[CALENDAR] Failed to load initial feed:', err);
    } finally {
      if (fetchId === activeFetchIdRef.current) {
        setIsLoading(false);
      }
    }
  }, [activeTab, contentType, subFilter, selectedYear, selectedMonth]);

  useEffect(() => {
    loadInitialFeed();
  }, [loadInitialFeed]);

  // Load more pagination on scroll
  const handleLoadMore = async () => {
    if (isLoading || isLoadingMore || !hasMore || activeTab === 'today' || !cursor) {
      return;
    }

    setIsLoadingMore(true);
    try {
      const params: Record<string, string> = {
        tab: activeTab,
        type: contentType,
        filter: subFilter,
        cursor,
        limit: '6',
      };

      if (selectedYear && selectedMonth && (activeTab as string) !== 'today') {
        params.year = String(selectedYear);
        params.month = String(selectedMonth);
      }

      const res = await api.get<{
        success: boolean;
        data: {
          groups: ScheduleGroup[];
          nextCursor: string | null;
        };
      }>('/movies/schedule/feed', { params });

      if (res.success && res.data) {
        const newGroups = res.data.groups || [];
        if (newGroups.length === 0) {
          setHasMore(false);
        } else {
          setGroups((prev) => {
            // Deduplicate groups by date
            const existingDates = new Set(prev.map((g) => g.date));
            const uniqueIncoming = newGroups.filter((g) => !existingDates.has(g.date));
            return [...prev, ...uniqueIncoming];
          });
          setCursor(res.data.nextCursor);
        }
      }
    } catch (err) {
      console.error('[CALENDAR] Failed to load more feed:', err);
    } finally {
      setIsLoadingMore(false);
    }
  };

  // Main tab switcher
  const handleSelectTab = (tab: MainTab) => {
    if (tab === activeTab) return;
    setActiveTab(tab);
    // If switching to Today, clear any manual month selection so it represents the actual current day
    if (tab === 'today') {
      setSelectedYear(null);
      setSelectedMonth(null);
    }
  };

  // Content type switcher
  const handleSelectContentType = (type: ContentType) => {
    setContentType(type);
    if (type !== 'movies') {
      setSubFilter('all');
    }
  };

  // Open item in genuine detail screen
  const handlePressItem = useCallback((item: ScheduleItem) => {
    router.push({
      pathname: '/media/[id]',
      params: {
        id: String(item.tmdbId),
        type: item.mediaType,
      },
    });
  }, []);

  // Render a date group
  const renderDateGroup = useCallback(
    ({ item: group }: { item: ScheduleGroup }) => (
      <CalendarDateGroup
        group={group}
        isUpcomingTab={activeTab === 'upcoming'}
        cardWidth={calCardWidth}
        posterHeight={calPosterHeight}
        onPressItem={handlePressItem}
      />
    ),
    [activeTab, calCardWidth, calPosterHeight, handlePressItem]
  );

  // Calendar bottom sheet component
  const renderCalendarModal = () => {
    const years = [currentYear, currentYear + 1, currentYear + 2, currentYear + 3];
    const activeModalYear = selectedYear || currentYear;

    return (
      <Modal
        visible={isCalendarModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setIsCalendarModalVisible(false)}
      >
        <View style={styles.modalBackdrop}>
          <TouchableOpacity
            style={styles.modalDismissArea}
            activeOpacity={1}
            onPress={() => setIsCalendarModalVisible(false)}
          />

          <View style={styles.modalSheetContainer}>
            {/* Grabber bar */}
            <View style={styles.modalGrabber} />

            {/* Header with Title and Close Button */}
            <View style={styles.modalHeaderRow}>
              <Text style={styles.modalTitle}>Select Month</Text>
              <TouchableOpacity
                style={styles.modalCloseButton}
                onPress={() => setIsCalendarModalVisible(false)}
              >
                <Ionicons name="close" size={20} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {/* Year Selection Section */}
            <Text style={styles.modalSectionLabel}>Year</Text>
            <View style={styles.yearGrid}>
              {years.map((y) => {
                const isSelected = activeModalYear === y;
                return (
                  <TouchableOpacity
                    key={y}
                    style={[styles.yearChip, isSelected && styles.yearChipSelected]}
                    onPress={() => setSelectedYear(y)}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.yearChipText,
                        isSelected && styles.yearChipTextSelected,
                      ]}
                    >
                      {y}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Month Selection Section */}
            <Text style={styles.modalSectionLabel}>Month</Text>
            <View style={styles.monthGrid}>
              {MONTH_NAMES.map((name, idx) => {
                const monthNum = idx + 1;
                const isSelected = selectedMonth === monthNum && selectedYear === activeModalYear;
                return (
                  <TouchableOpacity
                    key={name}
                    style={[styles.monthChip, isSelected && styles.monthChipSelected]}
                    onPress={() => {
                      setSelectedYear(activeModalYear);
                      setSelectedMonth(monthNum);
                      setIsCalendarModalVisible(false);
                    }}
                    activeOpacity={0.8}
                  >
                    <Text
                      style={[
                        styles.monthChipText,
                        isSelected && styles.monthChipTextSelected,
                      ]}
                    >
                      {name}
                    </Text>
                  </TouchableOpacity>
                );
              })}
            </View>

            {/* Reset Filter Button if a month is active */}
            {selectedMonth ? (
              <TouchableOpacity
                style={styles.resetDateButton}
                onPress={() => {
                  setSelectedYear(null);
                  setSelectedMonth(null);
                  setIsCalendarModalVisible(false);
                }}
              >
                <Text style={styles.resetDateButtonText}>Clear Date Filter</Text>
              </TouchableOpacity>
            ) : null}
          </View>
        </View>
      </Modal>
    );
  };

  return (
    <View style={styles.container}>
      <StatusBar barStyle="light-content" />

      {/* App Header with Logo & Overlays */}
      <AppHeader
        onSearchPress={() => router.push('/search')}
        onNotificationsPress={() =>
          setActiveOverlay(activeOverlay === 'notifications' ? 'none' : 'notifications')
        }
        onExplorePress={() =>
          setActiveOverlay(activeOverlay === 'explore' ? 'none' : 'explore')
        }
        onMorePress={() =>
          setActiveOverlay(activeOverlay === 'menu' ? 'none' : 'menu')
        }
        onLogoPress={() => router.replace('/(tabs)')}
        unreadNotifications={unreadCount}
        activeOverlay={activeOverlay}
      />

      {/* Overlay Views when header action is active */}
      {activeOverlay === 'menu' && (
        <MenuOverlay onClose={() => setActiveOverlay('none')} />
      )}
      {activeOverlay === 'explore' && (
        <BrowseByOverlay onClose={() => setActiveOverlay('none')} />
      )}
      {activeOverlay === 'notifications' && (
        <NotificationsOverlay onClose={() => setActiveOverlay('none')} />
      )}

      {/* Main Schedule Content (Shown when no overlay active) */}
      {activeOverlay === 'none' && (
        <>
          {/* Main Schedule Navigation (Released | Today | Upcoming) */}
          <View style={styles.mainNavRow}>
            <TouchableOpacity
              style={styles.mainNavTab}
              onPress={() => handleSelectTab('released')}
              activeOpacity={0.8}
            >
              <View style={styles.mainNavInner}>
                <Ionicons
                  name="calendar-outline"
                  size={15}
                  color={activeTab === 'released' ? '#FFFFFF' : '#8E8A9F'}
                  style={{ marginRight: 6 }}
                />
                <Text
                  style={[
                    styles.mainNavText,
                    activeTab === 'released' && styles.mainNavTextActive,
                  ]}
                >
                  Released
                </Text>
              </View>
              {activeTab === 'released' && <View style={styles.mainNavIndicator} />}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.mainNavTab}
              onPress={() => handleSelectTab('today')}
              activeOpacity={0.8}
            >
              <View style={styles.mainNavInner}>
                <Ionicons
                  name="calendar"
                  size={15}
                  color={activeTab === 'today' ? '#FFFFFF' : '#8E8A9F'}
                  style={{ marginRight: 6 }}
                />
                <Text
                  style={[
                    styles.mainNavText,
                    activeTab === 'today' && styles.mainNavTextActive,
                  ]}
                >
                  Today
                </Text>
              </View>
              {activeTab === 'today' && <View style={styles.mainNavIndicator} />}
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.mainNavTab}
              onPress={() => handleSelectTab('upcoming')}
              activeOpacity={0.8}
            >
              <View style={styles.mainNavInner}>
                <Ionicons
                  name="time-outline"
                  size={15}
                  color={activeTab === 'upcoming' ? '#FFFFFF' : '#8E8A9F'}
                  style={{ marginRight: 6 }}
                />
                <Text
                  style={[
                    styles.mainNavText,
                    activeTab === 'upcoming' && styles.mainNavTextActive,
                  ]}
                >
                  Upcoming
                </Text>
              </View>
              {activeTab === 'upcoming' && <View style={styles.mainNavIndicator} />}
            </TouchableOpacity>
          </View>

          {/* Secondary Filter Bar */}
          <View style={styles.filtersBar}>
            {/* Content Type Filters: All, Movies, Shows */}
            <View style={styles.filterPillsRow}>
              <TouchableOpacity
                style={[styles.filterPill, contentType === 'all' && styles.filterPillActive]}
                onPress={() => handleSelectContentType('all')}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    contentType === 'all' && styles.filterPillTextActive,
                  ]}
                >
                  All
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.filterPill, contentType === 'movies' && styles.filterPillActive]}
                onPress={() => handleSelectContentType('movies')}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    contentType === 'movies' && styles.filterPillTextActive,
                  ]}
                >
                  Movies
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.filterPill, contentType === 'shows' && styles.filterPillActive]}
                onPress={() => handleSelectContentType('shows')}
                activeOpacity={0.8}
              >
                <Text
                  style={[
                    styles.filterPillText,
                    contentType === 'shows' && styles.filterPillTextActive,
                  ]}
                >
                  Shows
                </Text>
              </TouchableOpacity>

              {/* Subfilters when Movies is selected: In Theatres | On OTT */}
              {contentType === 'movies' && (
                <>
                  <View style={styles.filterDivider} />

                  <TouchableOpacity
                    style={[
                      styles.filterPill,
                      subFilter === 'in_theatres' && styles.filterPillActive,
                    ]}
                    onPress={() =>
                      setSubFilter(subFilter === 'in_theatres' ? 'all' : 'in_theatres')
                    }
                    activeOpacity={0.8}
                  >
                    {subFilter === 'in_theatres' && (
                      <Ionicons name="checkmark" size={13} color="#FFFFFF" style={{ marginRight: 4 }} />
                    )}
                    <Text
                      style={[
                        styles.filterPillText,
                        subFilter === 'in_theatres' && styles.filterPillTextActive,
                      ]}
                    >
                      In Theatres
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[
                      styles.filterPill,
                      subFilter === 'on_ott' && styles.filterPillActive,
                    ]}
                    onPress={() =>
                      setSubFilter(subFilter === 'on_ott' ? 'all' : 'on_ott')
                    }
                    activeOpacity={0.8}
                  >
                    {subFilter === 'on_ott' && (
                      <Ionicons name="checkmark" size={13} color="#FFFFFF" style={{ marginRight: 4 }} />
                    )}
                    <Text
                      style={[
                        styles.filterPillText,
                        subFilter === 'on_ott' && styles.filterPillTextActive,
                      ]}
                    >
                      On OTT
                    </Text>
                  </TouchableOpacity>
                </>
              )}
            </View>

            {/* Calendar Selection Button (Shown on Released and Upcoming tabs) */}
            {activeTab !== 'today' && (
              <TouchableOpacity
                style={[
                  styles.calendarIconButton,
                  selectedMonth ? styles.calendarIconButtonActive : null,
                ]}
                onPress={() => setIsCalendarModalVisible(true)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name="calendar"
                  size={18}
                  color={selectedMonth ? '#8B5CF6' : '#FFFFFF'}
                />
              </TouchableOpacity>
            )}
          </View>

          {/* Selected Month Banner (if user filtered by month) */}
          {selectedMonth && selectedYear && activeTab !== 'today' && (
            <View style={styles.selectedMonthBanner}>
              <Text style={styles.selectedMonthBannerText}>
                {`Viewing ${FULL_MONTH_NAMES[selectedMonth - 1]} ${selectedYear}`}
              </Text>
              <TouchableOpacity
                onPress={() => {
                  setSelectedYear(null);
                  setSelectedMonth(null);
                }}
              >
                <Ionicons name="close-circle" size={16} color="#8E8A9F" />
              </TouchableOpacity>
            </View>
          )}

          {/* Main Release Calendar Feed */}
          {isLoading && groups.length === 0 ? (
            <CalendarSkeleton />
          ) : groups.length === 0 ? (
            <View style={styles.emptyContainer}>
              <Ionicons name="calendar-outline" size={44} color="#6B7280" />
              <Text style={styles.emptyTitle}>No releases found</Text>
              <Text style={styles.emptySub}>
                {activeTab === 'today'
                  ? 'No titles releasing today match your filters.'
                  : 'Try selecting a different filter or month.'}
              </Text>
            </View>
          ) : (
            <FlatList
              data={groups}
              keyExtractor={(item) => item.date}
              renderItem={renderDateGroup}
              windowSize={DEVICE_PROFILE.listWindowSize}
              contentContainerStyle={styles.listContent}
              showsVerticalScrollIndicator={false}
              onEndReached={handleLoadMore}
              onEndReachedThreshold={0.4}
              ListFooterComponent={
                isLoadingMore ? (
                  <View style={styles.footerLoader}>
                    <ActivityIndicator size="small" color="#8B5CF6" />
                  </View>
                ) : (
                  <View />
                )
              }
            />
          )}
        </>
      )}

      {/* Calendar Bottom Sheet */}
      {renderCalendarModal()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#07050E',
  },

  // Main Nav Tabs
  mainNavRow: {
    flexDirection: 'row',
    backgroundColor: '#000000',
    borderBottomWidth: 1,
    borderBottomColor: '#1A1728',
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
  },
  mainNavTab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  mainNavInner: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  mainNavText: {
    color: '#8E8A9F',
    fontSize: 14,
    fontWeight: '600',
  },
  mainNavTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  mainNavIndicator: {
    position: 'absolute',
    bottom: 0,
    width: '60%',
    height: 2.5,
    backgroundColor: '#FFFFFF',
    borderRadius: 2,
  },

  // Filters Bar
  filtersBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: '#07050E',
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
  },
  filterPillsRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    flex: 1,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12101E',
    borderWidth: 1,
    borderColor: '#26213D',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
  },
  filterPillActive: {
    backgroundColor: '#241E38',
    borderColor: '#FFFFFF',
  },
  filterPillText: {
    color: '#8E8A9F',
    fontSize: 12,
    fontWeight: '600',
  },
  filterPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  filterDivider: {
    width: 1,
    height: 18,
    backgroundColor: '#26213D',
    marginHorizontal: 4,
  },
  calendarIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#161324',
    borderWidth: 1,
    borderColor: '#2D2845',
    justifyContent: 'center',
    alignItems: 'center',
    marginLeft: 8,
  },
  calendarIconButtonActive: {
    borderColor: '#8B5CF6',
    backgroundColor: 'rgba(139, 92, 246, 0.15)',
  },

  selectedMonthBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#161326',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderBottomWidth: 1,
    borderBottomColor: '#241F3B',
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
  },
  selectedMonthBannerText: {
    color: '#C4B5FD',
    fontSize: 12,
    fontWeight: '600',
  },

  // Feed & Groups
  listContent: {
    paddingVertical: 14,
    paddingHorizontal: 12,
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
  },
  groupContainer: {
    flexDirection: 'row',
    marginBottom: 20,
  },
  dateBadgeColumn: {
    width: 48,
    alignItems: 'center',
    paddingTop: 4,
  },
  dateBadgeWeekday: {
    fontSize: 10,
    fontWeight: '700',
    color: '#8E8A9F',
    letterSpacing: 0.5,
  },
  dateBadgeDay: {
    fontSize: 18,
    fontWeight: '900',
    color: '#FFFFFF',
    marginVertical: 1,
  },
  dateBadgeMonth: {
    fontSize: 10,
    fontWeight: '700',
    color: '#8E8A9F',
    letterSpacing: 0.5,
  },
  groupContentColumn: {
    flex: 1,
    marginLeft: 10,
  },
  itemsGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },

  // Card Design
  cardContainer: {
    marginBottom: 14,
  },
  posterWrapper: {
    width: '100%',
    borderRadius: 14,
    overflow: 'hidden',
    backgroundColor: '#161324',
    position: 'relative',
  },
  posterImage: {
    width: '100%',
    height: '100%',
  },
  posterPlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#12101E',
  },
  interestBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 6,
    paddingVertical: 3,
    borderRadius: 10,
    gap: 3,
  },
  interestText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  itemTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
    marginTop: 6,
  },
  itemMeta: {
    color: '#8E8A9F',
    fontSize: 11,
    fontWeight: '500',
    marginTop: 2,
  },

  // Empty & Loading States
  emptyGroupContainer: {
    paddingVertical: 12,
  },
  emptyGroupText: {
    color: '#5C5778',
    fontSize: 12,
    fontStyle: 'italic',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingText: {
    color: '#8E8A9F',
    fontSize: 13,
    marginTop: 10,
    fontWeight: '500',
  },
  emptyContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 32,
    gap: 8,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 4,
  },
  emptySub: {
    color: '#8E8A9F',
    fontSize: 13,
    textAlign: 'center',
  },
  footerLoader: {
    paddingVertical: 16,
    alignItems: 'center',
  },

  // Calendar Modal Styles
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
  },
  modalDismissArea: {
    flex: 1,
  },
  modalSheetContainer: {
    backgroundColor: '#0F0D1B',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: '#292442',
    paddingHorizontal: 20,
    paddingBottom: 36,
    paddingTop: 12,
    width: '100%',
    maxWidth: 480,
    alignSelf: 'center',
  },
  modalGrabber: {
    width: 40,
    height: 4,
    backgroundColor: '#352E52',
    borderRadius: 2,
    alignSelf: 'center',
    marginBottom: 14,
  },
  modalHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  modalCloseButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1E1933',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalSectionLabel: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    marginTop: 10,
    marginBottom: 10,
  },
  yearGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginBottom: 12,
  },
  yearChip: {
    width: '31%',
    paddingVertical: 12,
    borderRadius: 24,
    backgroundColor: '#131021',
    borderWidth: 1,
    borderColor: '#2A2445',
    justifyContent: 'center',
    alignItems: 'center',
  },
  yearChipSelected: {
    borderColor: '#8B5CF6',
    backgroundColor: 'rgba(139, 92, 246, 0.2)',
  },
  yearChipText: {
    color: '#D1D5DB',
    fontSize: 14,
    fontWeight: '600',
  },
  yearChipTextSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  monthGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  monthChip: {
    width: '31%',
    paddingVertical: 14,
    borderRadius: 24,
    backgroundColor: '#131021',
    borderWidth: 1,
    borderColor: '#2A2445',
    justifyContent: 'center',
    alignItems: 'center',
  },
  monthChipSelected: {
    borderColor: '#8B5CF6',
    backgroundColor: 'rgba(139, 92, 246, 0.2)',
  },
  monthChipText: {
    color: '#D1D5DB',
    fontSize: 14,
    fontWeight: '600',
  },
  monthChipTextSelected: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  resetDateButton: {
    marginTop: 16,
    paddingVertical: 12,
    borderRadius: 12,
    backgroundColor: '#1A162B',
    alignItems: 'center',
  },
  resetDateButtonText: {
    color: '#A855F7',
    fontSize: 13,
    fontWeight: '700',
  },
});
