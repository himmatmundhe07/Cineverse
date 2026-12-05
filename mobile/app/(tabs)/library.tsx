import React, { useState, useEffect, useCallback, useMemo, useRef } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  ScrollView,
  FlatList,
  ActivityIndicator,
  Modal,
  TextInput,
  StatusBar,
  Alert,
} from 'react-native';
import { Image } from 'expo-image';
import { router, useFocusEffect } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { api } from '../../src/api/client';
import { storage } from '../../src/utils/storage';
import { getTmdbImageUrl } from '../../src/utils/tmdbImages';
import { MAX_CONTENT_WIDTH, useResponsiveLayout } from '../../src/utils/responsive';
import { LibrarySkeleton } from '../../src/components/skeletons/ScreenSkeletons';
import { AppHeader } from '../../src/components/ui/AppHeader';
import {
  MenuOverlay,
  BrowseByOverlay,
  NotificationsOverlay,
} from '../../src/components/home/HeaderOverlays';
import { fetchNotifications } from '../../src/services/notificationService';
import {
  useUserActivity,
  WatchlistItem,
  CollectionItem,
  WatchHistoryMonthGroup,
} from '../../src/context/UserActivityContext';

type MainSection = 'collections' | 'watch_later' | 'watch_history';
type CollectionsSubFilter = 'mine' | 'saved';
type WatchLaterPriority = 'all' | 'asap' | 'weekend' | 'someday';
type WatchLaterMediaType = 'all' | 'movie' | 'tv' | 'anime';
type HistoryMediaType = 'all' | 'movies' | 'shows' | 'anime';

