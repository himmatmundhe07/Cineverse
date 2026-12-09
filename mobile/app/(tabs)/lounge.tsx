import React, { useState, useCallback } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { router, useFocusEffect } from 'expo-router';
import { Colors } from '../../src/constants';
import { AppHeader } from '../../src/components/ui/AppHeader';
import {
  MenuOverlay,
  BrowseByOverlay,
  NotificationsOverlay,
} from '../../src/components/home/HeaderOverlays';
import { fetchNotifications } from '../../src/services/notificationService';

export default function LoungeTab() {
  const [activeOverlay, setActiveOverlay] = useState<'none' | 'menu' | 'explore' | 'notifications'>('none');
  const [unreadCount, setUnreadCount] = useState(0);

  useFocusEffect(
    useCallback(() => {
      fetchNotifications('all')
        .then((res) => setUnreadCount(res.unreadCount || 0))
        .catch(() => {});
    }, [])
  );

  return (
    <View style={styles.container}>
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
        onLogoPress={() => {
          setActiveOverlay('none');
          router.replace('/(tabs)');
        }}
        unreadNotifications={activeOverlay === 'notifications' ? 0 : unreadCount}
        activeOverlay={activeOverlay}
      />

      {activeOverlay === 'menu' && (
        <MenuOverlay onClose={() => setActiveOverlay('none')} />
      )}
      {activeOverlay === 'explore' && (
        <BrowseByOverlay onClose={() => setActiveOverlay('none')} />
      )}
      {activeOverlay === 'notifications' && (
        <NotificationsOverlay onClose={() => setActiveOverlay('none')} />
      )}

      {activeOverlay === 'none' && (
      <View style={styles.center}>
        <View style={styles.iconCircle}>
          <Ionicons name="cafe-outline" size={38} color="#A78BFA" />
        </View>

        <Text style={styles.title}>Conversations Happen on Every Title</Text>

        <Text style={styles.body}>
          Instead of a noisy group feed, Cineverse keeps discussions focused right where they
          belong—inside reviews, ratings, and reply threads on each movie and show page.
        </Text>

        <Text style={styles.note}>
          A standalone Lounge feed isn't planned right now and may never launch—all community
          discussions live directly on the titles you watch.
        </Text>

        <View style={styles.actionsCol}>
          <TouchableOpacity
            style={styles.primaryBtn}
            onPress={() => router.push('/browse/following-activity' as any)}
            activeOpacity={0.82}
          >
            <Ionicons name="pulse-outline" size={18} color="#FFFFFF" />
            <Text style={styles.primaryBtnText}>Browse Following Activity</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryBtn}
            onPress={() => router.push('/browse/top-100' as any)}
            activeOpacity={0.78}
          >
            <Ionicons name="ribbon-outline" size={18} color="#DDD6FE" />
            <Text style={styles.secondaryBtnText}>Explore Top Rated</Text>
          </TouchableOpacity>
        </View>
      </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg.primary,
  },
  center: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  iconCircle: {
    width: 76,
    height: 76,
    borderRadius: 38,
    backgroundColor: 'rgba(139, 92, 246, 0.14)',
    borderWidth: 1,
    borderColor: 'rgba(167, 139, 250, 0.3)',
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 20,
  },
  title: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '800',
    textAlign: 'center',
    marginBottom: 12,
  },
  body: {
    color: '#D1D5DB',
    fontSize: 14.5,
    lineHeight: 22,
    textAlign: 'center',
    marginBottom: 12,
  },
  note: {
    color: '#888899',
    fontSize: 12.5,
    lineHeight: 19,
    textAlign: 'center',
    marginBottom: 28,
  },
  actionsCol: {
    width: '100%',
    maxWidth: 300,
    gap: 12,
  },
  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#8B5CF6',
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 14,
  },
  primaryBtnText: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  secondaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: '#15151E',
    borderWidth: 1,
    borderColor: '#2A2A38',
    paddingVertical: 13,
    paddingHorizontal: 18,
    borderRadius: 14,
  },
  secondaryBtnText: {
    color: '#DDD6FE',
    fontSize: 14.5,
    fontWeight: '600',
  },
});
