import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import {
  accountService,
  FollowingActivityItem,
  RankedDiscoveryItem,
} from '../../services/accountService';
import { storage } from '../../utils/storage';
import { ContentResultCard } from '../common/SearchResultCards';
import { FollowingActivityCard, RankedMediaCard } from '../common/DiscoveryCards';
import { FeedListSkeleton } from './BrowseSkeletons';
import {
  DISCOVERY_CATEGORY_META,
  DiscoveryCategorySlug,
  DiscoveryMediaFilter,
  DiscoverySortOption,
  AnimeFilterMode,
  normalizeDiscoveryCategory,
  MONTH_OPTIONS,
} from '../../constants/discovery';

interface CachedDiscoveryState {
  results: any[];
  page: number;
  totalPages: number;
  totalResults: number;
  followingCount?: number | null;
  expiresAt: number;
}

const clientDiscoveryCache = new Map<string, CachedDiscoveryState>();

interface DiscoveryFilterState {
  routeKey: string;
  value: string;
  mediaType: DiscoveryMediaFilter;
  animeMode: AnimeFilterMode;
  sortBy: DiscoverySortOption;
  month: number;
  year: number;
}

function getDiscoveryCacheKey(
  slug: DiscoveryCategorySlug,
  filters: DiscoveryFilterState,
  userId?: string
): string {
  if (slug === 'following-activity') {
    return `${slug}:${userId || 'anon'}:${filters.mediaType}:${filters.animeMode}`;
  }
  if (slug === 'monthly-ranking') {
    return `${slug}:${filters.year}-${filters.month}:${filters.mediaType}:${filters.animeMode}`;
  }
  if (slug === 'top-100') {
    return `${slug}:${filters.mediaType}:${filters.animeMode}`;
  }
  return `${slug}:${filters.value}:${filters.mediaType}:${filters.animeMode}:${filters.sortBy}`;
}

function getDiscoveryTtlMs(slug: DiscoveryCategorySlug): number {
  if (slug === 'following-activity') return 2 * 60 * 1000;
  if (slug === 'monthly-ranking') return 20 * 60 * 1000;
  return 30 * 60 * 1000;
}

function getDiscoveryItemUniqueKey(item: any, slug: DiscoveryCategorySlug): string {
  if (slug === 'following-activity') {
    return `act:${item._id || `${item.activityType}-${item.tmdbId}-${item.createdAt}`}`;
  }
  if (slug === 'monthly-ranking' || slug === 'top-100') {
    return `rank:${item.mediaType || 'movie'}:${item.tmdbId}:s${item.seasonNumber || 0}`;
  }
  return `disc:${item.mediaType || 'movie'}:${item.tmdbId || item.id}`;
}

function mergeUniqueDiscoveryResults(
  existing: any[],
  incoming: any[],
  slug: DiscoveryCategorySlug
): any[] {
  const seen = new Set(existing.map((it) => getDiscoveryItemUniqueKey(it, slug)));
  const merged = [...existing];
  for (const item of incoming) {
    const key = getDiscoveryItemUniqueKey(item, slug);
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(item);
    }
  }
  return merged;
}

function firstParam(val?: string | string[]): string | undefined {
  return Array.isArray(val) ? val[0] : val;
}

export interface DiscoveryFeedViewProps {
  rawCategory?: string | string[];
  rawValue?: string | string[];
  rawMediaType?: string | string[];
  rawSortBy?: string | string[];
  rawMonth?: string | string[];
  rawYear?: string | string[];
}

