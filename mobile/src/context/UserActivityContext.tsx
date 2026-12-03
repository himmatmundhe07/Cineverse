/**
 * UserActivityContext — Single Source of Truth for all user-media interactions
 *
 * Manages:
 *  - Watch Later (watchlist)
 *  - Watch History
 *  - Collections membership
 *
 * Any screen that reads or mutates these states uses this context.
 * Updates here propagate globally — no stale UI.
 */
import React, {
  createContext,
  useContext,
  useState,
  useCallback,
  useMemo,
  useRef,
  ReactNode,
} from 'react';
import { Alert } from 'react-native';
import { api } from '../api/client';

// ── Types ──────────────────────────────────────────────────────────

export interface MediaStatus {
  isWatchlisted: boolean;
  isWatched: boolean;
  watchlistPriority?: 'asap' | 'weekend' | 'someday';
  isInterested?: boolean;
  interestedCount?: number;
}

export interface WatchlistItem {
  _id: string;
  tmdbId: number;
  mediaType: 'movie' | 'tv' | 'anime';
  priority: 'asap' | 'weekend' | 'someday';
  title: string;
  posterPath?: string | null;
  releaseDate?: string;
  createdAt: string;
}

export interface WatchHistoryGroupItem {
  _id: string;
  tmdbId: number;
  mediaType: string;
  title: string;
  posterPath?: string | null;
  releaseDate?: string;
  watchedAt: string;
  watchedSeasons: number[];
  userVerdict?: string | null;
  reviewId?: string | null;
}

export interface WatchHistoryMonthGroup {
  month: string;
  items: WatchHistoryGroupItem[];
}

export interface CollectionItem {
  _id: string;
  title: string;
  description?: string;
  visibility: 'public' | 'private';
  coverImageUrl?: string | null;
  itemCount: number;
  likesCount: number;
  owner?: {
    _id?: string;
    username: string;
    fullName?: string;
    picture?: string | null;
  };
  items?: Array<{
    tmdbId: number;
    mediaType: string;
    title: string;
    posterPath?: string | null;
  }>;
}

interface UserActivityContextType {
  // ── Per-media status cache (tmdbId → MediaStatus) ──
  mediaStatuses: Record<string, MediaStatus>;

  // ── Watchlist ──
  watchlist: WatchlistItem[];
  isLoadingWatchlist: boolean;
  fetchWatchlist: () => Promise<void>;
  addToWatchlist: (params: {
    tmdbId: number;
    mediaType: string;
    title: string;
    posterPath?: string | null;
    releaseDate?: string;
    trailerKey?: string | null;
    priority?: 'asap' | 'weekend' | 'someday';
  }) => Promise<void>;
  removeFromWatchlist: (tmdbId: number, mediaType: string) => Promise<void>;
  updateWatchlistPriority: (tmdbId: number, mediaType: string, priority: 'asap' | 'weekend' | 'someday') => Promise<void>;
  isWatchlisted: (tmdbId: number) => boolean;

  // ── Watch History ──
  historyGroups: WatchHistoryMonthGroup[];
  isLoadingHistory: boolean;
  fetchHistory: (opts?: { type?: string; q?: string }) => Promise<void>;
  markAsWatched: (params: {
    tmdbId: number;
    mediaType: string;
    title: string;
    posterPath?: string | null;
    releaseDate?: string;
  }) => Promise<void>;
  removeFromWatched: (tmdbId: number, mediaType: string) => Promise<void>;
  isWatched: (tmdbId: number) => boolean;

  // ── Collections ──
  myCollections: CollectionItem[];
  savedCollections: CollectionItem[];
  isLoadingCollections: boolean;
  fetchCollections: () => Promise<void>;
  createCollection: (params: { title: string; description?: string; visibility: 'public' | 'private' }) => Promise<CollectionItem>;
  toggleItemInCollection: (collectionId: string, tmdbId: number, mediaType: string, title: string, posterPath?: string | null) => Promise<{ added: boolean }>;
  toggleSaveCollection: (collectionId: string) => Promise<void>;
  deleteCollection: (collectionId: string) => Promise<void>;

  // ── Interest Sync ──
  toggleInterest: (tmdbId: number, mediaType: string) => Promise<{ isInterested: boolean; interestedCount: number }>;

  // ── Refresh signals (for Library tab, Home, and Profile to know when to reload) ──
  watchlistVersion: number;
  historyVersion: number;
  collectionsVersion: number;
  reviewsVersion: number;
  profileVersion: number;
  interestVersion: number;
  triggerReviewsSync: () => void;
  triggerProfileSync: () => void;
  triggerInterestSync: () => void;