function formatRelativeTime(dateInput: string | Date | undefined): string {
  if (!dateInput) return '';
  const now = Date.now();
  const past = new Date(dateInput).getTime();
  if (isNaN(past)) return '';
  const diffSec = Math.max(0, Math.floor((now - past) / 1000));
  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}h ago`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  const diffWeek = Math.floor(diffDay / 7);
  if (diffWeek < 5) return `${diffWeek}w ago`;
  const diffMonth = Math.floor(diffDay / 30);
  if (diffMonth < 12) return `${diffMonth}M ago`;
  return `${Math.floor(diffDay / 365)}y ago`;
}

export default function LibraryTab() {
  const { collectionColumns, isTablet } = useResponsiveLayout();
  // Navigation & Overlays
  const [activeOverlay, setActiveOverlay] = useState<'none' | 'menu' | 'explore' | 'notifications'>('none');
  const [unreadCount, setUnreadCount] = useState(0);

  // Main Section Navigation
  const [activeSection, setActiveSection] = useState<MainSection>('collections');

  // User Activity Global Store
  const {
    watchlist,
    isLoadingWatchlist,
    fetchWatchlist,
    removeFromWatchlist,
    updateWatchlistPriority,
    markAsWatched,
    historyGroups,
    isLoadingHistory,
    fetchHistory,
    myCollections,
    savedCollections,
    isLoadingCollections,
    fetchCollections,
    createCollection,
    toggleSaveCollection,
    watchlistVersion,
    historyVersion,
    collectionsVersion,
  } = useUserActivity();

  // 1. Collections State
  const [collectionsSubFilter, setCollectionsSubFilter] = useState<CollectionsSubFilter>('mine');
  const [collectionsSearchQuery, setCollectionsSearchQuery] = useState('');
  const [isCollectionsSearching, setIsCollectionsSearching] = useState(false);

  // Create Collection Modal State
  const [isCreateModalVisible, setIsCreateModalVisible] = useState(false);
  const [createTitle, setCreateTitle] = useState('');
  const [createDescription, setCreateDescription] = useState('');
  const [createVisibility, setCreateVisibility] = useState<'public' | 'private'>('public');
  const [isSubmittingCollection, setIsSubmittingCollection] = useState(false);

  // 2. Watch Later State
  const [selectedPriority, setSelectedPriority] = useState<WatchLaterPriority>('all');
  const [selectedMediaType, setSelectedMediaType] = useState<WatchLaterMediaType>('all');
  const [isPriorityDropdownOpen, setIsPriorityDropdownOpen] = useState(false);
  const [isMediaTypeDropdownOpen, setIsMediaTypeDropdownOpen] = useState(false);
  const [revealedActionsItemId, setRevealedActionsItemId] = useState<string | null>(null);

  // 3. Watch History State
  const [historySearchQuery, setHistorySearchQuery] = useState('');
  const [isHistorySearchActive, setIsHistorySearchActive] = useState(false);
  const [historyMediaType, setHistoryMediaType] = useState<HistoryMediaType>('all');

  // Priority Change Modal State
  const [priorityModalItem, setPriorityModalItem] = useState<WatchlistItem | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  const lastFetchedAtRef = useRef<number>(0);
  const isSelfFetchingRef = useRef<boolean>(false);
  const isDirtyRef = useRef<boolean>(false);
  const prevVersionsRef = useRef({
    w: watchlistVersion,
    h: historyVersion,
    c: collectionsVersion,
  });
  const lastHistoryFilterRef = useRef<{ type: HistoryMediaType; q: string }>({
    type: historyMediaType,
    q: historySearchQuery.trim(),
  });

  useEffect(() => {
    fetchNotifications('all', 1, 1)
      .then((res) => setUnreadCount(res.unreadCount))
      .catch(() => {});
  }, []);

  // Mark stale whenever external screens mutate watchlist, history, or collections
  useEffect(() => {
    const changed =
      prevVersionsRef.current.w !== watchlistVersion ||
      prevVersionsRef.current.h !== historyVersion ||
      prevVersionsRef.current.c !== collectionsVersion;

    prevVersionsRef.current = {
      w: watchlistVersion,
      h: historyVersion,
      c: collectionsVersion,
    };

    if (changed && !isSelfFetchingRef.current) {
      isDirtyRef.current = true;
    }
  }, [watchlistVersion, historyVersion, collectionsVersion]);

  const refreshLibraryData = useCallback(async () => {
    isSelfFetchingRef.current = true;
    lastFetchedAtRef.current = Date.now();
    isDirtyRef.current = false;
    try {
      await Promise.allSettled([
        fetchCollections(),
        fetchWatchlist(),
        fetchHistory({ type: historyMediaType, q: historySearchQuery.trim() }),
      ]);
    } finally {
      setTimeout(() => {
        isSelfFetchingRef.current = false;
      }, 0);
    }
  }, [fetchCollections, fetchWatchlist, fetchHistory, historyMediaType, historySearchQuery]);

  const handlePullRefresh = useCallback(async () => {
    setIsRefreshing(true);
    try {
      await refreshLibraryData();
    } finally {
      setIsRefreshing(false);
    }
  }, [refreshLibraryData]);

  // Cooldown-aware focus refresh: avoids 4 redundant calls when switching tabs rapidly within 60s
  useFocusEffect(
    useCallback(() => {
      const now = Date.now();
      const cooldownExpired = now - lastFetchedAtRef.current >= 60_000;
      const currentQuery = historySearchQuery.trim();
      const historyFilterChanged =
        lastHistoryFilterRef.current.type !== historyMediaType ||
        lastHistoryFilterRef.current.q !== currentQuery;

      if (lastFetchedAtRef.current === 0 || cooldownExpired || isDirtyRef.current) {
        lastHistoryFilterRef.current = { type: historyMediaType, q: currentQuery };
        refreshLibraryData();
      } else if (historyFilterChanged) {
        lastHistoryFilterRef.current = { type: historyMediaType, q: currentQuery };
        isSelfFetchingRef.current = true;
        fetchHistory({ type: historyMediaType, q: currentQuery }).finally(() => {
          setTimeout(() => {
            isSelfFetchingRef.current = false;
          }, 0);
        });
      }
    }, [refreshLibraryData, fetchHistory, historyMediaType, historySearchQuery])
  );

  // ── Handlers for Collections ──
  const handleCreateCollection = async () => {
    if (!createTitle.trim()) {
      Alert.alert('Required', 'Please enter a collection title.');
      return;
    }
    setIsSubmittingCollection(true);
    try {
      await createCollection({
        title: createTitle.trim(),
        description: createDescription.trim(),
        visibility: createVisibility,
      });
      setIsCreateModalVisible(false);
      setCreateTitle('');
      setCreateDescription('');
      setCreateVisibility('public');
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to create collection.');
    } finally {
      setIsSubmittingCollection(false);
    }
  };

  const handleToggleSaveCollection = async (collectionId: string) => {
    try {
      await toggleSaveCollection(collectionId);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to save collection.');
    }
  };

  // Filtered Collections
  const filteredCollections = useMemo(() => {
    const list = collectionsSubFilter === 'mine' ? myCollections : savedCollections;
    if (!collectionsSearchQuery.trim()) return list;
    const q = collectionsSearchQuery.toLowerCase();
    return list.filter(
      (c) =>
        c.title.toLowerCase().includes(q) ||
        (c.description && c.description.toLowerCase().includes(q)) ||
        (c.owner && c.owner.username.toLowerCase().includes(q))
    );
  }, [collectionsSubFilter, myCollections, savedCollections, collectionsSearchQuery]);

  // ── Handlers for Watch Later (Swipe Actions & Prioritization) ──
  const filteredWatchlist = useMemo(() => {
    return watchlist.filter((item) => {
      const matchPriority = selectedPriority === 'all' || item.priority === selectedPriority;
      const matchType = selectedMediaType === 'all' || item.mediaType === selectedMediaType;
      return matchPriority && matchType;
    });
  }, [watchlist, selectedPriority, selectedMediaType]);

  const handleRemoveFromWatchlist = async (item: WatchlistItem) => {
    setRevealedActionsItemId(null);
    try {
      await removeFromWatchlist(item.tmdbId, item.mediaType);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to remove from Watch Later.');
    }
  };

  const handleMarkAsWatched = async (item: WatchlistItem) => {
    setRevealedActionsItemId(null);
    try {
      await markAsWatched({
        tmdbId: item.tmdbId,
        mediaType: item.mediaType,
        title: item.title,
        posterPath: item.posterPath,
        releaseDate: item.releaseDate,
      });
      Alert.alert('Marked as Watched', `Added "${item.title}" to your Watch History.`);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to mark as watched.');
    }
  };

  const handleUpdatePriority = async (newPriority: 'asap' | 'weekend' | 'someday') => {
    if (!priorityModalItem) return;
    try {
      await updateWatchlistPriority(priorityModalItem.tmdbId, priorityModalItem.mediaType, newPriority);
      setPriorityModalItem(null);
      setRevealedActionsItemId(null);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to update priority.');
    }
  };

  const handleOpenReview = (tmdbId: number, mediaType: string) => {
    setRevealedActionsItemId(null);
    router.push({
      pathname: '/media/[id]',
      params: { id: String(tmdbId), type: mediaType },
    });
  };

  // ── Render Header Navigation Tabs ──
  const renderMainNavigation = () => (
    <View style={styles.mainNavRow}>
      <View style={styles.mainNavCenteredRow}>
      <TouchableOpacity
        style={styles.mainNavTab}
        onPress={() => {
          setActiveSection('collections');
          setRevealedActionsItemId(null);
        }}
        activeOpacity={0.8}
      >
        <View style={styles.mainNavInner}>
          <Ionicons
            name="albums-outline"
            size={16}
            color={activeSection === 'collections' ? '#FFFFFF' : '#8E8A9F'}
            style={{ marginRight: 6 }}
          />
          <Text
            style={[
              styles.mainNavText,
              activeSection === 'collections' && styles.mainNavTextActive,
            ]}
          >
            Collections
          </Text>
        </View>
        {activeSection === 'collections' && <View style={styles.mainNavIndicator} />}
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.mainNavTab}
        onPress={() => {
          setActiveSection('watch_later');
          setRevealedActionsItemId(null);
        }}
        activeOpacity={0.8}
      >
        <View style={styles.mainNavInner}>
          <Ionicons
            name="time-outline"
            size={16}
            color={activeSection === 'watch_later' ? '#FFFFFF' : '#8E8A9F'}
            style={{ marginRight: 6 }}
          />
          <Text
            style={[
              styles.mainNavText,
              activeSection === 'watch_later' && styles.mainNavTextActive,
            ]}
          >
            Watch Later
          </Text>
        </View>
        {activeSection === 'watch_later' && <View style={styles.mainNavIndicator} />}
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.mainNavTab}
        onPress={() => {
          setActiveSection('watch_history');
          setRevealedActionsItemId(null);
        }}
        activeOpacity={0.8}
      >
        <View style={styles.mainNavInner}>
          <Ionicons
            name="refresh-outline"
            size={16}
            color={activeSection === 'watch_history' ? '#FFFFFF' : '#8E8A9F'}
            style={{ marginRight: 6 }}
          />
          <Text
            style={[
              styles.mainNavText,
              activeSection === 'watch_history' && styles.mainNavTextActive,
            ]}
          >
            Watch History
          </Text>
        </View>
        {activeSection === 'watch_history' && <View style={styles.mainNavIndicator} />}
      </TouchableOpacity>
      </View>
    </View>
  );

  // ── Render SECTION 1: Collections ──
  const renderCollectionsSection = () => {
    return (
      <View style={styles.centeredSection}>
        {/* Secondary Filters Row: Created by Me | Saved & Search Icon */}
        <View style={styles.subFilterBar}>
          <View style={styles.subPillsGroup}>
            <TouchableOpacity
              style={[
                styles.subPill,
                collectionsSubFilter === 'mine' && styles.subPillActive,
              ]}
              onPress={() => setCollectionsSubFilter('mine')}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.subPillText,
                  collectionsSubFilter === 'mine' && styles.subPillTextActive,
                ]}
              >
                Created by Me
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.subPill,
                collectionsSubFilter === 'saved' && styles.subPillActive,
              ]}
              onPress={() => setCollectionsSubFilter('saved')}
              activeOpacity={0.8}
            >
              <Text
                style={[
                  styles.subPillText,
                  collectionsSubFilter === 'saved' && styles.subPillTextActive,
                ]}
              >
                Saved
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={styles.searchIconButton}
            onPress={() => setIsCollectionsSearching(!isCollectionsSearching)}
            activeOpacity={0.7}
          >
            <Ionicons name="search" size={18} color="#FFFFFF" />
          </TouchableOpacity>
        </View>

        {/* Search input field if open */}
        {isCollectionsSearching && (
          <View style={styles.searchBarContainer}>
            <Ionicons name="search" size={16} color="#8E8A9F" style={{ marginRight: 8 }} />
            <TextInput
              style={styles.searchTextInput}
              placeholder="Search collections..."
              placeholderTextColor="#6B7280"
              value={collectionsSearchQuery}
              onChangeText={setCollectionsSearchQuery}
              autoFocus
            />
            {collectionsSearchQuery ? (
              <TouchableOpacity onPress={() => setCollectionsSearchQuery('')}>
                <Ionicons name="close-circle" size={18} color="#8E8A9F" />
              </TouchableOpacity>
            ) : null}
          </View>
        )}

        {/* List of Collections */}
        {isLoadingCollections && filteredCollections.length === 0 ? (
          <LibrarySkeleton section="collections" />
        ) : filteredCollections.length === 0 ? (
          <View style={styles.centerContainer}>
            <Ionicons name="albums-outline" size={48} color="#4B5563" style={{ marginBottom: 12 }} />
            <Text style={styles.emptyTitle}>
              {collectionsSubFilter === 'mine' ? 'No Created Collections' : 'No Saved Collections'}
            </Text>
            <Text style={styles.emptySubtitle}>
              {collectionsSubFilter === 'mine'
                ? "You haven't created any collections yet."
                : "You haven't saved any collections yet."}
            </Text>
          </View>
        ) : (
          <FlatList
            key={`collections-cols-${collectionColumns}`}
            data={filteredCollections}
            numColumns={collectionColumns}
            keyExtractor={(item) => item._id}
            columnWrapperStyle={collectionColumns > 1 ? styles.collectionColumnWrapper : undefined}
            contentContainerStyle={styles.collectionsListContent}
            refreshing={isRefreshing}
            onRefresh={handlePullRefresh}
            renderItem={({ item }) => {
              const coverUri = getTmdbImageUrl(item.coverImageUrl, 'w780');

              return (
                <TouchableOpacity
                  style={[
                    styles.collectionCard,
                    collectionColumns > 1 && {
                      flex: 1,
                      maxWidth: `${100 / collectionColumns}%` as any,
                    },
                  ]}
                  onPress={() => router.push(`/collection/${item._id}` as any)}
                  activeOpacity={0.8}
                >
                  {/* Cover */}
                  <View
                    style={[
                      styles.collectionCoverWrapper,
                      isTablet && styles.collectionCoverWrapperTablet,
                    ]}
                  >
                    {coverUri ? (
                      <Image
                        source={{ uri: coverUri }}
                        style={styles.collectionCoverImage}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                        transition={150}
                        recyclingKey={`col-${item._id}`}
                      />
                    ) : (
                      <View style={styles.collectionCoverPlaceholder}>
                        <Ionicons name="albums-outline" size={40} color="#5C5778" />
                      </View>
                    )}
                  </View>

                  {/* Title & Metadata */}
                  <View style={styles.collectionInfo}>
                    <Text style={styles.collectionTitle} numberOfLines={1}>
                      {item.title}
                    </Text>
                    <View style={styles.collectionMetaRow}>
                      <Ionicons name="person-circle-outline" size={14} color="#8E8A9F" />
                      <Text style={styles.collectionMetaBullet}>•</Text>
                      <Ionicons
                        name={item.visibility === 'private' ? 'lock-closed' : 'globe-outline'}
                        size={12}
                        color="#8E8A9F"
                      />
                      <Text style={styles.collectionMetaText}>
                        {item.visibility === 'private' ? 'Private' : 'Public'}
                      </Text>
                      <Text style={styles.collectionMetaBullet}>•</Text>
                      <Text style={styles.collectionMetaText}>{`${item.itemCount || 0} Items`}</Text>
                      <Text style={styles.collectionMetaBullet}>•</Text>
                      <Text style={styles.collectionMetaText}>{`${item.likesCount || 0} like`}</Text>
                    </View>
                  </View>
                </TouchableOpacity>
              );
            }}
          />
        )}

        {/* Floating Action Button (Purple + for Create Collection) */}
        {collectionsSubFilter === 'mine' && (
          <TouchableOpacity
            style={styles.floatingAddButton}
            onPress={() => setIsCreateModalVisible(true)}
            activeOpacity={0.85}
          >
            <Ionicons name="add" size={28} color="#FFFFFF" />
          </TouchableOpacity>
        )}
      </View>
    );
  };

  // ── Render SECTION 2: Watch Later ──
  const renderWatchLaterSection = () => {
    const priorityLabels: Record<WatchLaterPriority, string> = {
      all: 'All Priorities',
      asap: 'ASAP',
      weekend: 'Weekend',
      someday: 'Someday',
    };

    const mediaTypeLabels: Record<WatchLaterMediaType, string> = {
      all: 'All Types',
      movie: 'Movie',
      tv: 'Show',
      anime: 'Anime',
    };

    return (
      <View style={styles.centeredSection}>
        {/* Dropdown Filters Bar */}
        <View style={styles.dropdownsBar}>
          {/* Priority Dropdown */}
          <View style={{ position: 'relative', zIndex: 10 }}>
            <TouchableOpacity
              style={styles.dropdownButton}
              onPress={() => {
                setIsPriorityDropdownOpen(!isPriorityDropdownOpen);
                setIsMediaTypeDropdownOpen(false);
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.dropdownButtonText}>{priorityLabels[selectedPriority]}</Text>
              <Ionicons name="chevron-down" size={14} color="#FFFFFF" style={{ marginLeft: 6 }} />
            </TouchableOpacity>

            {isPriorityDropdownOpen && (
              <View style={styles.dropdownMenu}>
                {(['all', 'asap', 'weekend', 'someday'] as WatchLaterPriority[]).map((p) => {
                  const isSelected = selectedPriority === p;
                  return (
                    <TouchableOpacity
                      key={p}
                      style={[styles.dropdownMenuItem, isSelected && styles.dropdownMenuItemActive]}
                      onPress={() => {
                        setSelectedPriority(p);
                        setIsPriorityDropdownOpen(false);
                      }}
                    >
                      <View style={{ flexDirection: 'row', alignItems: 'center' }}>
                        {p === 'asap' && <Text style={{ marginRight: 6 }}>🚀</Text>}
                        {p === 'weekend' && <Text style={{ marginRight: 6 }}>🍹</Text>}
                        {p === 'someday' && <Text style={{ marginRight: 6 }}>🐌</Text>}
                        <Text style={[styles.dropdownMenuItemText, isSelected && styles.dropdownMenuItemTextActive]}>
                          {priorityLabels[p]}
                        </Text>
                      </View>
                      {isSelected && <Ionicons name="checkmark" size={16} color="#FFFFFF" />}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>

          {/* Media Type Dropdown */}
          <View style={{ position: 'relative', zIndex: 10 }}>
            <TouchableOpacity
              style={styles.dropdownButton}
              onPress={() => {
                setIsMediaTypeDropdownOpen(!isMediaTypeDropdownOpen);
                setIsPriorityDropdownOpen(false);
              }}
              activeOpacity={0.8}
            >
              <Text style={styles.dropdownButtonText}>{mediaTypeLabels[selectedMediaType]}</Text>
              <Ionicons name="chevron-down" size={14} color="#FFFFFF" style={{ marginLeft: 6 }} />
            </TouchableOpacity>

            {isMediaTypeDropdownOpen && (
              <View style={styles.dropdownMenu}>
                {(['all', 'movie', 'tv', 'anime'] as WatchLaterMediaType[]).map((t) => {
                  const isSelected = selectedMediaType === t;
                  return (
                    <TouchableOpacity
                      key={t}
                      style={[styles.dropdownMenuItem, isSelected && styles.dropdownMenuItemActive]}
                      onPress={() => {
                        setSelectedMediaType(t);
                        setIsMediaTypeDropdownOpen(false);
                      }}
                    >
                      <Text style={[styles.dropdownMenuItemText, isSelected && styles.dropdownMenuItemTextActive]}>
                        {mediaTypeLabels[t]}
                      </Text>
                      {isSelected && <Ionicons name="checkmark" size={16} color="#FFFFFF" />}
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          </View>
        </View>

        {/* List of Watch Later Items */}
        {isLoadingWatchlist && filteredWatchlist.length === 0 ? (
          <LibrarySkeleton section="watch_later" />
        ) : filteredWatchlist.length === 0 ? (
          <View style={styles.centerContainer}>
            <Ionicons name="time-outline" size={48} color="#4B5563" style={{ marginBottom: 12 }} />
            <Text style={styles.emptyTitle}>Watch Later is Empty</Text>
            <Text style={styles.emptySubtitle}>You haven't saved any movies or shows to watch later.</Text>
          </View>
        ) : (
          <FlatList
            data={filteredWatchlist}
            keyExtractor={(item) => item._id}
            contentContainerStyle={styles.watchLaterListContent}
            refreshing={isRefreshing}
            onRefresh={handlePullRefresh}
            renderItem={({ item }) => {
              const posterUri = getTmdbImageUrl(item.posterPath);
              const year = item.releaseDate ? item.releaseDate.substring(0, 4) : '';
              const isActionsRevealed = revealedActionsItemId === item._id;

              return (
                <View style={styles.watchLaterRowWrapper}>
                  {/* The Main Media Item Card */}
                  <TouchableOpacity
                    style={styles.watchLaterCard}
                    onPress={() => handleOpenReview(item.tmdbId, item.mediaType)}
                    activeOpacity={0.85}
                  >
                    {/* Poster */}
                    {posterUri ? (
                      <Image
                        source={{ uri: posterUri }}
                        style={styles.watchLaterPoster}
                        contentFit="cover"
                        cachePolicy="memory-disk"
                        transition={150}
                        recyclingKey={`wl-${item._id}`}
                      />
                    ) : (
                      <View style={[styles.watchLaterPoster, styles.watchLaterPosterPlaceholder]}>
                        <Ionicons name="film-outline" size={24} color="#8E8A9F" />
                      </View>
                    )}

                    {/* Metadata */}
                    <View style={styles.watchLaterInfo}>
                      <Text style={styles.watchLaterTitle} numberOfLines={1}>
                        {item.title}
                      </Text>
                      <Text style={styles.watchLaterMeta}>
                        {item.mediaType === 'tv' ? 'Show' : (item.mediaType === 'anime' ? 'Anime' : 'Movie')}
                        {year ? ` • ${year}` : ''}
                      </Text>
                      <Text style={styles.watchLaterPriorityText}>
                        {item.priority.toUpperCase()} • {formatRelativeTime(item.createdAt)}
                      </Text>
                    </View>

                    {/* Reveal/Toggle Swipe Actions Button */}
                    <TouchableOpacity
                      style={styles.swipeChevronButton}
                      onPress={() => setRevealedActionsItemId(isActionsRevealed ? null : item._id)}
                      activeOpacity={0.7}
                    >
                      <Ionicons
                        name={isActionsRevealed ? 'chevron-forward' : 'chevron-back'}
                        size={18}
                        color="#FFFFFF"
                      />
                    </TouchableOpacity>
                  </TouchableOpacity>

                  {/* Revealed Swipe Action Buttons (Review: Blue | Watched: Purple | Priority: Orange | Remove: Red) */}
                  {isActionsRevealed && (
                    <View style={styles.revealedActionsRow}>
                      <TouchableOpacity
                        style={[styles.actionSquareBtn, { backgroundColor: '#1E40AF' }]}
                        onPress={() => handleOpenReview(item.tmdbId, item.mediaType)}
                      >
                        <Ionicons name="create-outline" size={20} color="#FFFFFF" />
                        <Text style={styles.actionSquareText}>Review</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.actionSquareBtn, { backgroundColor: '#6D28D9' }]}
                        onPress={() => handleMarkAsWatched(item)}
                      >
                        <Ionicons name="eye-outline" size={20} color="#FFFFFF" />
                        <Text style={styles.actionSquareText}>Watched</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.actionSquareBtn, { backgroundColor: '#C2410C' }]}
                        onPress={() => setPriorityModalItem(item)}
                      >
                        <Ionicons name="pencil-outline" size={20} color="#FFFFFF" />
                        <Text style={styles.actionSquareText}>Priority</Text>
                      </TouchableOpacity>

                      <TouchableOpacity
                        style={[styles.actionSquareBtn, { backgroundColor: '#991B1B' }]}
                        onPress={() => handleRemoveFromWatchlist(item)}
                      >
                        <Ionicons name="trash-outline" size={20} color="#FFFFFF" />
                        <Text style={styles.actionSquareText}>Remove</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </View>
              );
            }}
          />
        )}
      </View>
    );
  };

  // ── Render SECTION 3: Watch History ──
  const renderWatchHistorySection = () => {
    return (
      <View style={{ flex: 1 }}>
        {/* Search Input Bar */}
        <View style={styles.searchBarContainer}>
          <Ionicons name="search" size={16} color="#8E8A9F" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchTextInput}
            placeholder="Search by title..."
            placeholderTextColor="#6B7280"
            value={historySearchQuery}
            onChangeText={setHistorySearchQuery}
          />
          {historySearchQuery ? (
            <TouchableOpacity onPress={() => setHistorySearchQuery('')}>
              <Ionicons name="close-circle" size={18} color="#8E8A9F" />
            </TouchableOpacity>
          ) : null}
        </View>

        {/* Media Type Filter Chips: All | Movies | Shows | Anime */}
        <View style={styles.historyFiltersRow}>
          {(['all', 'movies', 'shows', 'anime'] as HistoryMediaType[]).map((typeKey) => {
            const isSelected = historyMediaType === typeKey;
            const labels: Record<HistoryMediaType, string> = {
              all: 'All',
              movies: 'Movies',
              shows: 'Shows',
              anime: 'Anime',
            };
            return (
              <TouchableOpacity
                key={typeKey}
                style={[styles.filterChip, isSelected && styles.filterChipActive]}
                onPress={() => setHistoryMediaType(typeKey)}
                activeOpacity={0.8}
              >
                <Text style={[styles.filterChipText, isSelected && styles.filterChipTextActive]}>
                  {labels[typeKey]}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>

        {/* History Grouped Month-Wise */}
        {isLoadingHistory && historyGroups.length === 0 ? (
          <LibrarySkeleton section="watch_history" />
        ) : historyGroups.length === 0 ? (
          <View style={styles.centerContainer}>
            <Ionicons name="refresh-outline" size={48} color="#4B5563" style={{ marginBottom: 12 }} />
            <Text style={styles.emptyTitle}>No Watch History</Text>
            <Text style={styles.emptySubtitle}>You haven't marked any media as watched yet.</Text>
          </View>
        ) : (
          <FlatList
            data={historyGroups}
            keyExtractor={(item) => item.month}
            contentContainerStyle={styles.historyListContent}
            refreshing={isRefreshing}
            onRefresh={handlePullRefresh}
            renderItem={({ item: monthGroup }) => (
              <View style={styles.monthGroupBlock}>
                {/* Month Heading */}
                <Text style={styles.monthGroupHeading}>{monthGroup.month}</Text>

                {/* Items in that month */}
                {monthGroup.items.map((hItem) => {
                  const posterUri = getTmdbImageUrl(hItem.posterPath);
                  const year = hItem.releaseDate ? hItem.releaseDate.substring(0, 4) : '';

                  // Verdict badge color & label
                  let verdictBadgeBg = '#10B981';
                  let verdictBadgeText = 'Go For It';
                  let verdictTextColor = '#07050E';

                  if (hItem.userVerdict === 'perfection') {
                    verdictBadgeBg = '#A855F7';
                    verdictBadgeText = 'Perfection';
                    verdictTextColor = '#FFFFFF';
                  } else if (hItem.userVerdict === 'timepass') {
                    verdictBadgeBg = '#FBBF24';
                    verdictBadgeText = 'Timepass';
                    verdictTextColor = '#07050E';
                  } else if (hItem.userVerdict === 'skip') {
                    verdictBadgeBg = '#FF4D6D';
                    verdictBadgeText = 'Skip';
                    verdictTextColor = '#FFFFFF';
                  }

                  return (
                    <TouchableOpacity
                      key={hItem._id}
                      style={styles.historyRowItem}
                      onPress={() => handleOpenReview(hItem.tmdbId, hItem.mediaType)}
                      activeOpacity={0.85}
                    >
                      {/* Poster */}
                      {posterUri ? (
                        <Image
                          source={{ uri: posterUri }}
                          style={styles.historyPoster}
                          contentFit="cover"
                          cachePolicy="memory-disk"
                          transition={150}
                          recyclingKey={`hist-${hItem._id}`}
                        />
                      ) : (
                        <View style={[styles.historyPoster, styles.watchLaterPosterPlaceholder]}>
                          <Ionicons name="film-outline" size={24} color="#8E8A9F" />
                        </View>
                      )}

                      {/* Info & Seasons */}
                      <View style={styles.historyInfoCol}>
                        <View style={styles.rowBetween}>
                          <Text style={styles.historyTitle} numberOfLines={1}>
                            {hItem.title}
                          </Text>

                          {/* Sentiment Badge OR Review Button */}
                          {hItem.userVerdict ? (
                            <View style={[styles.verdictBadge, { backgroundColor: verdictBadgeBg }]}>
                              <Text style={[styles.verdictBadgeText, { color: verdictTextColor }]}>
                                {verdictBadgeText}
                              </Text>
                            </View>
                          ) : (
                            <TouchableOpacity
                              style={styles.historyReviewBtn}
                              onPress={() => handleOpenReview(hItem.tmdbId, hItem.mediaType)}
                              activeOpacity={0.8}
                            >
                              <Ionicons name="create-outline" size={13} color="#FFFFFF" style={{ marginRight: 4 }} />
                              <Text style={styles.historyReviewBtnText}>Review</Text>
                            </TouchableOpacity>
                          )}
                        </View>

                        <Text style={styles.historyMeta}>
                          {hItem.mediaType === 'tv' ? 'Show' : 'Movie'}
                          {year ? ` • ${year}` : ''} • {formatRelativeTime(hItem.watchedAt)}
                        </Text>

                        {/* TV Series Watched Season Badges ([S1] [S2]) */}
                        {hItem.mediaType === 'tv' && hItem.watchedSeasons.length > 0 && (
                          <View style={styles.seasonBadgesRow}>
                            {hItem.watchedSeasons.map((sNum) => (
                              <View key={sNum} style={styles.seasonBadgeChip}>
                                <Text style={styles.seasonBadgeChipText}>{`S${sNum}`}</Text>
                              </View>
                            ))}
                          </View>
                        )}
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </View>
            )}
          />
        )}
      </View>
    );
  };

  // ── Render Create Collection Modal ──
  const renderCreateCollectionModal = () => (
    <Modal
      visible={isCreateModalVisible}
      transparent
      animationType="slide"
      onRequestClose={() => setIsCreateModalVisible(false)}
    >
      <View style={styles.modalBackdrop}>
        <View style={styles.modalSheet}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Create Collection</Text>
            <TouchableOpacity onPress={() => setIsCreateModalVisible(false)}>
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <Text style={styles.inputLabel}>Collection Name</Text>
          <TextInput
            style={styles.modalTextInput}
            placeholder="e.g. Malayalam Masterpieces"
            placeholderTextColor="#6B7280"
            value={createTitle}
            onChangeText={setCreateTitle}
          />

          <Text style={styles.inputLabel}>Description (Optional)</Text>
          <TextInput
            style={[styles.modalTextInput, { height: 75, textAlignVertical: 'top' }]}
            placeholder="What makes this collection special?"
            placeholderTextColor="#6B7280"
            multiline
            numberOfLines={3}
            value={createDescription}
            onChangeText={setCreateDescription}
          />

          <Text style={styles.inputLabel}>Privacy</Text>
          <View style={styles.privacyOptionRow}>
            <TouchableOpacity
              style={[
                styles.privacyOption,
                createVisibility === 'public' && styles.privacyOptionActive,
              ]}
              onPress={() => setCreateVisibility('public')}
            >
              <Ionicons
                name="globe-outline"
                size={16}
                color={createVisibility === 'public' ? '#FFFFFF' : '#8E8A9F'}
                style={{ marginRight: 6 }}
              />
              <Text
                style={[
                  styles.privacyOptionText,
                  createVisibility === 'public' && styles.privacyOptionTextActive,
                ]}
              >
                Public
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[
                styles.privacyOption,
                createVisibility === 'private' && styles.privacyOptionActive,
              ]}
              onPress={() => setCreateVisibility('private')}
            >
              <Ionicons
                name="lock-closed-outline"
                size={16}
                color={createVisibility === 'private' ? '#FFFFFF' : '#8E8A9F'}
                style={{ marginRight: 6 }}
              />
              <Text
                style={[
                  styles.privacyOptionText,
                  createVisibility === 'private' && styles.privacyOptionTextActive,
                ]}
              >
                Private
              </Text>
            </TouchableOpacity>
          </View>

          <TouchableOpacity
            style={[
              styles.createSubmitButton,
              (!createTitle.trim() || isSubmittingCollection) && { opacity: 0.5 },
            ]}
            onPress={handleCreateCollection}
            disabled={!createTitle.trim() || isSubmittingCollection}
          >
            {isSubmittingCollection ? (
              <ActivityIndicator size="small" color="#FFFFFF" />
            ) : (
              <Text style={styles.createSubmitButtonText}>Create Collection</Text>
            )}
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

  // ── Render Change Priority Modal ──
  const renderPriorityModal = () => (
    <Modal
      visible={!!priorityModalItem}
      transparent
      animationType="fade"
      onRequestClose={() => setPriorityModalItem(null)}
    >
      <View style={styles.modalBackdrop}>
        <View style={styles.priorityModalSheet}>
          <Text style={styles.modalTitle}>Set Priority</Text>
          <Text style={styles.modalSub}>{priorityModalItem?.title}</Text>

          <TouchableOpacity
            style={styles.prioritySelectionRow}
            onPress={() => handleUpdatePriority('asap')}
          >
            <Text style={{ fontSize: 18, marginRight: 10 }}>🚀</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.priorityRowTitle}>ASAP</Text>
              <Text style={styles.priorityRowSub}>Watch as soon as possible</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.prioritySelectionRow}
            onPress={() => handleUpdatePriority('weekend')}
          >
            <Text style={{ fontSize: 18, marginRight: 10 }}>🍹</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.priorityRowTitle}>Weekend</Text>
              <Text style={styles.priorityRowSub}>Plan to watch during weekend</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.prioritySelectionRow}
            onPress={() => handleUpdatePriority('someday')}
          >
            <Text style={{ fontSize: 18, marginRight: 10 }}>🐌</Text>
            <View style={{ flex: 1 }}>
              <Text style={styles.priorityRowTitle}>Someday</Text>
              <Text style={styles.priorityRowSub}>Watch when time permits</Text>
            </View>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.priorityCancelButton}
            onPress={() => setPriorityModalItem(null)}
          >
            <Text style={styles.priorityCancelButtonText}>Cancel</Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );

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

      {/* Overlays from Header */}
      {activeOverlay === 'menu' && (
        <MenuOverlay onClose={() => setActiveOverlay('none')} />
      )}
      {activeOverlay === 'explore' && (
        <BrowseByOverlay onClose={() => setActiveOverlay('none')} />
      )}
      {activeOverlay === 'notifications' && (
        <NotificationsOverlay onClose={() => setActiveOverlay('none')} />
      )}

      {/* Main Screen Content */}
      {activeOverlay === 'none' && (
        <>
          {renderMainNavigation()}

          {activeSection === 'collections' && renderCollectionsSection()}
          {activeSection === 'watch_later' && renderWatchLaterSection()}
          {activeSection === 'watch_history' && renderWatchHistorySection()}
        </>
      )}

      {renderCreateCollectionModal()}
      {renderPriorityModal()}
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
    backgroundColor: '#000000',
    borderBottomWidth: 1,
    borderBottomColor: '#1A1728',
  },
  mainNavCenteredRow: {
    flexDirection: 'row',
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
  },
  centeredSection: {
    flex: 1,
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
    fontSize: 13.5,
    fontWeight: '600',
  },
  mainNavTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  mainNavIndicator: {
    position: 'absolute',
    bottom: 0,
    width: '65%',
    height: 2.5,
    backgroundColor: '#FFFFFF',
    borderRadius: 2,
  },

  // Subfilter Bar
  subFilterBar: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 12,
  },
  subPillsGroup: {
    flexDirection: 'row',
    gap: 8,
  },
  subPill: {
    backgroundColor: '#131021',
    borderWidth: 1,
    borderColor: '#26213D',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 18,
  },
  subPillActive: {
    backgroundColor: '#26203D',
    borderColor: '#FFFFFF',
  },
  subPillText: {
    color: '#8E8A9F',
    fontSize: 12,
    fontWeight: '600',
  },
  subPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  searchIconButton: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#161326',
    borderWidth: 1,
    borderColor: '#2A2445',
    alignItems: 'center',
    justifyContent: 'center',
  },

  searchBarContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#131021',
    borderWidth: 1,
    borderColor: '#2A2445',
    marginHorizontal: 16,
    marginBottom: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 10,
  },
  searchTextInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 13,
    padding: 0,
  },

  // Collections Card
  collectionsListContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
    gap: 16,
  },
  collectionColumnWrapper: {
    gap: 16,
  },
  collectionCard: {
    backgroundColor: '#0F0D1B',
    borderRadius: 14,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#241F38',
  },
  collectionCoverWrapper: {
    width: '100%',
    aspectRatio: 16 / 9,
    maxHeight: 210,
    backgroundColor: '#18152B',
  },
  collectionCoverWrapperTablet: {
    aspectRatio: 16 / 10,
    maxHeight: 190,
  },
  collectionCoverImage: {
    width: '100%',
    height: '100%',
  },
  collectionCoverPlaceholder: {
    width: '100%',
    height: '100%',
    justifyContent: 'center',
    alignItems: 'center',
  },
  collectionInfo: {
    padding: 12,
  },
  collectionTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    marginBottom: 4,
  },
  collectionMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  collectionMetaBullet: {
    color: '#5C5778',
    fontSize: 12,
  },
  collectionMetaText: {
    color: '#8E8A9F',
    fontSize: 11,
    fontWeight: '500',
  },
  floatingAddButton: {
    position: 'absolute',
    bottom: 24,
    right: 20,
    width: 54,
    height: 54,
    borderRadius: 27,
    backgroundColor: '#8B5CF6',
    alignItems: 'center',
    justifyContent: 'center',
    elevation: 8,
    shadowColor: '#8B5CF6',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
  },

  // Watch Later Styles
  dropdownsBar: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    paddingVertical: 12,
    gap: 10,
  },
  dropdownButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12101E',
    borderWidth: 1,
    borderColor: '#26213D',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
  },
  dropdownButtonText: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '600',
  },
  dropdownMenu: {
    position: 'absolute',
    top: 40,
    left: 0,
    backgroundColor: '#171329',
    borderWidth: 1,
    borderColor: '#342D4F',
    borderRadius: 12,
    paddingVertical: 4,
    minWidth: 140,
    elevation: 10,
    shadowColor: '#000',
    shadowOpacity: 0.5,
    shadowRadius: 10,
    zIndex: 99,
  },
  dropdownMenuItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingVertical: 10,
  },
  dropdownMenuItemActive: {
    backgroundColor: 'rgba(139, 92, 246, 0.15)',
  },
  dropdownMenuItemText: {
    color: '#D1D5DB',
    fontSize: 12.5,
    fontWeight: '500',
  },
  dropdownMenuItemTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },

  watchLaterListContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
    gap: 12,
  },
  watchLaterRowWrapper: {
    marginBottom: 4,
  },
  watchLaterCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#110F1F',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#241F38',
    paddingRight: 10,
  },
  watchLaterPoster: {
    width: 68,
    height: 96,
    backgroundColor: '#1A162B',
  },
  watchLaterPosterPlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  watchLaterInfo: {
    flex: 1,
    paddingLeft: 12,
    paddingVertical: 8,
  },
  watchLaterTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  watchLaterMeta: {
    color: '#8E8A9F',
    fontSize: 11.5,
    marginTop: 3,
  },
  watchLaterPriorityText: {
    color: '#38BDF8',
    fontSize: 10.5,
    fontWeight: '700',
    marginTop: 4,
  },
  swipeChevronButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1E1933',
    alignItems: 'center',
    justifyContent: 'center',
  },

  // Revealed Action Buttons
  revealedActionsRow: {
    flexDirection: 'row',
    marginTop: 6,
    borderRadius: 10,
    overflow: 'hidden',
    height: 60,
  },
  actionSquareBtn: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 6,
  },
  actionSquareText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    marginTop: 3,
  },

  // Watch History Styles
  historyFiltersRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginBottom: 12,
    gap: 8,
  },
  filterChip: {
    backgroundColor: '#12101E',
    borderWidth: 1,
    borderColor: '#241F38',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 16,
  },
  filterChipActive: {
    backgroundColor: '#26203D',
    borderColor: '#FFFFFF',
  },
  filterChipText: {
    color: '#8E8A9F',
    fontSize: 12,
    fontWeight: '600',
  },
  filterChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },

  historyListContent: {
    paddingHorizontal: 16,
    paddingBottom: 40,
  },
  monthGroupBlock: {
    marginBottom: 20,
  },
  monthGroupHeading: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '800',
    letterSpacing: 0.5,
    marginBottom: 10,
  },
  historyRowItem: {
    flexDirection: 'row',
    backgroundColor: '#110F1F',
    borderRadius: 12,
    overflow: 'hidden',
    borderWidth: 1,
    borderColor: '#241F38',
    marginBottom: 10,
    paddingRight: 10,
  },
  historyPoster: {
    width: 68,
    height: 96,
    backgroundColor: '#1A162B',
  },
  historyInfoCol: {
    flex: 1,
    paddingLeft: 12,
    paddingVertical: 8,
    justifyContent: 'center',
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  historyTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
    flex: 1,
  },
  historyMeta: {
    color: '#8E8A9F',
    fontSize: 11.5,
    marginTop: 3,
  },
  verdictBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  verdictBadgeText: {
    fontSize: 10.5,
    fontWeight: '800',
  },
  historyReviewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#1E1933',
    borderWidth: 1,
    borderColor: '#3D3366',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  historyReviewBtnText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '600',
  },
  seasonBadgesRow: {
    flexDirection: 'row',
    gap: 6,
    marginTop: 6,
  },
  seasonBadgeChip: {
    backgroundColor: '#064E3B',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  seasonBadgeChipText: {
    color: '#34D399',
    fontSize: 11,
    fontWeight: '800',
  },

  // Modal Styles
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#0F0D1B',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: '#292442',
    padding: 20,
    paddingBottom: 36,
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  modalSub: {
    color: '#8E8A9F',
    fontSize: 12,
    marginBottom: 16,
  },
  inputLabel: {
    color: '#9CA3AF',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 6,
    marginTop: 8,
  },
  modalTextInput: {
    backgroundColor: '#181528',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    color: '#FFFFFF',
    fontSize: 13,
    borderWidth: 1,
    borderColor: '#292442',
  },
  privacyOptionRow: {
    flexDirection: 'row',
    gap: 10,
    marginTop: 4,
    marginBottom: 16,
  },
  privacyOption: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#141124',
    borderWidth: 1,
    borderColor: '#292442',
    paddingVertical: 10,
    borderRadius: 10,
  },
  privacyOptionActive: {
    backgroundColor: '#26203D',
    borderColor: '#8B5CF6',
  },
  privacyOptionText: {
    color: '#8E8A9F',
    fontSize: 13,
    fontWeight: '600',
  },
  privacyOptionTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  createSubmitButton: {
    backgroundColor: '#8B5CF6',
    borderRadius: 12,
    paddingVertical: 14,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 8,
  },
  createSubmitButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },

  // Priority Selection Modal
  priorityModalSheet: {
    backgroundColor: '#0F0D1B',
    borderRadius: 20,
    borderWidth: 1,
    borderColor: '#292442',
    padding: 20,
    marginHorizontal: 20,
    marginBottom: 'auto',
    marginTop: 'auto',
  },
  prioritySelectionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#141124',
    borderWidth: 1,
    borderColor: '#26213D',
    padding: 12,
    borderRadius: 12,
    marginBottom: 10,
  },
  priorityRowTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  priorityRowSub: {
    color: '#8E8A9F',
    fontSize: 11.5,
    marginTop: 2,
  },
  priorityCancelButton: {
    paddingVertical: 10,
    alignItems: 'center',
    marginTop: 6,
  },
  priorityCancelButtonText: {
    color: '#EF4444',
    fontSize: 13,
    fontWeight: '700',
  },

  // Common Empty & Loading
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 60,
  },
  loadingText: {
    color: '#8E8A9F',
    fontSize: 13,
    marginTop: 10,
    fontWeight: '500',
  },
  emptyTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    textAlign: 'center',
  },
  emptySubtitle: {
    color: '#8E8A9F',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
    lineHeight: 18,
  },
});
