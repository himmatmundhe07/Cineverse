import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { UserReviewItem } from '../../services/accountService';
import { getTmdbImageUrl } from '../../utils/tmdbImages';
import { DEVICE_PROFILE } from '../../utils/deviceTier';

interface ReviewCalendarViewProps {
  reviews: UserReviewItem[];
  selectedMonth: number; // 0-indexed (0 = Jan, 10 = Nov)
  selectedYear: number;
  onMonthChange: (month: number) => void;
  onYearChange: (year: number) => void;
}

const MONTH_NAMES = [
  'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
  'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec',
];

const FULL_MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];

const WEEKDAY_NAMES = ['S', 'M', 'T', 'W', 'T', 'F', 'S'];

const VERDICT_COLORS: Record<string, { badgeBg: string; textColor: string; label: string; stripe: string }> = {
  perfection: { badgeBg: '#3B1854', textColor: '#C084FC', label: 'Perfection', stripe: '#A855F7' },
  go_for_it: { badgeBg: '#0F3820', textColor: '#4ADE80', label: 'Go For It', stripe: '#22C55E' },
  timepass: { badgeBg: '#3A2E0F', textColor: '#FACC15', label: 'Timepass', stripe: '#EAB308' },
  skip: { badgeBg: '#3D1414', textColor: '#F87171', label: 'Skip', stripe: '#EF4444' },
};