  // ── Load media status for a single item ──
  loadMediaStatus: (tmdbId: number, mediaType: string, force?: boolean) => Promise<MediaStatus>;
}

// ── Context Setup ──────────────────────────────────────────────────

const UserActivityContext = createContext<UserActivityContextType | undefined>(undefined);

// ── Provider ───────────────────────────────────────────────────────

export const UserActivityProvider = ({ children }: { children: ReactNode }) => {
  // Per-media status cache: keyed by `${tmdbId}:${mediaType}`
  const [mediaStatuses, setMediaStatuses] = useState<Record<string, MediaStatus>>({});

  // Watchlist
  const [watchlist, setWatchlist] = useState<WatchlistItem[]>([]);
  const [isLoadingWatchlist, setIsLoadingWatchlist] = useState(false);
  const [watchlistVersion, setWatchlistVersion] = useState(0);
  const watchlistFetched = useRef(false);

  // History
  const [historyGroups, setHistoryGroups] = useState<WatchHistoryMonthGroup[]>([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);
  const [historyVersion, setHistoryVersion] = useState(0);

  // Collections
  const [myCollections, setMyCollections] = useState<CollectionItem[]>([]);
  const [savedCollections, setSavedCollections] = useState<CollectionItem[]>([]);
  const [isLoadingCollections, setIsLoadingCollections] = useState(false);
  const [collectionsVersion, setCollectionsVersion] = useState(0);

  // Reviews, Profile & Interest Sync signals
  const [reviewsVersion, setReviewsVersion] = useState(0);
  const [profileVersion, setProfileVersion] = useState(0);
  const [interestVersion, setInterestVersion] = useState(0);

  const mediaStatusesRef = useRef(mediaStatuses);
  mediaStatusesRef.current = mediaStatuses;

  const triggerReviewsSync = useCallback(() => {
    setReviewsVersion((v) => v + 1);
  }, []);

  const triggerProfileSync = useCallback(() => {
    setProfileVersion((v) => v + 1);
  }, []);

  const triggerInterestSync = useCallback(() => {
    setInterestVersion((v) => v + 1);
  }, []);

  // ── Helper: set per-media status in cache ──
  const setStatusFor = useCallback((tmdbId: number, mediaType: string, patch: Partial<MediaStatus>) => {
    const key = `${tmdbId}:${mediaType}`;
    setMediaStatuses((prev) => ({
      ...prev,
      [key]: { ...((prev[key]) ?? { isWatchlisted: false, isWatched: false }), ...patch },
    }));
  }, []);

  // ── Load media status from server (watchlist + history + interest check) ──
  const loadMediaStatus = useCallback(async (tmdbId: number, mediaType: string, _force = true): Promise<MediaStatus> => {
    const key = `${tmdbId}:${mediaType}`;

    try {
      const [wlRes, whRes, intRes] = await Promise.allSettled([
        api.get<{ success: boolean; inWatchlist: boolean; priority?: string }>(`/social/watchlist/status/${tmdbId}?type=${mediaType}`),
        api.get<{ success: boolean; watched: boolean }>(`/social/watch-history/status/${tmdbId}?type=${mediaType}`),
        api.get<{ success: boolean; isInterested: boolean; interestedCount: number }>(`/social/interest/${tmdbId}?type=${mediaType}`),
      ]);

      const inWatchlist = wlRes.status === 'fulfilled' && wlRes.value.success ? wlRes.value.inWatchlist : false;
      const priority = wlRes.status === 'fulfilled' && wlRes.value.priority
        ? wlRes.value.priority as 'asap' | 'weekend' | 'someday'
        : 'someday';
      const watched = whRes.status === 'fulfilled' && whRes.value.success ? whRes.value.watched : false;
      const isInterested = intRes.status === 'fulfilled' && intRes.value.success ? !!intRes.value.isInterested : false;
      const interestedCount = intRes.status === 'fulfilled' && intRes.value.success ? (intRes.value.interestedCount || 0) : 0;

      const status: MediaStatus = {
        isWatchlisted: inWatchlist,
        isWatched: watched,
        watchlistPriority: priority,
        isInterested,
        interestedCount,
      };
      setStatusFor(tmdbId, mediaType, status);
      return status;
    } catch {
      return mediaStatusesRef.current[key] || { isWatchlisted: false, isWatched: false, isInterested: false, interestedCount: 0 };
    }
  }, [setStatusFor]);

  // ── Toggle Interest with Optimistic Update & Global Sync ──
  const toggleInterest = useCallback(async (
    tmdbId: number,
    mediaType: string
  ): Promise<{ isInterested: boolean; interestedCount: number }> => {
    const key = `${tmdbId}:${mediaType}`;
    const current = mediaStatusesRef.current[key] || {};
    const prevInterested = Boolean(current.isInterested);
    const prevCount = current.interestedCount ?? 0;

    const optimisticInterested = !prevInterested;
    const optimisticCount = prevInterested ? Math.max(0, prevCount - 1) : prevCount + 1;

    setStatusFor(tmdbId, mediaType, {
      isInterested: optimisticInterested,
      interestedCount: optimisticCount,
    });

    try {
      const res = await api.post<{ success: boolean; isInterested: boolean; interestedCount: number }>(
        `/social/interest/${tmdbId}`,
        { mediaType }
      );
      if (res.success) {
        setStatusFor(tmdbId, mediaType, {
          isInterested: res.isInterested,
          interestedCount: res.interestedCount,
        });
        setInterestVersion((v) => v + 1);
        return { isInterested: res.isInterested, interestedCount: res.interestedCount };
      }
      throw new Error('Failed to update interest');
    } catch (err) {
      // Rollback on failure
      setStatusFor(tmdbId, mediaType, {
        isInterested: prevInterested,
        interestedCount: prevCount,
      });
      throw err;
    }
  }, [setStatusFor]);

  // ── Watchlist ──────────────────────────────────────────────────

  const fetchWatchlist = useCallback(async () => {
    setIsLoadingWatchlist(true);
    try {
      const res = await api.get<{ success: boolean; watchlist: WatchlistItem[] }>('/social/watchlist');
      if (res.success) {
        const items = res.watchlist || [];
        setWatchlist(items);
        watchlistFetched.current = true;
        // Sync per-media cache
        setMediaStatuses((prev) => {
          const next = { ...prev };
          items.forEach((it) => {
            const k = `${it.tmdbId}:${it.mediaType}`;
            next[k] = { ...((next[k]) ?? { isWatched: false }), isWatchlisted: true, watchlistPriority: it.priority };
          });
          return next;
        });
        setWatchlistVersion((v) => v + 1);
      }
    } catch (err) {
      console.error('[UserActivity] fetchWatchlist error:', err);
    } finally {
      setIsLoadingWatchlist(false);
    }
  }, []);

  const addToWatchlist = useCallback(async (params: {
    tmdbId: number;
    mediaType: string;
    title: string;
    posterPath?: string | null;
    releaseDate?: string;
    trailerKey?: string | null;
    priority?: 'asap' | 'weekend' | 'someday';
  }) => {
    const { tmdbId, mediaType, title, posterPath, releaseDate, trailerKey, priority = 'someday' } = params;
    // Optimistic update
    setStatusFor(tmdbId, mediaType, { isWatchlisted: true, watchlistPriority: priority });

    try {
      const res = await api.post<{ success: boolean; watchlistItem: WatchlistItem }>('/social/watchlist', {
        tmdbId,
        mediaType,
        title,
        posterPath,
        releaseDate,
        trailerKey,
        priority,
      });
      if (res.success && res.watchlistItem) {
        setWatchlist((prev) => {
          // Avoid duplicates
          const filtered = prev.filter((it) => !(it.tmdbId === tmdbId && it.mediaType === mediaType));
          return [res.watchlistItem, ...filtered];
        });
        setWatchlistVersion((v) => v + 1);
      }
    } catch (err: any) {
      // Rollback optimistic update
      setStatusFor(tmdbId, mediaType, { isWatchlisted: false });
      Alert.alert('Error', err.message || 'Failed to add to Watch Later.');
    }
  }, [setStatusFor]);

  const removeFromWatchlist = useCallback(async (tmdbId: number, mediaType: string) => {
    // Optimistic update
    setStatusFor(tmdbId, mediaType, { isWatchlisted: false });
    setWatchlist((prev) => prev.filter((it) => !(it.tmdbId === tmdbId && it.mediaType === mediaType)));

    try {
      await api.delete(`/social/watchlist/${tmdbId}?type=${mediaType}`);
      setWatchlistVersion((v) => v + 1);
    } catch (err: any) {
      // Rollback
      await fetchWatchlist();
      Alert.alert('Error', err.message || 'Failed to remove from Watch Later.');
    }
  }, [setStatusFor, fetchWatchlist]);

  const updateWatchlistPriority = useCallback(async (tmdbId: number, mediaType: string, priority: 'asap' | 'weekend' | 'someday') => {
    // Optimistic update
    setStatusFor(tmdbId, mediaType, { watchlistPriority: priority });
    setWatchlist((prev) => prev.map((it) =>
      (it.tmdbId === tmdbId && it.mediaType === mediaType) ? { ...it, priority } : it
    ));

    try {
      await api.patch(`/social/watchlist/${tmdbId}/priority`, { priority, mediaType });
      setWatchlistVersion((v) => v + 1);
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to update priority.');
    }
  }, [setStatusFor]);

  const isWatchlisted = useCallback((tmdbId: number): boolean => {
    // Check the flat watchlist array first (most reliable)
    return watchlist.some((it) => it.tmdbId === tmdbId);
  }, [watchlist]);

  // ── Watch History ──────────────────────────────────────────────

  const fetchHistory = useCallback(async (opts?: { type?: string; q?: string }) => {
    setIsLoadingHistory(true);
    try {
      const params: Record<string, string> = { type: opts?.type || 'all' };
      if (opts?.q) params.q = opts.q;
      const res = await api.get<{ success: boolean; groups: WatchHistoryMonthGroup[] }>(
        '/social/watch-history',
        { params }
      );
      if (res.success) {
        const groups = res.groups || [];
        setHistoryGroups(groups);
        // Sync per-media cache
        setMediaStatuses((prev) => {
          const next = { ...prev };
          groups.forEach((g) => {
            g.items.forEach((it) => {
              const k = `${it.tmdbId}:${it.mediaType}`;
              next[k] = { ...((next[k]) ?? { isWatchlisted: false }), isWatched: true };
            });
          });
          return next;
        });
        setHistoryVersion((v) => v + 1);
      }
    } catch (err) {
      console.error('[UserActivity] fetchHistory error:', err);
    } finally {
      setIsLoadingHistory(false);
    }
  }, []);

  const markAsWatched = useCallback(async (params: {
    tmdbId: number;
    mediaType: string;
    title: string;
    posterPath?: string | null;
    releaseDate?: string;
  }) => {
    const { tmdbId, mediaType, title, posterPath, releaseDate } = params;
    // Optimistic update
    setStatusFor(tmdbId, mediaType, { isWatched: true, isWatchlisted: false });
    // Also remove from watchlist in-memory
    setWatchlist((prev) => prev.filter((it) => !(it.tmdbId === tmdbId && it.mediaType === mediaType)));

    try {
      await api.post('/social/watch-history', { tmdbId, mediaType, title, posterPath, releaseDate });
      setHistoryVersion((v) => v + 1);
      setWatchlistVersion((v) => v + 1);
      // Invalidate history so next open of Library refreshes
    } catch (err: any) {
      // Rollback
      setStatusFor(tmdbId, mediaType, { isWatched: false });
      Alert.alert('Error', err.message || 'Failed to mark as watched.');
    }
  }, [setStatusFor]);

  const removeFromWatched = useCallback(async (tmdbId: number, mediaType: string) => {
    // Optimistic update
    setStatusFor(tmdbId, mediaType, { isWatched: false });
    setHistoryGroups((prev) =>
      prev
        .map((g) => ({
          ...g,
          items: g.items.filter((it) => !(it.tmdbId === tmdbId && it.mediaType === mediaType)),
        }))
        .filter((g) => g.items.length > 0)
    );

    try {
      await api.delete(`/social/watch-history/${tmdbId}?type=${mediaType}`);
      setHistoryVersion((v) => v + 1);
    } catch (err: any) {
      // Rollback
      setStatusFor(tmdbId, mediaType, { isWatched: true });
      Alert.alert('Error', err.message || 'Failed to unmark as watched.');
    }
  }, [setStatusFor]);

  const isWatched = useCallback((tmdbId: number): boolean => {
    return historyGroups.some((g) => g.items.some((it) => it.tmdbId === tmdbId));
  }, [historyGroups]);

  // ── Collections ────────────────────────────────────────────────

  const fetchCollections = useCallback(async () => {
    setIsLoadingCollections(true);
    try {
      const [mineRes, savedRes] = await Promise.all([
        api.get<{ success: boolean; collections: CollectionItem[] }>('/social/collections/mine'),
        api.get<{ success: boolean; collections: CollectionItem[] }>('/social/collections/saved'),
      ]);
      if (mineRes.success) setMyCollections(mineRes.collections || []);
      if (savedRes.success) setSavedCollections(savedRes.collections || []);
      setCollectionsVersion((v) => v + 1);
    } catch (err) {
      console.error('[UserActivity] fetchCollections error:', err);
    } finally {
      setIsLoadingCollections(false);
    }
  }, []);

  const createCollection = useCallback(async (params: {
    title: string;
    description?: string;
    visibility: 'public' | 'private';
  }): Promise<CollectionItem> => {
    const res = await api.post<{ success: boolean; collection: CollectionItem }>('/social/collections', params);
    if (res.success && res.collection) {
      setMyCollections((prev) => [res.collection, ...prev]);
      setCollectionsVersion((v) => v + 1);
      return res.collection;
    }
    throw new Error('Failed to create collection');
  }, []);

  const toggleItemInCollection = useCallback(async (
    collectionId: string,
    tmdbId: number,
    mediaType: string,
    title: string,
    posterPath?: string | null,
  ): Promise<{ added: boolean }> => {
    const res = await api.post<{ success: boolean; added: boolean; collection: CollectionItem }>(
      `/social/collections/${collectionId}/toggle-item`,
      { tmdbId, mediaType, title, posterPath }
    );
    if (res.success) {
      // Update the specific collection in state
      setMyCollections((prev) =>
        prev.map((c) => c._id === collectionId ? { ...c, ...res.collection } : c)
      );
      setCollectionsVersion((v) => v + 1);
      return { added: res.added };
    }
    throw new Error('Failed to update collection');
  }, []);

  const toggleSaveCollection = useCallback(async (collectionId: string): Promise<void> => {
    const res = await api.post<{ success: boolean; isSaved: boolean }>(`/social/collections/${collectionId}/save`);
    if (res.success) {
      // Refresh both lists to get latest state
      await fetchCollections();
    }
  }, [fetchCollections]);

  const deleteCollection = useCallback(async (collectionId: string): Promise<void> => {
    await api.delete(`/social/collections/${collectionId}`);
    setMyCollections((prev) => prev.filter((c) => c._id !== collectionId));
    setCollectionsVersion((v) => v + 1);
  }, []);

  const contextValue = useMemo<UserActivityContextType>(
    () => ({
      mediaStatuses,
      // Watchlist
      watchlist,
      isLoadingWatchlist,
      fetchWatchlist,
      addToWatchlist,
      removeFromWatchlist,
      updateWatchlistPriority,
      isWatchlisted,
      // History
      historyGroups,
      isLoadingHistory,
      fetchHistory,
      markAsWatched,
      removeFromWatched,
      isWatched,
      // Collections
      myCollections,
      savedCollections,
      isLoadingCollections,
      fetchCollections,
      createCollection,
      toggleItemInCollection,
      toggleSaveCollection,
      deleteCollection,
      // Interest
      toggleInterest,
      // Versions & Sync Triggers
      watchlistVersion,
      historyVersion,
      collectionsVersion,
      reviewsVersion,
      profileVersion,
      interestVersion,
      triggerReviewsSync,
      triggerProfileSync,
      triggerInterestSync,
      // Status loader
      loadMediaStatus,
    }),
    [
      mediaStatuses,
      watchlist,
      isLoadingWatchlist,
      fetchWatchlist,
      addToWatchlist,
      removeFromWatchlist,
      updateWatchlistPriority,
      isWatchlisted,
      historyGroups,
      isLoadingHistory,
      fetchHistory,
      markAsWatched,
      removeFromWatched,
      isWatched,
      myCollections,
      savedCollections,
      isLoadingCollections,
      fetchCollections,
      createCollection,
      toggleItemInCollection,
      toggleSaveCollection,
      deleteCollection,
      toggleInterest,
      watchlistVersion,
      historyVersion,
      collectionsVersion,
      reviewsVersion,
      profileVersion,
      interestVersion,
      triggerReviewsSync,
      triggerProfileSync,
      triggerInterestSync,
      loadMediaStatus,
    ]
  );

  return (
    <UserActivityContext.Provider value={contextValue}>
      {children}
    </UserActivityContext.Provider>
  );
};

// ── Hook ────────────────────────────────────────────────────────────

export const useUserActivity = (): UserActivityContextType => {
  const ctx = useContext(UserActivityContext);
  if (!ctx) {
    throw new Error('useUserActivity must be used within a UserActivityProvider');
  }
  return ctx;
};
