import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
  Image,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { accountService } from '../src/services/accountService';

type SearchCategory = 'content' | 'collections' | 'people' | 'users';

const RECENT_SEARCHES_KEY = '@cineverse_recent_searches';

export default function SearchScreen() {
  const [query, setQuery] = useState('');
  const [activeCategory, setActiveCategory] = useState<SearchCategory>('content');
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const [results, setResults] = useState<any[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [hasSearched, setHasSearched] = useState(false);

  const debounceTimer = useRef<any>(null);

  // Load recent searches from AsyncStorage on mount
  useEffect(() => {
    const loadRecentSearches = async () => {
      try {
        const stored = await AsyncStorage.getItem(RECENT_SEARCHES_KEY);
        if (stored) {
          setRecentSearches(JSON.parse(stored));
        }
      } catch (err) {
        console.error('Failed to load recent searches:', err);
      }
    };
    loadRecentSearches();
  }, []);

  const saveRecentSearch = async (term: string) => {
    const trimmed = term.trim();
    if (!trimmed) return;
    try {
      const updated = [trimmed, ...recentSearches.filter((s) => s.toLowerCase() !== trimmed.toLowerCase())].slice(0, 10);
      setRecentSearches(updated);
      await AsyncStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
    } catch (err) {
      console.error('Failed to save recent search:', err);
    }
  };

  const removeRecentSearch = async (termToRemove: string) => {
    try {
      const updated = recentSearches.filter((s) => s !== termToRemove);
      setRecentSearches(updated);
      await AsyncStorage.setItem(RECENT_SEARCHES_KEY, JSON.stringify(updated));
    } catch (err) {
      console.error('Failed to remove recent search:', err);
    }
  };

  const clearAllRecentSearches = async () => {
    try {
      setRecentSearches([]);
      await AsyncStorage.removeItem(RECENT_SEARCHES_KEY);
    } catch (err) {
      console.error('Failed to clear recent searches:', err);
    }
  };

  // Perform search
  const performSearch = useCallback(
    async (searchTerm: string, category: SearchCategory) => {
      if (!searchTerm.trim()) {
        setResults([]);
        setHasSearched(false);
        setIsLoading(false);
        return;
      }

      setIsLoading(true);
      setHasSearched(true);

      try {
        const res = await accountService.globalSearch(searchTerm.trim(), category);
        setResults(res.results || []);
      } catch (err) {
        console.error('Search failed:', err);
        setResults([]);
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  // Debounced search on query change
  useEffect(() => {
    if (debounceTimer.current) clearTimeout(debounceTimer.current);

    if (!query.trim()) {
      setResults([]);
      setHasSearched(false);
      return;
    }

    debounceTimer.current = setTimeout(() => {
      performSearch(query, activeCategory);
    }, 350);

    return () => {
      if (debounceTimer.current) clearTimeout(debounceTimer.current);
    };
  }, [query, activeCategory, performSearch]);

  const handleSelectRecent = (term: string) => {
    setQuery(term);
    performSearch(term, activeCategory);
  };

  const handleSubmitSearch = () => {
    if (query.trim()) {
      saveRecentSearch(query.trim());
      performSearch(query.trim(), activeCategory);
    }
  };

  // ── Render Item Helpers ──────────────────────────────────────────
  const renderContentItem = ({ item }: { item: any }) => {
    const posterUrl = item.posterPath ? `https://image.tmdb.org/t/p/w200${item.posterPath}` : null;
    const year = item.releaseDate ? item.releaseDate.substring(0, 4) : '';
    const isTv = item.mediaType === 'tv';

    return (
      <TouchableOpacity
        style={styles.contentCard}
        onPress={() => {
          saveRecentSearch(item.title);
          router.push(`/media/${item.tmdbId}?type=${item.mediaType}`);
        }}
        activeOpacity={0.7}
      >
        {posterUrl ? (
          <Image source={{ uri: posterUrl }} style={styles.poster} resizeMode="cover" />
        ) : (
          <View style={[styles.poster, styles.posterPlaceholder]}>
            <Ionicons name="film-outline" size={24} color="#555" />
          </View>
        )}
        <View style={styles.contentDetails}>
          <Text style={styles.contentTitle} numberOfLines={1}>
            {item.title}
          </Text>
          <View style={styles.contentMetaRow}>
            <View style={[styles.typeBadge, isTv && styles.tvBadge]}>
              <Text style={styles.typeBadgeText}>{isTv ? 'Show' : 'Movie'}</Text>
            </View>
            {year ? <Text style={styles.metaText}>{year}</Text> : null}
            {item.voteAverage > 0 && (
              <View style={styles.ratingBadge}>
                <Ionicons name="star" size={12} color="#F59E0B" />
                <Text style={styles.ratingText}>{item.voteAverage.toFixed(1)}</Text>
              </View>
            )}
          </View>
          {item.overview ? (
            <Text style={styles.overviewText} numberOfLines={2}>
              {item.overview}
            </Text>
          ) : null}
        </View>
      </TouchableOpacity>
    );
  };

  const renderCollectionItem = ({ item }: { item: any }) => {
    return (
      <TouchableOpacity
        style={styles.collectionCard}
        onPress={() => {
          saveRecentSearch(item.title);
          router.push('/(tabs)/library');
        }}
        activeOpacity={0.7}
      >
        <View style={styles.collectionIconBox}>
          <Ionicons name="bookmark" size={24} color="#A855F7" />
        </View>
        <View style={styles.collectionDetails}>
          <Text style={styles.contentTitle} numberOfLines={1}>
            {item.title}
          </Text>
          <Text style={styles.metaText}>
            {item.itemCount || 0} items • By @{item.owner?.username || 'user'}
          </Text>
          {item.description ? (
            <Text style={styles.overviewText} numberOfLines={1}>
              {item.description}
            </Text>
          ) : null}
        </View>
      </TouchableOpacity>
    );
  };

  const renderPersonItem = ({ item }: { item: any }) => {
    const photoUrl = item.profilePath ? `https://image.tmdb.org/t/p/w200${item.profilePath}` : null;

    return (
      <View style={styles.personCard}>
        {photoUrl ? (
          <Image source={{ uri: photoUrl }} style={styles.avatarImg} />
        ) : (
          <View style={[styles.avatarImg, styles.avatarPlaceholder]}>
            <Ionicons name="person" size={24} color="#777" />
          </View>
        )}
        <View style={styles.personDetails}>
          <Text style={styles.contentTitle}>{item.name}</Text>
          <Text style={styles.personDept}>{item.knownForDepartment || 'Cast & Crew'}</Text>
          {item.knownFor ? (
            <Text style={styles.knownForText} numberOfLines={1}>
              Known for: {item.knownFor}
            </Text>
          ) : null}
        </View>
      </View>
    );
  };

  const renderUserItem = ({ item }: { item: any }) => {
    const initials =
      item.fullName?.[0]?.toUpperCase() || item.username?.[0]?.toUpperCase() || 'U';

    return (
      <View style={styles.userCard}>
        {item.picture ? (
          <Image source={{ uri: item.picture }} style={styles.avatarImg} />
        ) : (
          <View style={[styles.avatarImg, styles.initialsAvatar]}>
            <Text style={styles.initialsText}>{initials}</Text>
          </View>
        )}
        <View style={styles.userDetails}>
          <Text style={styles.contentTitle}>{item.fullName}</Text>
          <Text style={styles.userHandle}>@{item.username}</Text>
          <Text style={styles.metaText}>{item.followersCount || 0} followers</Text>
        </View>
      </View>
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      {/* Search Header matching Screenshot 6 */}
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
            onSubmitEditing={handleSubmitSearch}
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery('')} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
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
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.tabsContainer}>
          <TouchableOpacity
            style={[styles.tab, activeCategory === 'content' && styles.tabActive]}
            onPress={() => setActiveCategory('content')}
            activeOpacity={0.7}
          >
            <Text style={[styles.tabText, activeCategory === 'content' && styles.tabTextActive]}>Content</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, activeCategory === 'collections' && styles.tabActive]}
            onPress={() => setActiveCategory('collections')}
            activeOpacity={0.7}
          >
            <Text style={[styles.tabText, activeCategory === 'collections' && styles.tabTextActive]}>Collections</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, activeCategory === 'people' && styles.tabActive]}
            onPress={() => setActiveCategory('people')}
            activeOpacity={0.7}
          >
            <Text style={[styles.tabText, activeCategory === 'people' && styles.tabTextActive]}>Cast & Crew</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.tab, activeCategory === 'users' && styles.tabActive]}
            onPress={() => setActiveCategory('users')}
            activeOpacity={0.7}
          >
            <Text style={[styles.tabText, activeCategory === 'users' && styles.tabTextActive]}>Users</Text>
          </TouchableOpacity>
        </ScrollView>
      </View>

      {/* Body: Recent Searches OR Search Results */}
      {query.trim().length === 0 ? (
        <View style={styles.recentSection}>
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
                <View key={index} style={styles.chip}>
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
        </View>
      ) : isLoading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#FFFFFF" />
          <Text style={styles.loadingText}>Searching {activeCategory}...</Text>
        </View>
      ) : hasSearched && results.length === 0 ? (
        <View style={styles.centerContainer}>
          <Ionicons name="film-outline" size={48} color="#444" />
          <Text style={styles.noResultsTitle}>No results found</Text>
          <Text style={styles.noResultsSubtitle}>
            We couldn't find any {activeCategory} matching "{query}"
          </Text>
        </View>
      ) : (
        <FlatList
          data={results}
          keyExtractor={(item, index) => String(item.tmdbId || item.id || item._id || index)}
          renderItem={
            activeCategory === 'content'
              ? renderContentItem
              : activeCategory === 'collections'
              ? renderCollectionItem
              : activeCategory === 'people'
              ? renderPersonItem
              : renderUserItem
          }
          contentContainerStyle={styles.resultsList}
          keyboardShouldPersistTaps="handled"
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
    borderBottomColor: '#FFFFFF',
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
  },
  resultsList: {
    padding: 16,
    gap: 12,
  },
  contentCard: {
    flexDirection: 'row',
    backgroundColor: '#14141B',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#22222E',
    padding: 10,
    gap: 12,
  },
  poster: {
    width: 60,
    height: 90,
    borderRadius: 8,
    backgroundColor: '#20202B',
  },
  posterPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  contentDetails: {
    flex: 1,
    justifyContent: 'center',
  },
  contentTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 4,
  },
  contentMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 6,
  },
  typeBadge: {
    backgroundColor: '#262636',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  tvBadge: {
    backgroundColor: '#3B2456',
  },
  typeBadgeText: {
    color: '#D4D4E8',
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  metaText: {
    color: '#888899',
    fontSize: 12,
  },
  ratingBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  ratingText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  overviewText: {
    color: '#9999AA',
    fontSize: 12,
    lineHeight: 16,
  },
  collectionCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#14141B',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#22222E',
    gap: 12,
  },
  collectionIconBox: {
    width: 48,
    height: 48,
    borderRadius: 10,
    backgroundColor: '#231733',
    alignItems: 'center',
    justifyContent: 'center',
  },
  collectionDetails: {
    flex: 1,
  },
  personCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#14141B',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#22222E',
    gap: 12,
  },
  avatarImg: {
    width: 50,
    height: 50,
    borderRadius: 25,
    backgroundColor: '#22222E',
  },
  avatarPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialsAvatar: {
    backgroundColor: '#2E384D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  initialsText: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  personDetails: {
    flex: 1,
  },
  personDept: {
    color: '#A855F7',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 2,
  },
  knownForText: {
    color: '#888899',
    fontSize: 12,
  },
  userCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#14141B',
    borderRadius: 12,
    padding: 12,
    borderWidth: 1,
    borderColor: '#22222E',
    gap: 12,
  },
  userDetails: {
    flex: 1,
  },
  userHandle: {
    color: '#888899',
    fontSize: 13,
    marginBottom: 2,
  },
});