export const ReviewCalendarView: React.FC<ReviewCalendarViewProps> = ({
  reviews,
  selectedMonth,
  selectedYear,
  onMonthChange,
  onYearChange,
}) => {
  const [selectedDayReviews, setSelectedDayReviews] = useState<{
    dateStr: string;
    items: UserReviewItem[];
  } | null>(null);

  const [showMonthDropdown, setShowMonthDropdown] = useState(false);
  const [showYearDropdown, setShowYearDropdown] = useState(false);

  // Group reviews by day of the month (1-31)
  const reviewsByDay = useMemo(() => {
    const map = new Map<number, UserReviewItem[]>();
    reviews.forEach((r) => {
      const d = new Date(r.createdAt);
      if (d.getFullYear() === selectedYear && d.getMonth() === selectedMonth) {
        const day = d.getDate();
        if (!map.has(day)) map.set(day, []);
        map.get(day)!.push(r);
      }
    });
    return map;
  }, [reviews, selectedMonth, selectedYear]);

  // Compute calendar days grid
  const calendarCells = useMemo(() => {
    const firstDayIndex = new Date(selectedYear, selectedMonth, 1).getDay(); // 0 = Sun
    const totalDaysInMonth = new Date(selectedYear, selectedMonth + 1, 0).getDate();

    const cells: Array<{ day: number | null }> = [];
    // Leading empty cells
    for (let i = 0; i < firstDayIndex; i++) {
      cells.push({ day: null });
    }
    // Days in current month
    for (let d = 1; d <= totalDaysInMonth; d++) {
      cells.push({ day: d });
    }
    return cells;
  }, [selectedMonth, selectedYear]);

  const handlePrevMonth = () => {
    if (selectedMonth === 0) {
      onMonthChange(11);
      onYearChange(selectedYear - 1);
    } else {
      onMonthChange(selectedMonth - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 11) {
      onMonthChange(0);
      onYearChange(selectedYear + 1);
    } else {
      onMonthChange(selectedMonth + 1);
    }
  };

  const handleDayPress = (day: number) => {
    const dayReviews = reviewsByDay.get(day) || [];
    if (dayReviews.length === 0) return;

    const dateObj = new Date(selectedYear, selectedMonth, day);
    const dayName = dateObj.toLocaleDateString('en-US', { weekday: 'long' });
    const monthName = FULL_MONTH_NAMES[selectedMonth];
    const dateStr = `${dayName}, ${monthName} ${day}, ${selectedYear}`;

    setSelectedDayReviews({ dateStr, items: dayReviews });
  };

  return (
    <View style={styles.container}>
      {/* Calendar Header matching Screenshot 4 */}
      <View style={styles.calendarHeader}>
        <Text style={styles.headerTitle}>My Reviews</Text>

        <View style={styles.navControls}>
          <TouchableOpacity onPress={handlePrevMonth} style={styles.arrowBtn} activeOpacity={0.7}>
            <Ionicons name="chevron-back" size={18} color="#FFFFFF" />
          </TouchableOpacity>

          {/* Month Dropdown Button */}
          <TouchableOpacity
            style={styles.dropdownBtn}
            onPress={() => {
              setShowMonthDropdown(!showMonthDropdown);
              setShowYearDropdown(false);
            }}
            activeOpacity={0.7}
          >
            <Text style={styles.dropdownText}>{MONTH_NAMES[selectedMonth]}</Text>
            <Ionicons name="chevron-down" size={14} color="#888899" />
          </TouchableOpacity>

          {/* Year Dropdown Button */}
          <TouchableOpacity
            style={styles.dropdownBtn}
            onPress={() => {
              setShowYearDropdown(!showYearDropdown);
              setShowMonthDropdown(false);
            }}
            activeOpacity={0.7}
          >
            <Text style={styles.dropdownText}>{selectedYear}</Text>
            <Ionicons name="chevron-down" size={14} color="#888899" />
          </TouchableOpacity>

          <TouchableOpacity onPress={handleNextMonth} style={styles.arrowBtn} activeOpacity={0.7}>
            <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      {/* Month Dropdown Menu */}
      {showMonthDropdown && (
        <View style={styles.dropdownMenu}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dropdownScroll}>
            {MONTH_NAMES.map((m, idx) => (
              <TouchableOpacity
                key={m}
                style={[styles.dropdownItem, selectedMonth === idx && styles.dropdownItemActive]}
                onPress={() => {
                  onMonthChange(idx);
                  setShowMonthDropdown(false);
                }}
              >
                <Text style={[styles.dropdownItemText, selectedMonth === idx && styles.dropdownItemTextActive]}>
                  {m}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Year Dropdown Menu */}
      {showYearDropdown && (
        <View style={styles.dropdownMenu}>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.dropdownScroll}>
            {[2024, 2025, 2026, 2027].map((yr) => (
              <TouchableOpacity
                key={yr}
                style={[styles.dropdownItem, selectedYear === yr && styles.dropdownItemActive]}
                onPress={() => {
                  onYearChange(yr);
                  setShowYearDropdown(false);
                }}
              >
                <Text style={[styles.dropdownItemText, selectedYear === yr && styles.dropdownItemTextActive]}>
                  {yr}
                </Text>
              </TouchableOpacity>
            ))}
          </ScrollView>
        </View>
      )}

      {/* Weekday Row (S M T W T F S) */}
      <View style={styles.weekdayRow}>
        {WEEKDAY_NAMES.map((w, index) => (
          <View key={index} style={styles.weekdayCell}>
            <Text style={styles.weekdayText}>{w}</Text>
          </View>
        ))}
      </View>

      {/* 7-Column Calendar Grid */}
      <View style={styles.calendarGrid}>
        {calendarCells.map((cell, idx) => {
          if (!cell.day) {
            return <View key={idx} style={[styles.dayCell, styles.emptyDayCell]} />;
          }

          const dayReviews = reviewsByDay.get(cell.day) || [];
          const hasReviews = dayReviews.length > 0;

          return (
            <TouchableOpacity
              key={idx}
              style={[styles.dayCell, hasReviews && styles.dayCellActive]}
              onPress={() => handleDayPress(cell.day!)}
              activeOpacity={hasReviews ? 0.7 : 1}
              disabled={!hasReviews}
            >
              <View style={styles.dayTopRow}>
                <Text style={[styles.dayNumber, hasReviews && styles.dayNumberActive]}>
                  {cell.day}
                </Text>
                {hasReviews && (
                  <View style={styles.countBadge}>
                    <Text style={styles.countBadgeText}>{dayReviews.length}</Text>
                  </View>
                )}
              </View>

              {/* Compact Review Labels matching Screenshot 4 */}
              <View style={styles.chipStack}>
                {dayReviews.slice(0, 3).map((r, rIdx) => {
                  const conf = VERDICT_COLORS[r.verdict] || VERDICT_COLORS.go_for_it;
                  return (
                    <View key={rIdx} style={styles.compactChip}>
                      <View style={[styles.chipStripe, { backgroundColor: conf.stripe }]} />
                      <Text style={styles.chipText} numberOfLines={1}>
                        {r.movieTitle}
                      </Text>
                    </View>
                  );
                })}
                {dayReviews.length > 3 && (
                  <Text style={styles.moreReviewsText}>+{dayReviews.length - 3} more</Text>
                )}
              </View>
            </TouchableOpacity>
          );
        })}
      </View>

      {/* Day Details Bottom Sheet / Modal matching Screenshot 3 */}
      <Modal
        visible={!!selectedDayReviews}
        transparent
        animationType="fade"
        onRequestClose={() => setSelectedDayReviews(null)}
      >
        <View style={styles.modalOverlay}>
          <View style={styles.modalCard}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalDateTitle}>{selectedDayReviews?.dateStr}</Text>
                <Text style={styles.modalItemsSubtitle}>
                  {selectedDayReviews?.items.length} {selectedDayReviews?.items.length === 1 ? 'item' : 'items'}
                </Text>
              </View>
              <TouchableOpacity
                onPress={() => setSelectedDayReviews(null)}
                style={styles.modalCloseBtn}
                hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
              >
                <Ionicons name="close" size={22} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalList} showsVerticalScrollIndicator={false}>
              {selectedDayReviews?.items.map((item) => {
                const conf = VERDICT_COLORS[item.verdict] || VERDICT_COLORS.go_for_it;
                const posterUrl = getTmdbImageUrl(item.moviePoster, 'w185');
                const isTv = item.mediaType === 'tv';
                const typeText = isTv
                  ? `Show${item.seasonNumber ? ` (Season ${item.seasonNumber})` : ''}`
                  : 'Movie';

                return (
                  <TouchableOpacity
                    key={item._id}
                    style={styles.modalItemCard}
                    onPress={() => {
                      setSelectedDayReviews(null);
                      router.push(`/media/${item.tmdbId}?type=${item.mediaType}`);
                    }}
                    activeOpacity={0.7}
                  >
                    {posterUrl ? (
                      <Image
                        source={{ uri: posterUrl }}
                        style={styles.modalPoster}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                        transition={DEVICE_PROFILE.imageTransitionMs}
                        recyclingKey={`cal-rev-${item._id}`}
                      />
                    ) : (
                      <View style={[styles.modalPoster, styles.posterPlaceholder]}>
                        <Ionicons name="film-outline" size={22} color="#666" />
                      </View>
                    )}
                    <View style={styles.modalItemDetails}>
                      <Text style={styles.modalItemTitle} numberOfLines={1}>
                        {item.movieTitle}
                      </Text>
                      <Text style={styles.modalItemType}>{typeText}</Text>
                      <View style={[styles.sentimentBadge, { backgroundColor: conf.badgeBg }]}>
                        <Text style={[styles.sentimentBadgeText, { color: conf.textColor }]}>
                          {conf.label}
                        </Text>
                      </View>
                    </View>
                  </TouchableOpacity>
                );
              })}
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
  navControls: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  arrowBtn: {
    width: 32,
    height: 32,
    borderRadius: 8,
    backgroundColor: '#161622',
    alignItems: 'center',
    justifyContent: 'center',
  },
  dropdownBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#161622',
    borderRadius: 8,
    paddingHorizontal: 10,
    paddingVertical: 6,
    gap: 4,
    borderWidth: 1,
    borderColor: '#242436',
  },
  dropdownText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  dropdownMenu: {
    paddingHorizontal: 16,
    paddingBottom: 8,
  },
  dropdownScroll: {
    gap: 8,
  },
  dropdownItem: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#161622',
  },
  dropdownItemActive: {
    backgroundColor: '#A855F7',
  },
  dropdownItemText: {
    color: '#9999AA',
    fontSize: 12,
    fontWeight: '600',
  },
  dropdownItemTextActive: {
    color: '#FFFFFF',
  },
  weekdayRow: {
    flexDirection: 'row',
    borderTopWidth: 1,
    borderTopColor: '#1A1A26',
    borderBottomWidth: 1,
    borderBottomColor: '#1A1A26',
    paddingVertical: 8,
  },
  weekdayCell: {
    flex: 1,
    alignItems: 'center',
  },
  weekdayText: {
    color: '#828299',
    fontSize: 13,
    fontWeight: '700',
  },
  calendarGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.285%',
    height: 86,
    borderRightWidth: 1,
    borderBottomWidth: 1,
    borderColor: '#191924',
    padding: 3,
  },
  emptyDayCell: {
    backgroundColor: '#0E0E14',
  },
  dayCellActive: {
    backgroundColor: '#101017',
  },
  dayTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 3,
  },
  dayNumber: {
    color: '#555566',
    fontSize: 12,
    fontWeight: '600',
  },
  dayNumberActive: {
    color: '#FFFFFF',
  },
  countBadge: {
    backgroundColor: '#4C1D95',
    borderRadius: 4,
    paddingHorizontal: 4,
    paddingVertical: 1,
  },
  countBadgeText: {
    color: '#E9D5FF',
    fontSize: 9,
    fontWeight: '700',
  },
  chipStack: {
    gap: 2,
    overflow: 'hidden',
  },
  compactChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#181822',
    borderRadius: 3,
    paddingHorizontal: 3,
    paddingVertical: 2,
    overflow: 'hidden',
  },
  chipStripe: {
    width: 3,
    height: '100%',
    borderRadius: 2,
    marginRight: 3,
  },
  chipText: {
    color: '#D4D4E8',
    fontSize: 9,
    fontWeight: '500',
    flex: 1,
  },
  moreReviewsText: {
    color: '#888899',
    fontSize: 8,
    marginTop: 1,
  },
  // Modal styles matching Screenshot 3
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalCard: {
    width: '100%',
    maxHeight: '75%',
    backgroundColor: '#13131A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#262638',
    padding: 20,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: 16,
  },
  modalDateTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
    marginBottom: 4,
  },
  modalItemsSubtitle: {
    color: '#888899',
    fontSize: 13,
  },
  modalCloseBtn: {
    padding: 4,
  },
  modalList: {
    marginTop: 4,
  },
  modalItemCard: {
    flexDirection: 'row',
    backgroundColor: '#1A1A24',
    borderRadius: 12,
    padding: 10,
    borderWidth: 1,
    borderColor: '#2D2D40',
    marginBottom: 10,
    gap: 12,
    alignItems: 'center',
  },
  modalPoster: {
    width: 48,
    height: 70,
    borderRadius: 6,
    backgroundColor: '#252536',
  },
  posterPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalItemDetails: {
    flex: 1,
  },
  modalItemTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 3,
  },
  modalItemType: {
    color: '#888899',
    fontSize: 12,
    marginBottom: 6,
  },
  sentimentBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
  },
  sentimentBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
});
