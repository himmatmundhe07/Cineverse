import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import {
  FlatList,
  View,
  StyleSheet,
  RefreshControl,
  Platform,
} from 'react-native';
import { Image } from 'expo-image';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';

import { Colors, Layout } from '../constants';
import { AppHeader } from '../components/ui/AppHeader';
import { MostInterestedRail } from '../components/home/MostInterestedRail';
import { TwoColumnGrid } from '../components/home/TwoColumnGrid';
import { HorizontalPosterRail } from '../components/home/HorizontalPosterRail';
import { DashboardFullSkeleton } from '../components/skeletons/DashboardSkeletons';
import {
  MenuOverlay,
  BrowseByOverlay,
  NotificationsOverlay,
} from '../components/home/HeaderOverlays';
import { MediaCard } from '../types';
import {
  registerForPushNotificationsAsync,
  setupNotificationTapListener,
} from '../services/notificationService';
import {
  getCachedHomeSnapshot,
  fetchHomeDashboard,
  EMPTY_HOME_DASHBOARD_DATA,
  HomeDashboardData,
} from '../services/homeDashboardService';
import {
  fetchMostInterested,
  getCachedMostInterested,
  MostInterestedItem,
  MostInterestedPeriod,
} from '../services/mostInterestedService';
import { useUserActivity } from '../context/UserActivityContext';
import { DEVICE_PROFILE } from '../utils/deviceTier';

// Hoisted section icon elements so React.memo rails receive stable props across renders
const sectionAssetIconStyle = { width: 22, height: 22, borderRadius: 4 } as const;
const ICON_TALK = (
  <Image source={require('../../assets/Mic.png')} style={sectionAssetIconStyle} contentFit="contain" />
);
const ICON_EDITORS = (
  <Image source={require('../../assets/heart.png')} style={sectionAssetIconStyle} contentFit="contain" />
);
const ICON_NETFLIX = (
  <Image source={require('../../assets/Netfix.png')} style={sectionAssetIconStyle} contentFit="contain" />
);
const ICON_JIOHOTSTAR = (
  <Image source={require('../../assets/JioHotstar.png')} style={sectionAssetIconStyle} contentFit="contain" />
);
const ICON_PRIME = (
  <Image source={require('../../assets/Prime video.png')} style={sectionAssetIconStyle} contentFit="contain" />
);
const ICON_CRUNCHYROLL = (
  <Image source={require('../../assets/Crunchyroll.png')} style={sectionAssetIconStyle} contentFit="contain" />
);
const ICON_SONYLIV = (
  <Image source={require('../../assets/Sony Liv.png')} style={sectionAssetIconStyle} contentFit="contain" />
);

type DashboardSectionItem =
  | { key: 'most_interested' }
  | { key: 'talk_of_the_town' }
  | { key: 'editors_pick' }
  | { key: 'ott_netflix' }
  | { key: 'ott_hotstar' }
  | { key: 'ott_prime' }
  | { key: 'ott_crunchyroll' }
  | { key: 'ott_sonyliv' };