export function DiscoveryFeedView({
  rawCategory,
  rawValue,
  rawMediaType,
  rawSortBy,
  rawMonth,
  rawYear,
}: DiscoveryFeedViewProps) {
  const categoryParam = firstParam(rawCategory);
  const valueParam = firstParam(rawValue);
  const mediaParam = firstParam(rawMediaType);
  const sortParam = firstParam(rawSortBy);
  const monthParam = firstParam(rawMonth);
  const yearParam = firstParam(rawYear);

  const discoverySlug = normalizeDiscoveryCategory(categoryParam);
  const discoveryMeta = discoverySlug ? DISCOVERY_CATEGORY_META[discoverySlug] : null;

  const currentYear = new Date().getFullYear();
  const currentMonth = new Date().getMonth() + 1;
  const currentRouteKey = `${discoverySlug || 'invalid'}|${valueParam || ''}|${mediaParam || ''}|${sortParam || ''}|${yearParam || ''}|${monthParam || ''}`;

  const [filters, setFilters] = useState<DiscoveryFilterState>(() => ({
    routeKey: currentRouteKey,
    value: valueParam || discoveryMeta?.defaultValue || '',
    mediaType:
      mediaParam === 'movie' || mediaParam === 'tv' || mediaParam === 'all'
        ? mediaParam
        : 'all',
    animeMode: 'all',
    sortBy:
      sortParam === 'rating' || sortParam === 'newest' || sortParam === 'popularity'
        ? sortParam
        : 'popularity',
    month: monthParam ? parseInt(monthParam, 10) || currentMonth : currentMonth,
    year: yearParam ? parseInt(yearParam, 10) || currentYear : currentYear,
  }));

  const [results, setResults] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [paginationError, setPaginationError] = useState<string | null>(null);
  const [requiresAuth, setRequiresAuth] = useState(false);
  const [followingCount, setFollowingCount] = useState<number | null>(null);

  const abortControllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const listRef = useRef<FlatList<any>>(null);

  useEffect(() => {
    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, []);

  // Sync filters when route params change
  useEffect(() => {
    if (!discoverySlug) {
      setIsLoading(false);
      return;
    }
    const meta = DISCOVERY_CATEGORY_META[discoverySlug];
    if (abortControllerRef.current) abortControllerRef.current.abort();
    requestIdRef.current += 1;

    setResults([]);
    setPage(1);
    setTotalPages(1);
    setErrorMessage(null);
    setPaginationError(null);
    setRequiresAuth(false);
    setFollowingCount(null);
    setIsLoading(true);
    listRef.current?.scrollToOffset({ offset: 0, animated: false });

    setFilters({
      routeKey: currentRouteKey,
      value: valueParam || meta.defaultValue || '',
      mediaType:
        mediaParam === 'movie' || mediaParam === 'tv' || mediaParam === 'all'
          ? mediaParam
          : 'all',
      animeMode: 'all',
      sortBy:
        sortParam === 'rating' || sortParam === 'newest' || sortParam === 'popularity'
          ? sortParam
          : 'popularity',
      month: monthParam ? parseInt(monthParam, 10) || currentMonth : currentMonth,
      year: yearParam ? parseInt(yearParam, 10) || currentYear : currentYear,
    });
  }, [
    discoverySlug,
    currentRouteKey,
    valueParam,
    mediaParam,
    sortParam,
    monthParam,
    yearParam,
    currentMonth,
    currentYear,
  ]);

  const executeDiscovery = useCallback(
    async (
      slug: DiscoveryCategorySlug,
      activeFilters: DiscoveryFilterState,
      targetPage: number = 1,
      bypassCache: boolean = false
    ) => {
      const currentUser = slug === 'following-activity' ? await storage.getUser() : null;
      const cacheKey = getDiscoveryCacheKey(slug, activeFilters, currentUser?._id);

      if (targetPage === 1 && !bypassCache) {
        const cached = clientDiscoveryCache.get(cacheKey);
        if (cached && cached.expiresAt > Date.now()) {
          if (abortControllerRef.current) abortControllerRef.current.abort();
          requestIdRef.current += 1;
          setResults(cached.results);
          setPage(cached.page);
          setTotalPages(cached.totalPages);
          setFollowingCount(cached.followingCount ?? null);
          setRequiresAuth(false);
          setIsLoading(false);
          setIsLoadingMore(false);
          setErrorMessage(null);
          setPaginationError(null);
          return;
        }
      }

      if (abortControllerRef.current) abortControllerRef.current.abort();
      const controller = new AbortController();
      abortControllerRef.current = controller;
      requestIdRef.current += 1;
      const currentReqId = requestIdRef.current;

      if (targetPage === 1) {
        setIsLoading(true);
        setErrorMessage(null);
        setPaginationError(null);
        setRequiresAuth(false);
      } else {
        setIsLoadingMore(true);
        setPaginationError(null);
      }

      try {
        const data = await accountService.getDiscovery(
          {
            category: slug,
            value: activeFilters.value || undefined,
            mediaType: activeFilters.mediaType,
            animeMode: activeFilters.animeMode,
            sortBy: activeFilters.sortBy,
            month: slug === 'monthly-ranking' ? activeFilters.month : undefined,
            year: slug === 'monthly-ranking' ? activeFilters.year : undefined,
            page: targetPage,
          },
          controller.signal
        );

        if (currentReqId !== requestIdRef.current) return;

        const incoming = Array.isArray(data?.results) ? data.results : [];
        const resPage = data?.page || targetPage;
        const resTotalPages = Math.max(1, data?.totalPages || 1);
        const resTotalResults = data?.totalResults || incoming.length;
        const nextFollowingCount =
          typeof data?.followingCount === 'number' ? data.followingCount : null;

        setPage(resPage);
        setTotalPages(resTotalPages);
        setFollowingCount(nextFollowingCount);
        setRequiresAuth(Boolean(data?.requiresAuth));
        setErrorMessage(null);
        setPaginationError(null);

        setResults((prev) => {
          const nextList =
            targetPage === 1
              ? incoming
              : mergeUniqueDiscoveryResults(prev, incoming, slug);

          clientDiscoveryCache.set(cacheKey, {
            results: nextList,
            page: resPage,
            totalPages: resTotalPages,
            totalResults: resTotalResults,
            followingCount: nextFollowingCount,
            expiresAt: Date.now() + getDiscoveryTtlMs(slug),
          });

          return nextList;
        });
      } catch (err: any) {
        if (err?.name === 'AbortError' || currentReqId !== requestIdRef.current) {
          return;
        }
        if (err?.status === 401 || err?.data?.requiresAuth) {
          setRequiresAuth(true);
          setResults([]);
          setErrorMessage(null);
          return;
        }
        const msg = err?.message || 'Unable to load discovery feed. Please try again.';
        if (targetPage === 1) {
          setErrorMessage(msg);
          setResults([]);
        } else {
          setPaginationError(msg);
        }
      } finally {
        if (currentReqId === requestIdRef.current) {
          setIsLoading(false);
          setIsLoadingMore(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (!discoverySlug) return;
    if (filters.routeKey !== currentRouteKey) return;
    executeDiscovery(discoverySlug, filters, 1, false);
  }, [discoverySlug, filters, currentRouteKey, executeDiscovery]);

  const updateFilter = useCallback((patch: Partial<DiscoveryFilterState>) => {
    listRef.current?.scrollToOffset({ offset: 0, animated: false });
    setFilters((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleLoadMore = useCallback(() => {
    if (!discoverySlug) return;
    if (isLoading || isLoadingMore || errorMessage || requiresAuth) return;
    if (page >= totalPages) return;
    executeDiscovery(discoverySlug, filters, page + 1, true);
  }, [
    discoverySlug,
    filters,
    isLoading,
    isLoadingMore,
    errorMessage,
    requiresAuth,
    page,
    totalPages,
    executeDiscovery,
  ]);

  const handlePressContent = useCallback((item: any) => {
    const seasonQuery =
      item.mediaType === 'tv' && item.seasonNumber ? `&season=${item.seasonNumber}` : '';
    router.push(`/media/${item.tmdbId}?type=${item.mediaType || 'movie'}${seasonQuery}` as any);
  }, []);

  const handlePressActivity = useCallback((item: FollowingActivityItem) => {
    if (item.activityType === 'collection' && item.collectionId) {
      router.push(`/collection/${item.collectionId}` as any);
      return;
    }
    if (item.tmdbId) {
      const seasonQuery =
        item.mediaType === 'tv' && item.seasonNumber ? `&season=${item.seasonNumber}` : '';
      router.push(`/media/${item.tmdbId}?type=${item.mediaType || 'movie'}${seasonQuery}` as any);
    }
  }, []);

  const handlePressActor = useCallback((actorId: string) => {
    router.push(`/user/${actorId}` as any);
  }, []);

  const renderItem = useCallback(
    ({ item }: { item: any }) => {
      if (!discoverySlug) return null;
      if (discoverySlug === 'following-activity') {
        return (
          <FollowingActivityCard
            item={item as FollowingActivityItem}
            onPressItem={handlePressActivity}
            onPressActor={handlePressActor}
          />
        );
      }
      if (discoverySlug === 'monthly-ranking' || discoverySlug === 'top-100') {
        return (
          <RankedMediaCard
            item={item as RankedDiscoveryItem}
            onPress={handlePressContent}
          />
        );
      }
      return <ContentResultCard item={item} onPress={handlePressContent} />;
    },
    [discoverySlug, handlePressActivity, handlePressActor, handlePressContent]
  );

  const keyExtractor = useCallback(
    (item: any, index: number) => {
      if (!discoverySlug) return String(index);
      return `${getDiscoveryItemUniqueKey(item, discoverySlug)}:${index}`;
    },
    [discoverySlug]
  );

  const renderFooter = () => {
    if (isLoadingMore) {
      return (
        <View style={styles.footerLoading}>
          <ActivityIndicator size="small" color="#A855F7" />
          <Text style={styles.footerText}>Loading more results...</Text>
        </View>
      );
    }
    if (paginationError && discoverySlug) {
      return (
        <View style={styles.footerError}>
          <Text style={styles.footerErrorText}>{paginationError}</Text>
          <TouchableOpacity
            style={styles.retrySmallBtn}
            onPress={() => executeDiscovery(discoverySlug, filters, page + 1, true)}
          >
            <Text style={styles.retrySmallBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      );
    }
    if (results.length > 0 && page >= totalPages) {
      return (
        <View style={styles.footerEnd}>
          <Text style={styles.footerEndText}>End of results</Text>
        </View>
      );
    }
    return null;
  };

  if (!discoverySlug || !discoveryMeta) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity
            onPress={() => router.back()}
            style={styles.iconBtn}
            activeOpacity={0.7}
          >
            <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <View style={styles.headerCenter}>
            <Text style={styles.title}>Browse By</Text>
          </View>
          <TouchableOpacity
            onPress={() => router.push('/search')}
            style={styles.iconBtn}
            activeOpacity={0.7}
          >
            <Ionicons name="search-outline" size={21} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        <View style={styles.centerContainer}>
          <Ionicons name="compass-outline" size={50} color="#6B7280" />
          <Text style={styles.emptyTitle}>Category not available</Text>
          <Text style={styles.emptySubtitle}>
            "{categoryParam || 'unknown'}" is not a supported discovery category.
          </Text>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => router.back()}
            activeOpacity={0.8}
          >
            <Text style={styles.primaryBtnText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const subOptions: { value: string; label: string }[] = [];

  const yearChoices = [currentYear, currentYear - 1, currentYear - 2];
  const activeMonthLabel =
    MONTH_OPTIONS.find((m) => m.value === filters.month)?.label || '';
  const subtitleText =
    discoverySlug === 'monthly-ranking'
      ? `${activeMonthLabel} ${filters.year} • Cineverse Meter`
      : discoveryMeta.subtitle;

  return (
    <SafeAreaView style={styles.container}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.iconBtn}
          activeOpacity={0.7}
        >
          <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <View style={styles.headerCenter}>
          <Text style={styles.title} numberOfLines={1}>
            {discoveryMeta.title}
          </Text>
          <Text style={styles.subtitle} numberOfLines={1}>
            {subtitleText}
          </Text>
        </View>
        <TouchableOpacity
          onPress={() => router.push('/search')}
          style={styles.iconBtn}
          activeOpacity={0.7}
        >
          <Ionicons name="search-outline" size={21} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* Sub-filter Chips */}
      {subOptions.length > 0 ? (
        <View style={styles.chipsRow}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsContainer}
          >
            {subOptions.map((opt) => {
              const active = filters.value === opt.value;
              return (
                <TouchableOpacity
                  key={opt.value}
                  style={[styles.pill, active && styles.pillActive]}
                  onPress={() => updateFilter({ value: opt.value })}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.pillText, active && styles.pillTextActive]}>
                    {opt.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* Month & Year Picker Row for Monthly Ranking */}
      {discoverySlug === 'monthly-ranking' ? (
        <View style={styles.chipsRow}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsContainer}
          >
            {yearChoices.map((yr) => {
              const active = filters.year === yr;
              return (
                <TouchableOpacity
                  key={`yr-${yr}`}
                  style={[styles.pill, active && styles.pillYearActive]}
                  onPress={() => updateFilter({ year: yr })}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.pillText, active && styles.pillTextActive]}>
                    {yr}
                  </Text>
                </TouchableOpacity>
              );
            })}
            <View style={styles.pillDivider} />
            {MONTH_OPTIONS.map((m) => {
              const active = filters.month === m.value;
              return (
                <TouchableOpacity
                  key={`mo-${m.value}`}
                  style={[styles.pill, active && styles.pillActive]}
                  onPress={() => updateFilter({ month: m.value })}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.pillText, active && styles.pillTextActive]}>
                    {m.label}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* Media Type & Sort Controls */}
      {discoveryMeta.supportsMediaFilter || discoveryMeta.supportsSort ? (
        <View style={styles.controlsRow}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.chipsContainer}
          >
            {discoveryMeta.supportsMediaFilter
              ? (
                  [
                    { value: 'all', label: 'All' },
                    { value: 'movie', label: 'Movies' },
                    { value: 'tv', label: 'TV Shows' },
                  ] as const
                ).map((m) => {
                  const active = filters.mediaType === m.value;
                  return (
                    <TouchableOpacity
                      key={m.value}
                      style={[styles.smallPill, active && styles.smallPillActive]}
                      onPress={() => updateFilter({ mediaType: m.value })}
                      activeOpacity={0.75}
                    >
                      <Text
                        style={[
                          styles.smallPillText,
                          active && styles.smallPillTextActive,
                        ]}
                      >
                        {m.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              : null}

            {discoveryMeta.supportsMediaFilter ? (
              <>
                <View style={styles.pillDivider} />
                <TouchableOpacity
                  style={[
                    styles.smallPill,
                    filters.animeMode === 'hide' && styles.hidePillActive,
                  ]}
                  onPress={() =>
                    updateFilter({
                      animeMode: filters.animeMode === 'hide' ? 'all' : 'hide',
                    })
                  }
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.smallPillText,
                      filters.animeMode === 'hide' && styles.hidePillTextActive,
                    ]}
                  >
                    Hide Anime
                  </Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.smallPill,
                    filters.mediaType === 'movie' && styles.hideTvPillActive,
                  ]}
                  onPress={() =>
                    updateFilter({
                      mediaType: filters.mediaType === 'movie' ? 'all' : 'movie',
                    })
                  }
                  activeOpacity={0.75}
                >
                  <Text
                    style={[
                      styles.smallPillText,
                      filters.mediaType === 'movie' && styles.hideTvPillTextActive,
                    ]}
                  >
                    Hide TV Series
                  </Text>
                </TouchableOpacity>
              </>
            ) : null}

            {discoveryMeta.supportsMediaFilter && discoveryMeta.supportsSort ? (
              <View style={styles.pillDivider} />
            ) : null}

            {discoveryMeta.supportsSort
              ? (
                  [
                    { value: 'popularity', label: 'Popular' },
                    { value: 'rating', label: 'Top Rated' },
                    { value: 'newest', label: 'Newest' },
                  ] as const
                ).map((s) => {
                  const active = filters.sortBy === s.value;
                  return (
                    <TouchableOpacity
                      key={s.value}
                      style={[styles.smallPill, active && styles.smallPillActive]}
                      onPress={() => updateFilter({ sortBy: s.value })}
                      activeOpacity={0.75}
                    >
                      <Text
                        style={[
                          styles.smallPillText,
                          active && styles.smallPillTextActive,
                        ]}
                      >
                        {s.label}
                      </Text>
                    </TouchableOpacity>
                  );
                })
              : null}
          </ScrollView>
        </View>
      ) : null}

      {/* Body */}
      {requiresAuth ? (
        <View style={styles.centerContainer}>
          <Ionicons name="lock-closed-outline" size={48} color="#A78BFA" />
          <Text style={styles.emptyTitle}>Sign in to view Following Activity</Text>
          <Text style={styles.emptySubtitle}>
            Follow reviewers and curators to see their latest reviews and public collections here.
          </Text>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => router.push('/(auth)/login' as any)}
            activeOpacity={0.8}
          >
            <Text style={styles.primaryBtnText}>Sign In</Text>
          </TouchableOpacity>
        </View>
      ) : isLoading && results.length === 0 ? (
        <FeedListSkeleton
          ranked={
            discoverySlug === 'monthly-ranking' || discoverySlug === 'top-100'
          }
        />
      ) : errorMessage ? (
        <View style={styles.centerContainer}>
          <Ionicons name="cloud-offline-outline" size={48} color="#EF4444" />
          <Text style={styles.emptyTitle}>Could not load feed</Text>
          <Text style={styles.emptySubtitle}>{errorMessage}</Text>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => executeDiscovery(discoverySlug, filters, 1, true)}
            activeOpacity={0.8}
          >
            <Ionicons name="refresh" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
            <Text style={styles.primaryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : results.length === 0 ? (
        <View style={styles.centerContainer}>
          <Ionicons
            name={
              discoverySlug === 'following-activity'
                ? 'people-outline'
                : discoverySlug === 'monthly-ranking' || discoverySlug === 'top-100'
                ? 'trophy-outline'
                : 'film-outline'
            }
            size={48}
            color="#4B5563"
          />
          <Text style={styles.emptyTitle}>
            {discoverySlug === 'following-activity'
              ? followingCount === 0
                ? "You aren't following anyone yet"
                : 'No recent activity yet'
              : discoverySlug === 'monthly-ranking'
              ? `No Cineverse ratings in ${activeMonthLabel} ${filters.year}`
              : discoverySlug === 'top-100'
              ? 'No Cineverse rankings yet'
              : 'No titles found'}
          </Text>
          <Text style={styles.emptySubtitle}>
            {discoverySlug === 'following-activity'
              ? followingCount === 0
                ? 'Search for Cineverse members to follow and see their reviews and collections here.'
                : 'Accounts you follow have not posted reviews or public collections yet.'
              : discoverySlug === 'monthly-ranking' || discoverySlug === 'top-100'
              ? 'Rankings update automatically as Cineverse members submit real reviews.'
              : 'Try adjusting your media filter or switching options above.'}
          </Text>
          {discoverySlug === 'following-activity' && followingCount === 0 ? (
            <TouchableOpacity
              style={styles.primaryBtn}
              onPress={() => router.push('/search')}
              activeOpacity={0.8}
            >
              <Ionicons name="search" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
              <Text style={styles.primaryBtnText}>Find Users</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={results}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          contentContainerStyle={styles.resultsList}
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.4}
          ListFooterComponent={renderFooter}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={7}
          removeClippedSubviews
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0B0F',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1A1A22',
    gap: 10,
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#13131B',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#232330',
  },
  headerCenter: {
    flex: 1,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '800',
  },
  subtitle: {
    color: '#888899',
    fontSize: 12,
    marginTop: 2,
  },
  chipsRow: {
    borderBottomWidth: 1,
    borderBottomColor: '#171720',
    paddingVertical: 10,
    backgroundColor: '#0B0B0F',
  },
  controlsRow: {
    borderBottomWidth: 1,
    borderBottomColor: '#171720',
    paddingVertical: 8,
    backgroundColor: '#0E0E14',
  },
  chipsContainer: {
    paddingHorizontal: 14,
    alignItems: 'center',
    gap: 8,
  },
  pill: {
    backgroundColor: '#15151D',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#262633',
  },
  pillActive: {
    backgroundColor: '#8B5CF6',
    borderColor: '#8B5CF6',
  },
  pillYearActive: {
    backgroundColor: '#2E1065',
    borderColor: '#8B5CF6',
  },
  pillText: {
    color: '#9CA3AF',
    fontSize: 12.5,
    fontWeight: '600',
  },
  pillTextActive: {
    color: '#FFFFFF',
  },
  smallPill: {
    backgroundColor: '#15151D',
    paddingHorizontal: 12,
    paddingVertical: 5,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#262633',
  },
  smallPillActive: {
    backgroundColor: '#241F38',
    borderColor: '#8B5CF6',
  },
  smallPillText: {
    color: '#888899',
    fontSize: 12,
    fontWeight: '600',
  },
  smallPillTextActive: {
    color: '#DDD6FE',
  },
  pillDivider: {
    width: 1,
    height: 18,
    backgroundColor: '#262633',
    marginHorizontal: 2,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 32,
  },
  loadingText: {
    color: '#888899',
    marginTop: 12,
    fontSize: 14,
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 14,
    textAlign: 'center',
  },
  emptySubtitle: {
    color: '#777788',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    marginTop: 16,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  resultsList: {
    padding: 16,
    paddingBottom: 32,
  },
  footerLoading: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 18,
    gap: 10,
  },
  footerText: {
    color: '#9CA3AF',
    fontSize: 13,
  },
  footerError: {
    alignItems: 'center',
    paddingVertical: 16,
    gap: 8,
  },
  footerErrorText: {
    color: '#EF4444',
    fontSize: 12.5,
    textAlign: 'center',
  },
  retrySmallBtn: {
    backgroundColor: '#241F38',
    borderWidth: 1,
    borderColor: '#8B5CF6',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 14,
  },
  retrySmallBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  hidePillActive: {
    backgroundColor: 'rgba(248, 113, 113, 0.16)',
    borderColor: '#F87171',
  },
  hidePillTextActive: {
    color: '#FECACA',
  },
  hideTvPillActive: {
    backgroundColor: 'rgba(129, 140, 248, 0.18)',
    borderColor: '#818CF8',
  },
  hideTvPillTextActive: {
    color: '#E0E7FF',
  },
  footerEnd: {
    alignItems: 'center',
    paddingVertical: 16,
  },
  footerEndText: {
    color: '#6B7280',
    fontSize: 12,
    fontWeight: '500',
  },
});
