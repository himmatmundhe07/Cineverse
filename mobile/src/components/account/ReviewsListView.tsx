import React, { useState, useMemo } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  TextInput,
  Alert,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { UserReviewItem } from '../../services/accountService';
import { getTmdbImageUrl } from '../../utils/tmdbImages';

interface ReviewsListViewProps {
  reviews: UserReviewItem[];
  onDeleteReview?: (id: string) => Promise<void>;
}

const VERDICT_OPTIONS = [
  { key: 'all', label: 'All Reviews' },
  { key: 'perfection', label: 'Perfection' },
  { key: 'go_for_it', label: 'Go For It' },
  { key: 'timepass', label: 'Timepass' },
  { key: 'skip', label: 'Skip' },
];

const MEDIA_TYPE_OPTIONS = [
  { key: 'all', label: 'All Types' },
  { key: 'movie', label: 'Movies' },
  { key: 'tv', label: 'Shows' },
  { key: 'anime', label: 'Anime' },
];

const VERDICT_CONFIG: Record<string, { bg: string; text: string; label: string }> = {
  perfection: { bg: '#3B1854', text: '#C084FC', label: 'Perfection' },
  go_for_it: { bg: '#0F3820', text: '#4ADE80', label: 'Go For It' },
  timepass: { bg: '#3A2E0F', text: '#FACC15', label: 'Timepass' },
  skip: { bg: '#3D1414', text: '#F87171', label: 'Skip' },
};