export default function DiscoverScreen() {
  const { interestVersion, mediaStatuses } = useUserActivity();

  const [refreshing, setRefreshing] = useState(false);
  const [activeOverlay, setActiveOverlay] = useState<'none' | 'menu' | 'explore' | 'notifications'>('none');

  // Unified single-snapshot dashboard state (hydrated in 1 pass)
  const [dashboard, setDashboard] = useState<HomeDashboardData>(EMPTY_HOME_DASHBOARD_DATA);
  const [isHydratingCache, setIsHydratingCache] = useState(true);

  // Period-specific Most Interested controls (isolated from lower rails)
  const [interestPeriod, setInterestPeriod] = useState<MostInterestedPeriod>('all_time');
  const [isLoadingInterestPeriod, setIsLoadingInterestPeriod] = useState(false);
  const [interestError, setInterestError] = useState<string | null>(null);

  const versionHashRef = useRef<string | null>(null);
  const didInitialHomeLoadRef = useRef(false);
  const prevPeriodRef = useRef<MostInterestedPeriod>('all_time');
  const prevInterestVersionRef = useRef<number>(interestVersion);

  // ── 1. Mount: Single Snapshot Hydration -> Conditional 304 GET /api/discover/home ──
  useEffect(() => {
    let isMounted = true;

    registerForPushNotificationsAsync().catch(() => {});
    const subscription = setupNotificationTapListener();

    const initDashboard = async () => {
      let cachedHash: string | null = null;
      try {
        const snapshot = await getCachedHomeSnapshot();
        if (isMounted && snapshot) {
          cachedHash = snapshot.versionHash;
          versionHashRef.current = snapshot.versionHash;
          setDashboard(snapshot.data);
          setIsHydratingCache(false); // Warm start: paint cached snapshot at 0ms with no skeleton flash
        }
      } catch {}

      try {
        const res = await fetchHomeDashboard(cachedHash, false);
        if (!isMounted) return;
        if (!res.notModified) {
          versionHashRef.current = res.snapshot.versionHash;
          setDashboard(res.snapshot.data);
        }
      } catch (err: any) {
        if (isMounted && !cachedHash) {
          setInterestError(err?.message || 'Unable to load Home Dashboard');
        }
      } finally {
        if (isMounted) {
          didInitialHomeLoadRef.current = true;
          setIsHydratingCache(false);
        }
      }
    };

    initDashboard();

    return () => {
      isMounted = false;
      subscription.remove();
    };
  }, []);

  // ── 2. Period Filter Switch or Global Interest Sync ────────────────────────
  const loadMostInterestedPeriod = useCallback(async (period: MostInterestedPeriod, useCacheFirst = true) => {
    setInterestError(null);
    let hadCached = false;

    if (useCacheFirst) {
      const cached = await getCachedMostInterested(period);
      if (cached && cached.items.length > 0) {
        hadCached = true;
        setDashboard((prev) => ({
          ...prev,
          mostInterested: cached.items,
          totalEligibleInterest: cached.totalEligible,
        }));
        setIsLoadingInterestPeriod(false);
      }
    }

    if (!hadCached) {
      setIsLoadingInterestPeriod(true);
    }

    try {
      const res = await fetchMostInterested(period, 20);
      setDashboard((prev) => ({
        ...prev,
        mostInterested: res.items,
        totalEligibleInterest: res.totalEligible,
      }));
      setInterestError(null);
    } catch (err: any) {
      setInterestError(err?.message || 'Could not load Most Interested');
    } finally {
      setIsLoadingInterestPeriod(false);
    }
  }, []);

  useEffect(() => {
    const periodChanged = prevPeriodRef.current !== interestPeriod;
    const interestMutated = prevInterestVersionRef.current !== interestVersion;

    prevPeriodRef.current = interestPeriod;
    prevInterestVersionRef.current = interestVersion;

    // Initial mount 'all_time' is already satisfied by unified GET /api/discover/home
    if (!periodChanged && !interestMutated) return;

    loadMostInterestedPeriod(interestPeriod, periodChanged);
  }, [interestPeriod, interestVersion, loadMostInterestedPeriod]);

  // Optimistically sync interestedCount on visible Most Interested items immediately
  const syncedMostInterested = useMemo(() => {
    return dashboard.mostInterested.map((item) => {
      const status = mediaStatuses[`${item.tmdbId}:${item.mediaType}`];
      if (status && typeof status.interestedCount === 'number') {
        return { ...item, interestedCount: status.interestedCount };
      }
      return item;
    });
  }, [dashboard.mostInterested, mediaStatuses]);

  // ── 3. Pull-to-Refresh via single conditional /api/discover/home ───────────
  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const tasks: Array<Promise<any>> = [
        fetchHomeDashboard(versionHashRef.current, false).then((res) => {
          if (!res.notModified) {
            versionHashRef.current = res.snapshot.versionHash;
            setDashboard((prev) => {
              // If user has a non-default period active, keep their selected period list for Most Interested
              if (interestPeriod !== 'all_time') {
                return {
                  ...res.snapshot.data,
                  mostInterested: prev.mostInterested,
                  totalEligibleInterest: prev.totalEligibleInterest,
                };
              }
              return res.snapshot.data;
            });
          }
        }),
      ];

      if (interestPeriod !== 'all_time') {
        tasks.push(loadMostInterestedPeriod(interestPeriod, false));
      }

      await Promise.allSettled(tasks);
    } finally {
      setRefreshing(false);
    }
  }, [interestPeriod, loadMostInterestedPeriod]);

  // ── 4. Stable Memoized Navigation & Action Callbacks ───────────────────────
  const handleCardPress = useCallback((item: MediaCard) => {
    router.push(`/media/${item.tmdbId}?tmdbId=${item.tmdbId}&type=${item.mediaType}`);
  }, []);

  const handleMostInterestedPress = useCallback((item: MostInterestedItem) => {
    router.push(`/media/${item.tmdbId}?tmdbId=${item.tmdbId}&type=${item.mediaType}`);
  }, []);

  const handleExploreUpcoming = useCallback(() => {
    router.push('/(tabs)/calendar' as any);
  }, []);

  const handleRetryInterest = useCallback(() => {
    loadMostInterestedPeriod(interestPeriod, false);
  }, [interestPeriod, loadMostInterestedPeriod]);

  const toggleOverlay = useCallback((type: 'menu' | 'explore' | 'notifications') => {
    setActiveOverlay((prev) => (prev === type ? 'none' : type));
  }, []);

  // ── 5. Virtualized Section List Data & Renderer ────────────────────────────
  const sections = useMemo<DashboardSectionItem[]>(() => {
    const list: DashboardSectionItem[] = [{ key: 'most_interested' }];
    if (dashboard.talkOfTheTown.length > 0) {
      list.push({ key: 'talk_of_the_town' });
    }
    if (dashboard.editorsPick.length > 0) {
      list.push({ key: 'editors_pick' });
    }
    list.push(
      { key: 'ott_netflix' },
      { key: 'ott_hotstar' },
      { key: 'ott_prime' },
      { key: 'ott_crunchyroll' },
      { key: 'ott_sonyliv' }
    );
    return list;
  }, [dashboard.talkOfTheTown.length, dashboard.editorsPick.length]);

  const renderSection = useCallback(
    ({ item }: { item: DashboardSectionItem }) => {
      switch (item.key) {
        case 'most_interested':
          return (
            <MostInterestedRail
              data={syncedMostInterested}
              totalEligible={dashboard.totalEligibleInterest}
              isLoading={isLoadingInterestPeriod}
              error={interestError}
              onRetry={handleRetryInterest}
              onExploreUpcoming={handleExploreUpcoming}
              onPressCard={handleMostInterestedPress}
              timeFilter={interestPeriod}
              onChangeTimeFilter={setInterestPeriod}
            />
          );
        case 'talk_of_the_town':
          return (
            <TwoColumnGrid
              data={dashboard.talkOfTheTown}
              onPressCard={handleCardPress}
              headerIcon={ICON_TALK}
              headerTitle="Talk Of The Town"
              showMediaTypeTag
            />
          );
        case 'editors_pick':
          return (
            <TwoColumnGrid
              data={dashboard.editorsPick}
              onPressCard={handleCardPress}
              headerIcon={ICON_EDITORS}
              headerTitle="Editor's Pick Of The Week"
              showYearTag
            />
          );
        case 'ott_netflix':
          return (
            <HorizontalPosterRail
              data={dashboard.ottWeekly.netflix}
              onPressCard={handleCardPress}
              headerIcon={ICON_NETFLIX}
              headerTitle="Don't Miss These on Netflix"
            />
          );
        case 'ott_hotstar':
          return (
            <HorizontalPosterRail
              data={dashboard.ottWeekly.jioHotstar}
              onPressCard={handleCardPress}
              headerIcon={ICON_JIOHOTSTAR}
              headerTitle="Don't Miss These on JioHotstar"
            />
          );
        case 'ott_prime':
          return (
            <HorizontalPosterRail
              data={dashboard.ottWeekly.prime}
              onPressCard={handleCardPress}
              headerIcon={ICON_PRIME}
              headerTitle="Worth Watching on Prime"
            />
          );
        case 'ott_crunchyroll':
          return (
            <HorizontalPosterRail
              data={dashboard.ottWeekly.crunchyroll}
              onPressCard={handleCardPress}
              headerIcon={ICON_CRUNCHYROLL}
              headerTitle="Worth Watching on Crunchyroll"
            />
          );
        case 'ott_sonyliv':
          return (
            <HorizontalPosterRail
              data={dashboard.ottWeekly.sonyLiv}
              onPressCard={handleCardPress}
              headerIcon={ICON_SONYLIV}
              headerTitle="Don't Miss These on Sony LIV"
            />
          );
        default:
          return null;
      }
    },
    [
      syncedMostInterested,
      dashboard.totalEligibleInterest,
      dashboard.talkOfTheTown,
      dashboard.editorsPick,
      dashboard.ottWeekly,
      isLoadingInterestPeriod,
      interestError,
      interestPeriod,
      handleRetryInterest,
      handleExploreUpcoming,
      handleMostInterestedPress,
      handleCardPress,
    ]
  );

  const keyExtractor = useCallback((item: DashboardSectionItem) => item.key, []);

  return (
    <View style={styles.root}>
      {/* Sticky App Header */}
      <AppHeader
        onLogoPress={() => setActiveOverlay('none')}
        onSearchPress={() => router.push('/search')}
        onNotificationsPress={() => toggleOverlay('notifications')}
        onExplorePress={() => toggleOverlay('explore')}
        onMorePress={() => toggleOverlay('menu')}
        activeOverlay={activeOverlay}
        unreadNotifications={activeOverlay === 'notifications' ? 0 : dashboard.unreadNotificationCount}
      />

      {/* Overlay Views */}
      {activeOverlay === 'menu' && (
        <MenuOverlay onClose={() => setActiveOverlay('none')} />
      )}

      {activeOverlay === 'explore' && (
        <BrowseByOverlay onClose={() => setActiveOverlay('none')} />
      )}

      {activeOverlay === 'notifications' && (
        <NotificationsOverlay onClose={() => setActiveOverlay('none')} />
      )}

      {/* Main Discover Dashboard */}
      {activeOverlay === 'none' &&
        (isHydratingCache ? (
          <DashboardFullSkeleton />
        ) : (
          <FlatList
            data={sections}
            keyExtractor={keyExtractor}
            renderItem={renderSection}
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            showsVerticalScrollIndicator={false}
            initialNumToRender={3}
            maxToRenderPerBatch={2}
            windowSize={DEVICE_PROFILE.listWindowSize}
            removeClippedSubviews={Platform.OS === 'android'}
            ListHeaderComponent={
              <LinearGradient
                colors={['#1E0F38', '#0E091B', 'transparent']}
                style={styles.ambientGlow}
                locations={[0, 0.45, 1]}
              />
            }
            ListFooterComponent={<View style={styles.bottomSpacer} />}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={onRefresh}
                tintColor={Colors.accent.hype}
                colors={[Colors.accent.hype]}
              />
            }
          />
        ))}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#0B0B0F',
  },
  ambientGlow: {
    position: 'absolute',
    top: -16,
    left: 0,
    right: 0,
    height: 320,
    zIndex: 0,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingTop: 16,
    paddingBottom: Layout.spacing.xl,
  },
  bottomSpacer: {
    height: Layout.tabBarHeight + Layout.spacing.xl,
  },
});
