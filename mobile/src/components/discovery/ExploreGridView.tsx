import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  FlatList,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Image } from 'expo-image';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  ExploreFilterState,
  DEFAULT_EXPLORE_FILTERS,
  countActiveExploreFilters,
} from '../../constants/discovery';
import { accountService } from '../../services/accountService';
import { getTmdbImageUrl } from '../../utils/tmdbImages';
import { MAX_CONTENT_WIDTH, useResponsiveLayout } from '../../utils/responsive';
import { BrowseTopBar } from './DirectoryViews';
import { FilterBottomSheetModal } from './FilterBottomSheetModal';
import { ExploreGridSkeleton } from './BrowseSkeletons';

interface CachedExploreState {
  results: any[];
  page: number;
  totalPages: number;
  franchiseName?: string;
  expiresAt: number;
}

const clientExploreCache = new Map<string, CachedExploreState>();
const EXPLORE_CACHE_TTL_MS = 20 * 60 * 1000;

function serializeFilters(f: ExploreFilterState): string {
  return JSON.stringify({
    sortBy: f.sortBy,
    minReviews: f.minReviews,
    mediaType: f.mediaType,
    animeMode: f.animeMode,
    genres: [...f.genres].sort(),
    country: f.country,
    language: f.language,
    duration: f.duration,
    decade: f.decade,
    ageMax: f.ageMax,
    ott: [...f.ott].sort(),
    selectFlag: f.selectFlag,
    familyFlag: f.familyFlag,
    awardsFlag: f.awardsFlag,
    categoryTag: f.categoryTag,
    franchiseId: f.franchiseId,
  });
}

function mergeUniqueTmdbItems(existing: any[], incoming: any[]): any[] {
  const seen = new Set(existing.map((it) => `${it.mediaType || 'movie'}:${it.tmdbId}`));
  const merged = [...existing];
  for (const it of incoming) {
    const k = `${it.mediaType || 'movie'}:${it.tmdbId}`;
    if (!seen.has(k)) {
      seen.add(k);
      merged.push(it);
    }
  }
  return merged;
}

const ExplorePosterCard = React.memo(
  ({ item, cardWidth }: { item: any; cardWidth: number }) => {
    const posterUrl = getTmdbImageUrl(item.posterPath, 'w342');
    const year = item.releaseDate ? item.releaseDate.substring(0, 4) : '';
    const typeLabel = item.mediaType === 'tv' ? 'Show' : 'Movie';
    const metaLine = year ? `${typeLabel} • ${year}` : typeLabel;

    return (
      <TouchableOpacity
        style={[styles.gridCard, { width: cardWidth }]}
        onPress={() =>
          router.push(`/media/${item.tmdbId}?type=${item.mediaType || 'movie'}` as any)
        }
        activeOpacity={0.82}
      >
      {posterUrl ? (
        <Image
          source={{ uri: posterUrl }}
          style={styles.posterImg}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={150}
        />
      ) : (
        <View style={[styles.posterImg, styles.posterPlaceholder]}>
          <Ionicons name="film-outline" size={28} color="#4B5563" />
        </View>
      )}
      <Text style={styles.cardTitle} numberOfLines={1}>
        {item.title}
      </Text>
      <Text style={styles.cardMeta} numberOfLines={1}>
        {metaLine}
      </Text>
    </TouchableOpacity>
  );
});

export interface ExploreGridViewProps {
  initialFilters: Partial<ExploreFilterState>;
  routeKey: string;
  sectionTitle?: string;
}

