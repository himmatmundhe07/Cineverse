import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  ActivityIndicator,
  ScrollView,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { accountService } from '../src/services/accountService';
import { useUserActivity } from '../src/context/UserActivityContext';
import { storage } from '../src/utils/storage';
import { DEVICE_PROFILE } from '../src/utils/deviceTier';
import { PersonCard } from '../src/components/common/PersonCard';
import { FeedListSkeleton } from '../src/components/discovery/BrowseSkeletons';
import {
  ContentResultCard,
  CollectionResultCard,
  UserResultCard,
} from '../src/components/common/SearchResultCards';

type SearchCategory = 'content' | 'collections' | 'people' | 'users';

const RECENT_SEARCHES_KEY = '@cineverse_recent_searches';

const CACHE_TTL_MS: Record<SearchCategory, number> = {
  content: 5 * 60 * 1000,     // 5 minutes
  people: 30 * 60 * 1000,     // 30 minutes
  collections: 3 * 60 * 1000, // 3 minutes
  users: 2 * 60 * 1000,       // 2 minutes
};

interface CachedSearchState {
  results: any[];
  page: number;
  totalPages: number;
  totalResults: number;
  expiresAt: number;
}

// Persistent in-memory search cache shared across category switches
const clientSearchCache = new Map<string, CachedSearchState>();

function getSearchCacheKey(category: SearchCategory, q: string) {
  return `${category}:${q.trim().replace(/\s+/g, ' ').toLowerCase()}`;
}

function getItemUniqueKey(item: any, category: SearchCategory): string {
  if (category === 'content') {
    return `${item.mediaType || 'movie'}:${item.tmdbId || item.id}`;
  }
  if (category === 'people') {
    return `person:${item.id || item.tmdbId}`;
  }
  if (category === 'collections') {
    return `col:${item._id || item.id}`;
  }
  return `user:${item._id || item.id}`;
}

function mergeUniqueResults(existing: any[], incoming: any[], category: SearchCategory): any[] {
  const seen = new Set(existing.map((it) => getItemUniqueKey(it, category)));
  const merged = [...existing];
  for (const item of incoming) {
    const key = getItemUniqueKey(item, category);
    if (!seen.has(key)) {
      seen.add(key);
      merged.push(item);
    }
  }
  return merged;
}