export const ReviewsListView: React.FC<ReviewsListViewProps> = ({
  reviews,
  onDeleteReview,
}) => {
  const [selectedVerdict, setSelectedVerdict] = useState('all');
  const [selectedType, setSelectedType] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [showSearchInput, setShowSearchInput] = useState(false);
  const [showVerdictDropdown, setShowVerdictDropdown] = useState(false);
  const [showTypeDropdown, setShowTypeDropdown] = useState(false);

  // Filter reviews
  const filteredReviews = useMemo(() => {
    return reviews.filter((r) => {
      // Verdict filter
      if (selectedVerdict !== 'all' && r.verdict !== selectedVerdict) {
        return false;
      }
      // Type filter
      if (selectedType !== 'all') {
        if (selectedType === 'movie' && r.mediaType !== 'movie') return false;
        if (selectedType === 'tv' && r.mediaType !== 'tv') return false;
      }
      // Search filter
      if (searchQuery.trim()) {
        const query = searchQuery.toLowerCase();
        if (!r.movieTitle.toLowerCase().includes(query)) return false;
      }
      return true;
    });
  }, [reviews, selectedVerdict, selectedType, searchQuery]);

  const handleDelete = (review: UserReviewItem) => {
    Alert.alert(
      'Delete Review',
      `Are you sure you want to delete your review for "${review.movieTitle}"? This will not affect your watch history, watchlist, or collections.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            if (onDeleteReview) {
              await onDeleteReview(review._id);
            }
          },
        },
      ]
    );
  };

  const activeVerdictLabel =
    VERDICT_OPTIONS.find((v) => v.key === selectedVerdict)?.label || 'All Reviews';
  const activeTypeLabel =
    MEDIA_TYPE_OPTIONS.find((t) => t.key === selectedType)?.label || 'All Types';

  return (
    <View style={styles.container}>
      {/* Filter Row matching Screenshot 2 */}
      <View style={styles.filterRow}>
        {/* Verdict Filter */}
        <TouchableOpacity
          style={styles.filterPill}
          onPress={() => {
            setShowVerdictDropdown(!showVerdictDropdown);
            setShowTypeDropdown(false);
          }}
          activeOpacity={0.7}
        >
          <Text style={styles.filterPillText}>{activeVerdictLabel}</Text>
          <Ionicons name="chevron-down" size={14} color="#888899" />
        </TouchableOpacity>

        {/* Media Type Filter */}
        <TouchableOpacity
          style={styles.filterPill}
          onPress={() => {
            setShowTypeDropdown(!showTypeDropdown);
            setShowVerdictDropdown(false);
          }}
          activeOpacity={0.7}
        >
          <Text style={styles.filterPillText}>{activeTypeLabel}</Text>
          <Ionicons name="chevron-down" size={14} color="#888899" />
        </TouchableOpacity>

        {/* List View Icon */}
        <View style={styles.iconPill}>
          <Ionicons name="list" size={18} color="#FFFFFF" />
        </View>

        {/* Search Toggle Icon */}
        <TouchableOpacity
          style={[styles.iconPill, showSearchInput && styles.iconPillActive]}
          onPress={() => setShowSearchInput(!showSearchInput)}
          activeOpacity={0.7}
        >
          <Ionicons name="search" size={18} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* Search Input Bar */}
      {showSearchInput && (
        <View style={styles.searchBar}>
          <Ionicons name="search" size={16} color="#777" />
          <TextInput
            style={styles.searchInput}
            placeholder="Filter reviews by title..."
            placeholderTextColor="#666"
            value={searchQuery}
            onChangeText={setSearchQuery}
            autoFocus
          />
          {searchQuery.length > 0 && (
            <TouchableOpacity onPress={() => setSearchQuery('')}>
              <Ionicons name="close-circle" size={16} color="#777" />
            </TouchableOpacity>
          )}
        </View>
      )}

      {/* Dropdown Options */}
      {showVerdictDropdown && (
        <View style={styles.dropdownCard}>
          {VERDICT_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.key}
              style={[
                styles.dropdownItem,
                selectedVerdict === opt.key && styles.dropdownItemActive,
              ]}
              onPress={() => {
                setSelectedVerdict(opt.key);
                setShowVerdictDropdown(false);
              }}
            >
              <Text
                style={[
                  styles.dropdownText,
                  selectedVerdict === opt.key && styles.dropdownTextActive,
                ]}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {showTypeDropdown && (
        <View style={styles.dropdownCard}>
          {MEDIA_TYPE_OPTIONS.map((opt) => (
            <TouchableOpacity
              key={opt.key}
              style={[
                styles.dropdownItem,
                selectedType === opt.key && styles.dropdownItemActive,
              ]}
              onPress={() => {
                setSelectedType(opt.key);
                setShowTypeDropdown(false);
              }}
            >
              <Text
                style={[
                  styles.dropdownText,
                  selectedType === opt.key && styles.dropdownTextActive,
                ]}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>
      )}

      {/* Reviews List */}
      {filteredReviews.length === 0 ? (
        <View style={styles.emptyContainer}>
          <Ionicons name="create-outline" size={44} color="#333344" />
          <Text style={styles.emptyTitle}>No reviews yet</Text>
          <Text style={styles.emptySubtitle}>
            {reviews.length === 0
              ? 'Your submitted reviews will appear here.'
              : 'No reviews match your selected filters.'}
          </Text>
        </View>
      ) : (
        <View style={styles.listContainer}>
          {filteredReviews.map((item) => {
            const conf = VERDICT_CONFIG[item.verdict] || VERDICT_CONFIG.go_for_it;
            const posterUrl = getTmdbImageUrl(item.moviePoster, 'w185');
            const year = new Date(item.createdAt).getFullYear();
            const isTv = item.mediaType === 'tv';
            const subtitle = isTv
              ? `Show (Season ${item.seasonNumber || 1}) • ${year}`
              : `Movie • ${year}`;

            return (
              <TouchableOpacity
                key={item._id}
                style={styles.reviewCard}
                onPress={() =>
                  router.push(`/media/${item.tmdbId}?type=${item.mediaType}`)
                }
                activeOpacity={0.7}
              >
                {/* Media Poster */}
                {posterUrl ? (
                  <Image
                    source={{ uri: posterUrl }}
                    style={styles.poster}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                    transition={150}
                    recyclingKey={`rev-${item._id}`}
                  />
                ) : (
                  <View style={[styles.poster, styles.posterPlaceholder]}>
                    <Ionicons name="film-outline" size={24} color="#555" />
                  </View>
                )}

                {/* Details */}
                <View style={styles.details}>
                  <Text style={styles.title} numberOfLines={1}>
                    {item.movieTitle}
                  </Text>
                  <Text style={styles.subtitle}>{subtitle}</Text>
                  <View style={[styles.verdictBadge, { backgroundColor: conf.bg }]}>
                    <Text style={[styles.verdictBadgeText, { color: conf.text }]}>
                      {conf.label}
                    </Text>
                  </View>
                </View>

                {/* Actions (Delete button) */}
                {onDeleteReview && (
                  <TouchableOpacity
                    style={styles.deleteBtn}
                    onPress={() => handleDelete(item)}
                    hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
                  >
                    <Ionicons name="trash-outline" size={18} color="#888899" />
                  </TouchableOpacity>
                )}
              </TouchableOpacity>
            );
          })}
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: 40,
  },
  filterRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 14,
  },
  filterPill: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#15151F',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#242436',
    gap: 6,
  },
  filterPillText: {
    color: '#D4D4E8',
    fontSize: 13,
    fontWeight: '600',
  },
  iconPill: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#15151F',
    borderWidth: 1,
    borderColor: '#242436',
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconPillActive: {
    borderColor: '#A855F7',
    backgroundColor: '#261738',
  },
  searchBar: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#14141E',
    borderRadius: 10,
    paddingHorizontal: 12,
    height: 40,
    marginBottom: 12,
    borderWidth: 1,
    borderColor: '#262638',
    gap: 8,
  },
  searchInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
    paddingVertical: 0,
  },
  dropdownCard: {
    backgroundColor: '#161622',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A2A3E',
    padding: 6,
    marginBottom: 14,
  },
  dropdownItem: {
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  dropdownItemActive: {
    backgroundColor: '#242438',
  },
  dropdownText: {
    color: '#9999AA',
    fontSize: 13,
    fontWeight: '500',
  },
  dropdownTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  listContainer: {
    gap: 12,
  },
  reviewCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#13131A',
    borderRadius: 14,
    padding: 12,
    borderWidth: 1,
    borderColor: '#20202C',
    gap: 12,
  },
  poster: {
    width: 60,
    height: 85,
    borderRadius: 8,
    backgroundColor: '#20202C',
  },
  posterPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  details: {
    flex: 1,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginBottom: 4,
  },
  subtitle: {
    color: '#828299',
    fontSize: 12,
    marginBottom: 8,
  },
  verdictBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
  },
  verdictBadgeText: {
    fontSize: 11,
    fontWeight: '700',
  },
  deleteBtn: {
    padding: 8,
  },
  emptyContainer: {
    paddingTop: 50,
    paddingBottom: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 12,
  },
  emptySubtitle: {
    color: '#777788',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 4,
    maxWidth: 240,
  },
});