export function ExploreGridView({
  initialFilters,
  routeKey,
  sectionTitle,
}: ExploreGridViewProps) {
  const { contentWidth, gridColumns } = useResponsiveLayout();
  const cardWidth = Math.floor(
    (contentWidth - 28 - 12 * (gridColumns - 1)) / gridColumns
  );

  const buildMerged = useCallback(
    (): ExploreFilterState => ({
      ...DEFAULT_EXPLORE_FILTERS,
      ...initialFilters,
    }),
    [initialFilters]
  );

  const [filters, setFilters] = useState<ExploreFilterState>(buildMerged);
  const [syncedKey, setSyncedKey] = useState(routeKey);
  const [filterSheetVisible, setFilterSheetVisible] = useState(false);

  const [results, setResults] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [resolvedTitle, setResolvedTitle] = useState(sectionTitle || '');
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [paginationError, setPaginationError] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const reqIdRef = useRef(0);
  const listRef = useRef<FlatList<any>>(null);

  useEffect(() => {
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  // Re-sync filters when route changes
  useEffect(() => {
    if (abortRef.current) abortRef.current.abort();
    reqIdRef.current += 1;
    setResults([]);
    setPage(1);
    setTotalPages(1);
    setErrorMessage(null);
    setPaginationError(null);
    setIsLoading(true);
    setResolvedTitle(sectionTitle || '');
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
    setFilters(buildMerged());
    setSyncedKey(routeKey);
  }, [routeKey, sectionTitle, buildMerged]);

  const executeExplore = useCallback(
    async (active: ExploreFilterState, targetPage: number = 1, bypassCache: boolean = false) => {
      const cacheKey = serializeFilters(active);

      if (targetPage === 1 && !bypassCache) {
        const cached = clientExploreCache.get(cacheKey);
        if (cached && cached.expiresAt > Date.now()) {
          if (abortRef.current) abortRef.current.abort();
          reqIdRef.current += 1;
          setResults(cached.results);
          setPage(cached.page);
          setTotalPages(cached.totalPages);
          if (cached.franchiseName && !sectionTitle) {
            setResolvedTitle(cached.franchiseName);
          }
          setIsLoading(false);
          setIsLoadingMore(false);
          setErrorMessage(null);
          setPaginationError(null);
          return;
        }
      }

      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;
      const currentReqId = ++reqIdRef.current;

      if (targetPage === 1) {
        setIsLoading(true);
        setErrorMessage(null);
        setPaginationError(null);
      } else {
        setIsLoadingMore(true);
        setPaginationError(null);
      }

      try {
        const data = await accountService.getDiscovery(
          {
            category: active.franchiseId ? 'franchise' : 'explore',
            mediaType: active.mediaType,
            sortBy: active.sortBy,
            minReviews: active.minReviews,
            animeMode: active.animeMode,
            genres: active.genres,
            country: active.country,
            language: active.language,
            duration: active.duration,
            decade: active.decade,
            ageMax: active.ageMax,
            ott: active.ott,
            selectFlag: active.selectFlag,
            familyFlag: active.familyFlag,
            awardsFlag: active.awardsFlag,
            categoryTag: active.categoryTag,
            franchiseId: active.franchiseId,
            page: targetPage,
          },
          controller.signal
        );

        if (currentReqId !== reqIdRef.current) return;

        const incoming = Array.isArray(data?.results) ? data.results : [];
        const resPage = data?.page || targetPage;
        const resTotalPages = Math.max(1, data?.totalPages || 1);
        if (data?.franchiseName && !sectionTitle) {
          setResolvedTitle(data.franchiseName);
        }

        setPage(resPage);
        setTotalPages(resTotalPages);
        setErrorMessage(null);
        setPaginationError(null);

        setResults((prev) => {
          const nextList =
            targetPage === 1 ? incoming : mergeUniqueTmdbItems(prev, incoming);

          clientExploreCache.set(cacheKey, {
            results: nextList,
            page: resPage,
            totalPages: resTotalPages,
            franchiseName: data?.franchiseName,
            expiresAt: Date.now() + EXPLORE_CACHE_TTL_MS,
          });
          return nextList;
        });
      } catch (err: any) {
        if (err?.name === 'AbortError' || currentReqId !== reqIdRef.current) return;
        const msg = err?.message || 'Could not load titles. Please try again.';
        if (targetPage === 1) {
          setErrorMessage(msg);
          setResults([]);
        } else {
          setPaginationError(msg);
        }
      } finally {
        if (currentReqId === reqIdRef.current) {
          setIsLoading(false);
          setIsLoadingMore(false);
        }
      }
    },
    [sectionTitle]
  );

  useEffect(() => {
    if (syncedKey !== routeKey) return;
    executeExplore(filters, 1, false);
  }, [syncedKey, routeKey, filters, executeExplore]);

  const handleLoadMore = useCallback(() => {
    if (isLoading || isLoadingMore || errorMessage) return;
    if (page >= totalPages) return;
    executeExplore(filters, page + 1, true);
  }, [isLoading, isLoadingMore, errorMessage, page, totalPages, filters, executeExplore]);

  const activeFilterCount = countActiveExploreFilters(filters);

  const toggleFlag = (key: 'selectFlag' | 'familyFlag' | 'awardsFlag') => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
    setFilters((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const toggleHideAnimePill = () => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
    setFilters((prev) => ({
      ...prev,
      animeMode: prev.animeMode === 'hide' ? 'all' : 'hide',
    }));
  };

  const toggleHideTvPill = () => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
    setFilters((prev) => ({
      ...prev,
      mediaType: prev.mediaType === 'movie' ? 'all' : 'movie',
    }));
  };

  const toggleAnimePill = () => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
    setFilters((prev) => ({
      ...prev,
      animeMode: prev.animeMode === 'only' ? 'all' : 'only',
    }));
  };

  const renderFooter = () => {
    if (isLoadingMore) {
      return (
        <View style={styles.footerRow}>
          <ActivityIndicator size="small" color="#A855F7" />
          <Text style={styles.footerText}>Loading more...</Text>
        </View>
      );
    }
    if (paginationError) {
      return (
        <View style={styles.footerErrorBox}>
          <Text style={styles.footerErrorText}>{paginationError}</Text>
          <TouchableOpacity
            style={styles.smallRetryBtn}
            onPress={() => executeExplore(filters, page + 1, true)}
          >
            <Text style={styles.smallRetryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      );
    }
    if (results.length > 0 && page >= totalPages) {
      return (
        <View style={styles.footerRow}>
          <Text style={styles.footerMuted}>End of results</Text>
        </View>
      );
    }
    return null;
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <BrowseTopBar />

      {/* Section Title Context (when opened from Category / Genre / Country / Language / Franchise) */}
      {resolvedTitle ? (
        <View style={styles.titleContextRow}>
          <Text style={styles.contextHeading} numberOfLines={1}>
            {resolvedTitle}
          </Text>
        </View>
      ) : null}

      {/* Top Horizontal Quick Filter Pills Bar (Screenshots 5 & 9) */}
      <View style={styles.quickBarWrap}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.quickBarContent}
        >
          {/* Filters Modal Trigger */}
          <TouchableOpacity
            style={[
              styles.filtersTriggerPill,
              activeFilterCount > 0 && styles.filtersTriggerActive,
            ]}
            onPress={() => setFilterSheetVisible(true)}
            activeOpacity={0.78}
          >
            <Ionicons name="options-outline" size={16} color="#FFFFFF" />
            <Text style={styles.filtersTriggerText}>Filters</Text>
            {activeFilterCount > 0 ? (
              <View style={styles.filtersCountPill}>
                <Text style={styles.filtersCountText}>{activeFilterCount}</Text>
              </View>
            ) : null}
          </TouchableOpacity>

          {/* Hide Anime */}
          <TouchableOpacity
            style={[
              styles.quickPill,
              styles.hideAnimePillBorder,
              filters.animeMode === 'hide' && styles.hideAnimePillActive,
            ]}
            onPress={toggleHideAnimePill}
            activeOpacity={0.78}
          >
            <Ionicons
              name={filters.animeMode === 'hide' ? 'eye-off' : 'eye-off-outline'}
              size={15}
              color="#F87171"
            />
            <Text
              style={[
                styles.quickPillText,
                { color: filters.animeMode === 'hide' ? '#FECACA' : '#F87171' },
              ]}
            >
              Hide Anime
            </Text>
          </TouchableOpacity>

          {/* Hide TV Series */}
          <TouchableOpacity
            style={[
              styles.quickPill,
              styles.hideTvPillBorder,
              filters.mediaType === 'movie' && styles.hideTvPillActive,
            ]}
            onPress={toggleHideTvPill}
            activeOpacity={0.78}
          >
            <Ionicons
              name={filters.mediaType === 'movie' ? 'eye-off' : 'tv-outline'}
              size={15}
              color="#818CF8"
            />
            <Text
              style={[
                styles.quickPillText,
                { color: filters.mediaType === 'movie' ? '#E0E7FF' : '#818CF8' },
              ]}
            >
              Hide TV Series
            </Text>
          </TouchableOpacity>

          {/* Cineverse Select */}
          <TouchableOpacity
            style={[
              styles.quickPill,
              styles.selectPillBorder,
              filters.selectFlag && styles.selectPillActive,
            ]}
            onPress={() => toggleFlag('selectFlag')}
            activeOpacity={0.78}
          >
            <Ionicons
              name={filters.selectFlag ? 'checkbox' : 'square-outline'}
              size={15}
              color="#F59E0B"
            />
            <Text
              style={[
                styles.quickPillText,
                { color: filters.selectFlag ? '#FDE68A' : '#F59E0B' },
              ]}
            >
              Cineverse Select
            </Text>
          </TouchableOpacity>

          {/* Family Friendly */}
          <TouchableOpacity
            style={[
              styles.quickPill,
              styles.familyPillBorder,
              filters.familyFlag && styles.familyPillActive,
            ]}
            onPress={() => toggleFlag('familyFlag')}
            activeOpacity={0.78}
          >
            <Ionicons
              name={filters.familyFlag ? 'checkmark-circle' : 'square-outline'}
              size={16}
              color="#22C55E"
            />
            <Text
              style={[
                styles.quickPillText,
                { color: filters.familyFlag ? '#86EFAC' : '#4ADE80' },
              ]}
            >
              Family Friendly
            </Text>
          </TouchableOpacity>

          {/* Award Winner */}
          <TouchableOpacity
            style={[
              styles.quickPill,
              styles.awardPillBorder,
              filters.awardsFlag && styles.awardPillActive,
            ]}
            onPress={() => toggleFlag('awardsFlag')}
            activeOpacity={0.78}
          >
            <Ionicons
              name={filters.awardsFlag ? 'checkmark-circle' : 'square-outline'}
              size={16}
              color="#38BDF8"
            />
            <Text
              style={[
                styles.quickPillText,
                { color: filters.awardsFlag ? '#BAE6FD' : '#38BDF8' },
              ]}
            >
              Award Winner
            </Text>
          </TouchableOpacity>

          {/* Only Anime */}
          <TouchableOpacity
            style={[
              styles.quickPill,
              styles.animePillBorder,
              filters.animeMode === 'only' && styles.animePillActive,
            ]}
            onPress={toggleAnimePill}
            activeOpacity={0.78}
          >
            <Ionicons
              name={filters.animeMode === 'only' ? 'checkmark-circle' : 'sparkles-outline'}
              size={15}
              color="#F472B6"
            />
            <Text
              style={[
                styles.quickPillText,
                { color: filters.animeMode === 'only' ? '#FBCFE8' : '#F472B6' },
              ]}
            >
              Anime
            </Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Body Grid */}
      {isLoading && results.length === 0 ? (
        <ExploreGridSkeleton />
      ) : errorMessage ? (
        <View style={styles.centerState}>
          <Ionicons name="cloud-offline-outline" size={46} color="#EF4444" />
          <Text style={styles.emptyTitle}>Could not load titles</Text>
          <Text style={styles.stateText}>{errorMessage}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => executeExplore(filters, 1, true)}
          >
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : results.length === 0 ? (
        <View style={styles.centerState}>
          <Ionicons name="film-outline" size={46} color="#4B5563" />
          <Text style={styles.emptyTitle}>No matching titles</Text>
          <Text style={styles.stateText}>
            Try clearing or adjusting one of your active filters.
          </Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => setFilterSheetVisible(true)}
          >
            <Text style={styles.retryBtnText}>Adjust Filters</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <FlatList
          key={`explore-cols-${gridColumns}`}
          ref={listRef}
          data={results}
          numColumns={gridColumns}
          keyExtractor={(item, idx) =>
            `${item.mediaType || 'movie'}:${item.tmdbId}:${idx}`
          }
          renderItem={({ item }) => (
            <ExplorePosterCard item={item} cardWidth={cardWidth} />
          )}
          columnWrapperStyle={styles.columnWrap}
          contentContainerStyle={styles.gridContent}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.4}
          ListFooterComponent={renderFooter}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={7}
          removeClippedSubviews
          showsVerticalScrollIndicator={false}
        />
      )}

      <FilterBottomSheetModal
        visible={filterSheetVisible}
        initialFilters={filters}
        onClose={() => setFilterSheetVisible(false)}
        onApply={(nextFilters) => {
          setFilterSheetVisible(false);
          listRef.current?.scrollToOffset({ offset: 0, animated: false });
          setFilters(nextFilters);
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#09090D',
  },
  titleContextRow: {
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: 2,
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
  },
  contextHeading: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
  },
  quickBarWrap: {
    paddingVertical: 12,
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
  },
  quickBarContent: {
    paddingHorizontal: 14,
    alignItems: 'center',
    gap: 8,
  },
  filtersTriggerPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 7,
    backgroundColor: '#191920',
    borderWidth: 1,
    borderColor: '#2B2B36',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  filtersTriggerActive: {
    borderColor: '#8B5CF6',
    backgroundColor: '#221C35',
  },
  filtersTriggerText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  filtersCountPill: {
    backgroundColor: '#E5E7EB',
    borderRadius: 6,
    paddingHorizontal: 6,
    paddingVertical: 1,
  },
  filtersCountText: {
    color: '#111827',
    fontSize: 11,
    fontWeight: '800',
  },
  quickPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 13,
    paddingVertical: 8,
    backgroundColor: '#111116',
  },
  quickPillText: {
    fontSize: 13,
    fontWeight: '600',
  },
  hideAnimePillBorder: {
    borderColor: 'rgba(248, 113, 113, 0.35)',
  },
  hideAnimePillActive: {
    backgroundColor: 'rgba(248, 113, 113, 0.16)',
    borderColor: '#F87171',
  },
  hideTvPillBorder: {
    borderColor: 'rgba(129, 140, 248, 0.35)',
  },
  hideTvPillActive: {
    backgroundColor: 'rgba(129, 140, 248, 0.18)',
    borderColor: '#818CF8',
  },
  selectPillBorder: {
    borderColor: 'rgba(245, 158, 11, 0.35)',
  },
  selectPillActive: {
    backgroundColor: 'rgba(245, 158, 11, 0.16)',
    borderColor: '#F59E0B',
  },
  familyPillBorder: {
    borderColor: 'rgba(34, 197, 94, 0.35)',
  },
  familyPillActive: {
    backgroundColor: 'rgba(34, 197, 94, 0.16)',
    borderColor: '#22C55E',
  },
  awardPillBorder: {
    borderColor: 'rgba(56, 189, 248, 0.35)',
  },
  awardPillActive: {
    backgroundColor: 'rgba(56, 189, 248, 0.16)',
    borderColor: '#38BDF8',
  },
  animePillBorder: {
    borderColor: 'rgba(244, 114, 182, 0.35)',
  },
  animePillActive: {
    backgroundColor: 'rgba(244, 114, 182, 0.16)',
    borderColor: '#F472B6',
  },
  gridContent: {
    paddingHorizontal: 14,
    paddingBottom: 32,
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
  },
  columnWrap: {
    justifyContent: 'flex-start',
    gap: 12,
    marginBottom: 18,
  },
  gridCard: {
    flexShrink: 0,
  },
  posterImg: {
    width: '100%',
    aspectRatio: 2 / 3,
    borderRadius: 12,
    backgroundColor: '#14141B',
  },
  posterPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#22222C',
  },
  cardTitle: {
    color: '#F3F4F6',
    fontSize: 14,
    fontWeight: '700',
    marginTop: 8,
  },
  cardMeta: {
    color: '#9CA3AF',
    fontSize: 12,
    marginTop: 2,
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
    gap: 10,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 4,
  },
  stateText: {
    color: '#9CA3AF',
    fontSize: 13.5,
    textAlign: 'center',
    lineHeight: 19,
  },
  retryBtn: {
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    marginTop: 8,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  footerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    gap: 8,
  },
  footerText: {
    color: '#9CA3AF',
    fontSize: 13,
  },
  footerMuted: {
    color: '#6B7280',
    fontSize: 12,
  },
  footerErrorBox: {
    alignItems: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  footerErrorText: {
    color: '#EF4444',
    fontSize: 12.5,
  },
  smallRetryBtn: {
    backgroundColor: '#241F38',
    borderWidth: 1,
    borderColor: '#8B5CF6',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
  },
  smallRetryText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
});