export default function SearchScreen() {
  const { toggleSaveCollection } = useUserActivity();

  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<SearchCategory>('content');
  const [recentSearches, setRecentSearches] = useState<string[]>([]);

  const [results, setResults] = useState<any[]>([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  const [isTyping, setIsTyping] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [paginationError, setPaginationError] = useState<string | null>(null);

  const debounceTimer = useRef<any>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const listRef = useRef<FlatList<any>>(null);

  // Load recent searches from AsyncStorage on mount
  useEffect(() => {
    const loadRecentSearches = async () => {
      try {
        const stored = await AsyncStorage.getItem(RECENT_SEARCHES_KEY);
        if (stored) {
          const parsed = JSON.parse(stored);
          if (Array.isArray(parsed)) setRecentSearches(parsed);
        }
      } catch (err) {
        console.error('Failed to load recent searches:', err);
      }
    };
    loadRecentSearches();

    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
      if (abortControllerRef.current) abortControllerRef.current.abort();
    };
  }, []);

  const saveRecentSearch = useCallback(async (term: string) => {
    const trimmed = term.trim();
    if (!trimmed || trimmed.length < 2) return;
    try {
      setRecentSearches((prev) => {
        const updated = [
          trimmed,
          ...prev.filter((s) => s.toLowerCase() !== trimmed.toLowerCase()),
        ].slice(0, 10);
        AsyncStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated)).catch(() => {});
        return updated;
      });
    } catch (err) {
      console.error('Failed to save recent search:', err);
    }
  }, []);

  const removeRecentSearch = useCallback(async (termToRemove: string) => {
    try {
      setRecentSearches((prev) => {
        const updated = prev.filter((s) => s !== termToRemove);
        AsyncStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated)).catch(() => {});
        return updated;
      });
    } catch (err) {
      console.error('Failed to remove recent search:', err);
    }
  }, []);

  const clearAllRecentSearches = useCallback(async () => {
    try {
      setRecentSearches([]);
      await AsyncStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch (err) {
      console.error('Failed to clear recent searches:', err);
    }
  }, []);

  // Core search executor with request cancellation + stale response guard + cache
  const executeSearch = useCallback(
    async (
      rawTerm: string,
      category: SearchCategory,
      targetPage: number = 1,
      bypassCache: boolean = false
    ) => {
      const normalized = rawTerm.trim().replace(/\s+/g, ' ');
      if (!normalized) {
        setResults([]);
        setPage(1);
        setTotalPages(1);
        setHasSearched(false);
        setIsLoading(false);
        setIsLoadingMore(false);
        setIsTyping(false);
        setErrorMessage(null);
        setPaginationError(null);
        return;
      }

      const cacheKey = getSearchCacheKey(category, normalized);

      // Page 1 cache hit check
      if (targetPage === 1 && !bypassCache) {
        const cached = clientSearchCache.get(cacheKey);
        if (cached && cached.expiresAt > Date.now()) {
          if (abortControllerRef.current) {
            abortControllerRef.current.abort();
          }
          requestIdRef.current += 1;
          setResults(cached.results);
          setPage(cached.page);
          setTotalPages(cached.totalPages);
          setHasSearched(true);
          setIsLoading(false);
          setIsTyping(false);
          setErrorMessage(null);
          setPaginationError(null);
          return;
        }
      }

      // Cancel previous in-flight request if starting fresh page 1
      if (targetPage === 1 && abortControllerRef.current) {
        abortControllerRef.current.abort();
      }

      const controller = new AbortController();
      abortControllerRef.current = controller;
      const currentReqId = ++requestIdRef.current;

      if (targetPage === 1) {
        setIsLoading(true);
        setErrorMessage(null);
        setPaginationError(null);
      } else {
        setIsLoadingMore(true);
        setPaginationError(null);
      }
      setIsTyping(false);

      try {
        const res = await accountService.globalSearch(
          normalized,
          category,
          targetPage,
          controller.signal
        );

        // Ignore outdated responses if a newer query or category took precedence
        if (currentReqId !== requestIdRef.current) return;

        const incoming = Array.isArray(res.results) ? res.results : [];
        const resPage = res.page || targetPage;
        const resTotalPages = res.totalPages || 1;
        const resTotalResults = res.totalResults || incoming.length;

        setHasSearched(true);
        setPage(resPage);
        setTotalPages(resTotalPages);

        setResults((prev) => {
          const nextList =
            targetPage === 1
              ? mergeUniqueResults([], incoming, category)
              : mergeUniqueResults(prev, incoming, category);

          // Store aggregated pages in client cache
          clientSearchCache.set(cacheKey, {
            results: nextList,
            page: resPage,
            totalPages: resTotalPages,
            totalResults: resTotalResults,
            expiresAt: Date.now() + CACHE_TTL_MS[category],
          });

          return nextList;
        });
      } catch (err: any) {
        if (err?.name === 'AbortError' || currentReqId !== requestIdRef.current) {
          return;
        }
        const msg = err?.message || 'Unable to load search results. Please try again.';
        if (targetPage === 1) {
          setErrorMessage(msg);
          setResults([]);
          setHasSearched(true);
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

  // Debounced search effect (380ms) on query or category change
  useEffect(() => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);

    const trimmed = query.trim();
    if (!trimmed) {
      if (abortControllerRef.current) abortControllerRef.current.abort();
      requestIdRef.current += 1;
      setResults([]);
      setPage(1);
      setTotalPages(1);
      setHasSearched(false);
      setIsLoading(false);
      setIsLoadingMore(false);
      setIsTyping(false);
      setErrorMessage(null);
      setPaginationError(null);
      return;
    }

    // Avoid unnecessary requests for 1-character queries unless user hits Search button
    if (trimmed.length < 2) {
      setIsTyping(false);
      setIsLoading(false);
      return;
    }

    // Check cache immediately before showing typing/loading state
    const cacheKey = getSearchCacheKey(activeCategory, trimmed);
    const cached = clientSearchCache.get(cacheKey);
    if (cached && cached.expiresAt > Date.now()) {
      executeSearch(trimmed, activeCategory, 1, false);
      return;
    }

    setIsTyping(true);
    setErrorMessage(null);

    debounceTimer.current = setTimeout(() => {
      executeSearch(trimmed, activeCategory, 1, false);
    }, 380);

    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, [query, activeCategory, executeSearch]);

  const handleCategoryChange = useCallback((cat: SearchCategory) => {
    setActiveCategory((prev) => {
      if (prev === cat) return prev;
      setPaginationError(null);
      setErrorMessage(null);
      listRef.current?.scrollToOffset({ offset: 0, animated: false });
      return cat;
    });
  }, []);

  const handleSelectRecent = useCallback(
    (term: string) => {
      setQuery(term);
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
      executeSearch(term, activeCategory, 1, false);
    },
    [activeCategory, executeSearch]
  );

  const handleSubmitSearch = useCallback(() => {
    const trimmed = query.trim();
    if (!trimmed) return;
    if (debounceTimer.current) clearTimeout(debounceTimer.current);
    saveRecentSearch(trimmed);
    executeSearch(trimmed, activeCategory, 1, true);
  }, [query, activeCategory, saveRecentSearch, executeSearch]);

  const handleLoadMore = useCallback(() => {
    if (isLoading || isLoadingMore || isTyping || errorMessage) return;
    if (page >= totalPages) return;
    if (!query.trim()) return;
    executeSearch(query, activeCategory, page + 1, true);
  }, [
    isLoading,
    isLoadingMore,
    isTyping,
    errorMessage,
    page,
    totalPages,
    query,
    activeCategory,
    executeSearch,
  ]);

  // ── Card Navigation & Action Handlers ────────────────────────────────
  const handlePressContent = useCallback(
    (item: any) => {
      if (item.title) saveRecentSearch(item.title);
      router.push(`/media/${item.tmdbId}?type=${item.mediaType || 'movie'}`);
    },
    [saveRecentSearch]
  );

  const handlePressPerson = useCallback(
    (personId: number) => {
      const target = results.find((r) => (r.id || r.tmdbId) === personId);
      if (target?.name) saveRecentSearch(target.name);
      router.push(`/person/${personId}` as any);
    },
    [results, saveRecentSearch]
  );

  const handlePressCollection = useCallback(
    (item: any) => {
      if (item.title) saveRecentSearch(item.title);
      const colId = item._id || item.id;
      router.push(`/collection/${colId}` as any);
    },
    [saveRecentSearch]
  );

  const handleToggleSaveCollection = useCallback(
    async (collectionId: string) => {
      const user = await storage.getUser();
      if (!user) {
        router.push('/(auth)/login' as any);
        return;
      }

      // Optimistic toggle
      setResults((prev) =>
        prev.map((c) => {
          const cid = String(c._id || c.id);
          if (cid !== collectionId) return c;
          return { ...c, isSaved: !c.isSaved };
        })
      );

      try {
        await toggleSaveCollection(collectionId);
        // Invalidate collection search cache so saved state stays synced
        const key = getSearchCacheKey('collections', query);
        clientSearchCache.delete(key);
      } catch (err: any) {
        // Revert optimistic update
        setResults((prev) =>
          prev.map((c) => {
            const cid = String(c._id || c.id);
            if (cid !== collectionId) return c;
            return { ...c, isSaved: !c.isSaved };
          })
        );
        Alert.alert('Error', err?.message || 'Could not update saved status.');
      }
    },
    [query, toggleSaveCollection]
  );

  const handlePressUser = useCallback(
    (userId: string) => {
      const target = results.find((r) => String(r._id) === userId);
      if (target?.username) saveRecentSearch(target.username);
      router.push(`/user/${userId}` as any);
    },
    [results, saveRecentSearch]
  );

  const renderItem = useCallback(
    ({ item }: { item: any }) => {
      if (activeCategory === 'content') {
        return <ContentResultCard item={item} onPress={handlePressContent} />;
      }
      if (activeCategory === 'collections') {
        return (
          <CollectionResultCard
            item={item}
            isSaved={Boolean(item.isSaved)}
            onPress={handlePressCollection}
            onToggleSave={handleToggleSaveCollection}
          />
        );
      }
      if (activeCategory === 'people') {
        return <PersonCard person={item} variant="row" onPress={handlePressPerson} />;
      }
      return <UserResultCard item={item} onPress={handlePressUser} />;
    },
    [
      activeCategory,
      handlePressContent,
      handlePressCollection,
      handleToggleSaveCollection,
      handlePressPerson,
      handlePressUser,
    ]
  );

  const keyExtractor = useCallback(
    (item: any, index: number) => `${getItemUniqueKey(item, activeCategory)}:${index}`,
    [activeCategory]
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
    if (paginationError) {
      return (
        <View style={styles.footerError}>
          <Text style={styles.footerErrorText}>{paginationError}</Text>
          <TouchableOpacity
            style={styles.retrySmallBtn}
            onPress={() => executeSearch(query, activeCategory, page + 1, true)}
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

  const trimmedQuery = query.trim();

  return (
    <SafeAreaView style={styles.container}>
      {/* Search Header */}
      <View style={styles.header}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={18} color="#888" style={{ marginLeft: 8, marginRight: 6 }} />
          <TextInput
            style={styles.input}
            placeholder="Search for Movies, Shows, Anime..."
            placeholderTextColor="#777777"
            value={query}
            onChangeText={setQuery}
            autoFocus
            returnKeyType="search"
            autoCapitalize="none"
            autoCorrect={false}
            onSubmitEditing={handleSubmitSearch}
          />
          {isTyping && !isLoading ? (
            <ActivityIndicator size="small" color="#8B5CF6" style={{ marginRight: 8 }} />
          ) : null}
          {query.length > 0 && (
            <TouchableOpacity
              onPress={() => setQuery('')}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              <Ionicons name="close-circle" size={18} color="#888" style={{ marginRight: 8 }} />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity onPress={() => router.back()} style={styles.closeBtn} activeOpacity={0.7}>
          <Ionicons name="close" size={24} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {/* Horizontal Category Tabs */}
      <View style={styles.tabsRow}>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.tabsContainer}
        >
          {(
            [
              { key: 'content', label: 'Content' },
              { key: 'collections', label: 'Collections' },
              { key: 'people', label: 'Cast & Crew' },
              { key: 'users', label: 'Users' },
            ] as const
          ).map((tab) => (
            <TouchableOpacity
              key={tab.key}
              style={[styles.tab, activeCategory === tab.key && styles.tabActive]}
              onPress={() => handleCategoryChange(tab.key)}
              activeOpacity={0.7}
            >
              <Text style={[styles.tabText, activeCategory === tab.key && styles.tabTextActive]}>
                {tab.label}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {/* Body States */}
      {trimmedQuery.length === 0 ? (
        <ScrollView
          style={styles.recentSection}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
        >
          <View style={styles.recentHeaderRow}>
            <Text style={styles.recentTitle}>RECENT SEARCHES</Text>
            {recentSearches.length > 0 && (
              <TouchableOpacity onPress={clearAllRecentSearches} activeOpacity={0.7}>
                <Text style={styles.clearHistoryText}>Clear history</Text>
              </TouchableOpacity>
            )}
          </View>

          {recentSearches.length > 0 ? (
            <View style={styles.chipsRow}>
              {recentSearches.map((term, index) => (
                <View key={`${term}:${index}`} style={styles.chip}>
                  <TouchableOpacity onPress={() => handleSelectRecent(term)} activeOpacity={0.7}>
                    <Text style={styles.chipText}>{term}</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    onPress={() => removeRecentSearch(term)}
                    hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                  >
                    <Ionicons name="close" size={14} color="#888" style={{ marginLeft: 6 }} />
                  </TouchableOpacity>
                </View>
              ))}
            </View>
          ) : (
            <View style={styles.emptyRecentBox}>
              <Ionicons name="search-outline" size={44} color="#333" />
              <Text style={styles.emptyRecentText}>Your recent searches will appear here</Text>
            </View>
          )}
        </ScrollView>
      ) : trimmedQuery.length === 1 && !hasSearched && !isLoading ? (
        <View style={styles.centerContainer}>
          <Ionicons name="create-outline" size={40} color="#4B5563" />
          <Text style={styles.hintTitle}>Keep typing to search...</Text>
          <Text style={styles.noResultsSubtitle}>
            Enter at least 2 characters or press Search on your keyboard.
          </Text>
        </View>
      ) : isLoading && results.length === 0 ? (
        <FeedListSkeleton />
      ) : errorMessage ? (
        <View style={styles.centerContainer}>
          <Ionicons name="cloud-offline-outline" size={48} color="#EF4444" />
          <Text style={styles.noResultsTitle}>Something went wrong</Text>
          <Text style={styles.noResultsSubtitle}>{errorMessage}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => executeSearch(query, activeCategory, 1, true)}
            activeOpacity={0.8}
          >
            <Ionicons name="refresh" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
            <Text style={styles.retryBtnText}>Retry Search</Text>
          </TouchableOpacity>
        </View>
      ) : hasSearched && results.length === 0 ? (
        <View style={styles.centerContainer}>
          <Ionicons name="film-outline" size={48} color="#444" />
          <Text style={styles.noResultsTitle}>No results found</Text>
          <Text style={styles.noResultsSubtitle}>
            We couldn't find any {activeCategory === 'people' ? 'cast or crew' : activeCategory} matching "{trimmedQuery}"
          </Text>
        </View>
      ) : (
        <FlatList
          ref={listRef}
          data={results}
          keyExtractor={keyExtractor}
          renderItem={renderItem}
          contentContainerStyle={styles.resultsList}
          keyboardShouldPersistTaps="handled"
          keyboardDismissMode="on-drag"
          onEndReached={handleLoadMore}
          onEndReachedThreshold={0.4}
          ListFooterComponent={renderFooter}
          initialNumToRender={10}
          maxToRenderPerBatch={10}
          windowSize={DEVICE_PROFILE.listWindowSize}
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
    paddingHorizontal: 16,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1A1A22',
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#15151D',
    borderRadius: 12,
    height: 46,
    paddingHorizontal: 8,
    borderWidth: 1,
    borderColor: '#262633',
  },
  input: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 15,
    paddingVertical: 0,
  },
  closeBtn: {
    paddingLeft: 14,
    paddingVertical: 8,
  },
  tabsRow: {
    borderBottomWidth: 1,
    borderBottomColor: '#1A1A22',
    backgroundColor: '#0B0B0F',
  },
  tabsContainer: {
    paddingHorizontal: 16,
    gap: 24,
  },
  tab: {
    paddingVertical: 12,
    position: 'relative',
  },
  tabActive: {
    borderBottomWidth: 2,
    borderBottomColor: '#8B5CF6',
  },
  tabText: {
    color: '#888899',
    fontSize: 14,
    fontWeight: '600',
  },
  tabTextActive: {
    color: '#FFFFFF',
  },
  recentSection: {
    flex: 1,
    padding: 16,
  },
  recentHeaderRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 14,
  },
  recentTitle: {
    color: '#888899',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
  },
  clearHistoryText: {
    color: '#888899',
    fontSize: 13,
    fontWeight: '500',
  },
  chipsRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1C1C24',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#282836',
  },
  chipText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '500',
  },
  emptyRecentBox: {
    paddingTop: 60,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyRecentText: {
    color: '#666677',
    fontSize: 14,
    marginTop: 12,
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
  hintTitle: {
    color: '#D1D5DB',
    fontSize: 15,
    fontWeight: '600',
    marginTop: 12,
  },
  noResultsTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginTop: 14,
  },
  noResultsSubtitle: {
    color: '#777788',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 19,
  },
  retryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    marginTop: 16,
  },
  retryBtnText: {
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
