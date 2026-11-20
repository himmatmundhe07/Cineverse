import React, { useState, useCallback, useEffect } from 'react';
import {
  ScrollView,
  View,
  Text,
  StyleSheet,
  RefreshControl,
  Image,
} from 'react-native';
import { LinearGradient } from 'expo-linear-gradient';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';

import { Colors, Layout } from '../constants';
import { AppHeader } from '../components/ui/AppHeader';
import { MostInterestedRail } from '../components/home/MostInterestedRail';
import { TwoColumnGrid } from '../components/home/TwoColumnGrid';
import { HorizontalPosterRail } from '../components/home/HorizontalPosterRail';
import {
  MenuOverlay,
  BrowseByOverlay,
  NotificationsOverlay,
} from '../components/home/HeaderOverlays';
import { MediaCard } from '../types';
import { MOCK_HOME_DATA } from '../data/mockData';
import {
  fetchNotifications,
  registerForPushNotificationsAsync,
  setupNotificationTapListener,
} from '../services/notificationService';
import { fetchTalkOfTheTown, getCachedTalkOfTheTown } from '../services/talkOfTheTownService';

export default function DiscoverScreen() {
  const [refreshing, setRefreshing] = useState(false);
  const [activeOverlay, setActiveOverlay] = useState<'none' | 'menu' | 'explore' | 'notifications'>('none');
  const [unreadCount, setUnreadCount] = useState(0);
  const [talkOfTheTown, setTalkOfTheTown] = useState<MediaCard[]>([]);

  useEffect(() => {
    // 1. Immediately populate from local cache if previously saved (prevents any mock data flash)
    getCachedTalkOfTheTown().then((cached) => {
      if (cached && cached.length > 0) {
        setTalkOfTheTown(cached);
      }
    }).catch(() => {});

    // Register push notification token with backend & listen for responses
    registerForPushNotificationsAsync().catch(() => {});
    const subscription = setupNotificationTapListener();

    // Fetch real unread notifications count
    fetchNotifications('all', 1, 1).then((res) => {
      setUnreadCount(res.unreadCount);
    }).catch(() => {});

    // Fetch live Talk of the Town rankings from server
    fetchTalkOfTheTown().then((titles) => {
      if (titles && titles.length > 0) {
        setTalkOfTheTown(titles);
      }
    }).catch(() => {});

    return () => {
      subscription.remove();
    };
  }, []);

  // TODO: Replace with TanStack Query hook
  const data = MOCK_HOME_DATA;

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    fetchNotifications('all', 1, 1).then((res) => {
      setUnreadCount(res.unreadCount);
    }).catch(() => {});
    fetchTalkOfTheTown().then((titles) => {
      if (titles && titles.length > 0) {
        setTalkOfTheTown(titles);
      }
    }).catch(() => {});
    await new Promise((r) => setTimeout(r, 1000));
    setRefreshing(false);
  }, []);

  const handleCardPress = useCallback((item: MediaCard) => {
    router.push(`/media/${item._id}?tmdbId=${item.tmdbId}&type=${item.mediaType}`);
  }, []);
  const toggleOverlay = (type: 'menu' | 'explore' | 'notifications') => {
    setActiveOverlay((prev) => (prev === type ? 'none' : type));
  };

  return (
    <View style={styles.root}>
      {/* Sticky App Header with solid black section behind */}
      <AppHeader
        onLogoPress={() => setActiveOverlay('none')}
        onSearchPress={() => router.push('/search')}
        onNotificationsPress={() => toggleOverlay('notifications')}
        onExplorePress={() => toggleOverlay('explore')}
        onMorePress={() => toggleOverlay('menu')}
        activeOverlay={activeOverlay}
        unreadNotifications={activeOverlay === 'notifications' ? 0 : unreadCount}
      />

      {/* ── Overlay Views (Matching Reference Images 1, 2, 3) ── */}
      {activeOverlay === 'menu' && (
        <MenuOverlay onClose={() => setActiveOverlay('none')} />
      )}

      {activeOverlay === 'explore' && (
        <BrowseByOverlay onClose={() => setActiveOverlay('none')} />
      )}

      {activeOverlay === 'notifications' && (
        <NotificationsOverlay onClose={() => setActiveOverlay('none')} />
      )}

      {/* ── Main Discover Content (Shown when no overlay active) ── */}
      {activeOverlay === 'none' && (
        <ScrollView
          style={styles.scroll}
          contentContainerStyle={styles.scrollContent}
          showsVerticalScrollIndicator={false}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={onRefresh}
              tintColor={Colors.accent.hype}
              colors={[Colors.accent.hype]}
            />
          }
        >
          {/* Ambient purple cinema glow gradient */}
          <LinearGradient
            colors={['#1E0F38', '#0E091B', 'transparent']}
            style={styles.ambientGlow}
            locations={[0, 0.45, 1]}
          />

          {/* ── 1. Most Interested Hype Rail (with Dropdown) ── */}
          <MostInterestedRail
            data={data.mostInterested}
            onPressCard={handleCardPress}
            onLongPressCard={(_item: MediaCard) => {}}
          />

          {/* ── 2. Talk Of The Town (2-col grid) ───────────── */}
          {talkOfTheTown && talkOfTheTown.length > 0 && (
            <TwoColumnGrid
              data={talkOfTheTown}
              onPressCard={handleCardPress}
              headerIcon={<Image source={require('../../assets/Mic.png')} style={styles.sectionAssetIcon} resizeMode="contain" />}
              headerTitle="Talk Of The Town"
              showMediaTypeTag
            />
          )}

          {/* ── 3. Editor's Pick Of The Week (Directly under Talk Of The Town) ── */}
          <TwoColumnGrid
            data={data.editorsPick}
            onPressCard={handleCardPress}
            headerIcon={<Image source={require('../../assets/heart.png')} style={styles.sectionAssetIcon} resizeMode="contain" />}
            headerTitle="Editor's Pick Of The Week"
            showYearTag
          />

          {/* ── 4. Don't Miss These on Netflix ───────────────── */}
          <HorizontalPosterRail
            data={data.netflixSpotlight || []}
            onPressCard={handleCardPress}
            headerIcon={<Image source={require('../../assets/Netfix.png')} style={styles.sectionAssetIcon} resizeMode="contain" />}
            headerTitle="Don't Miss These on Netflix"
          />

          {/* ── 5. Don't Miss These on JioHotstar ─────────────── */}
          <HorizontalPosterRail
            data={data.jioHotstarSpotlight || []}
            onPressCard={handleCardPress}
            headerIcon={<Image source={require('../../assets/JioHotstar.png')} style={styles.sectionAssetIcon} resizeMode="contain" />}
            headerTitle="Don't Miss These on JioHotstar"
          />

          {/* ── 6. Worth Watching on Prime ──────────────────── */}
          <HorizontalPosterRail
            data={data.primeSpotlight || []}
            onPressCard={handleCardPress}
            headerIcon={<Image source={require('../../assets/Prime video.png')} style={styles.sectionAssetIcon} resizeMode="contain" />}
            headerTitle="Worth Watching on Prime"
          />

          {/* ── 7. Worth Watching on Crunchyroll ────────────── */}
          <HorizontalPosterRail
            data={data.crunchyrollSpotlight || []}
            onPressCard={handleCardPress}
            headerIcon={<Image source={require('../../assets/Crunchyroll.png')} style={styles.sectionAssetIcon} resizeMode="contain" />}
            headerTitle="Worth Watching on Crunchyroll"
          />

          {/* ── 8. Don't Miss These on Sony LIV ─────────────── */}
          <HorizontalPosterRail
            data={data.sonyLivSpotlight || []}
            onPressCard={handleCardPress}
            headerIcon={<Image source={require('../../assets/Sony Liv.png')} style={styles.sectionAssetIcon} resizeMode="contain" />}
            headerTitle="Don't Miss These on Sony LIV"
          />

          {/* Bottom padding for tab bar */}
          <View style={{ height: Layout.tabBarHeight + Layout.spacing.xl }} />
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: '#07050E',
  },
  ambientGlow: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 320,
    zIndex: 0,
  },
  scroll: {
    flex: 1,
    zIndex: 1,
  },
  scrollContent: {
    paddingTop: 16, // Clean spacing so content doesn't stick to the header
    paddingBottom: Layout.spacing.xl,
  },
  sectionAssetIcon: {
    width: 22,
    height: 22,
    borderRadius: 4,
  },
});
