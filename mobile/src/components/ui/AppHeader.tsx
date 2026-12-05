import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Platform,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Layout } from '../../constants';
import { MAX_CONTENT_WIDTH } from '../../utils/responsive';

interface AppHeaderProps {
  onSearchPress: () => void;
  onNotificationsPress: () => void;
  onExplorePress: () => void;
  onMorePress: () => void;
  onLogoPress?: () => void;
  unreadNotifications?: number;
  activeOverlay?: 'none' | 'menu' | 'explore' | 'notifications';
}

export function AppHeader({
  onSearchPress,
  onNotificationsPress,
  onExplorePress,
  onMorePress,
  onLogoPress,
  unreadNotifications = 0,
  activeOverlay = 'none',
}: AppHeaderProps) {
  const insets = useSafeAreaInsets();
  // Safe top inset so notifications and status icons are never cut off from above
  const topPadding = Platform.OS === 'android' ? Math.max(insets.top, 24) : insets.top;

  return (
    <View style={[styles.container, { paddingTop: topPadding + 4 }]}>
      <View style={styles.innerRow}>
        {/* Brand Logo with Rainbow Cineverse Logo */}
        <TouchableOpacity
          style={styles.brand}
          onPress={onLogoPress}
          activeOpacity={0.8}
          disabled={!onLogoPress}
        >
          <Image
            source={require('../../../assets/cineverse_rainbow_logo_transparent_8k.png')}
            style={styles.logoImage}
            contentFit="contain"
          />
        </TouchableOpacity>

        {/* Right Action Cluster using Vector Icons (No Emojis) */}
        <View style={styles.actions}>
        {/* Search */}
        <TouchableOpacity
          style={styles.iconButton}
          onPress={onSearchPress}
          activeOpacity={0.7}
        >
          <Ionicons name="search" size={20} color="#FFFFFF" />
        </TouchableOpacity>

        {/* Notifications (Shows Close X if Active) */}
        <TouchableOpacity
          style={styles.iconButton}
          onPress={onNotificationsPress}
          activeOpacity={0.7}
        >
          {activeOverlay === 'notifications' ? (
            <Ionicons name="close" size={22} color="#FFFFFF" />
          ) : (
            <>
              <Ionicons name="notifications-outline" size={20} color="#FFFFFF" />
              {unreadNotifications > 0 && (
                <View style={styles.notifBadge}>
                  <Text style={styles.notifBadgeText}>
                    {unreadNotifications > 9 ? '9+' : unreadNotifications}
                  </Text>
                </View>
              )}
            </>
          )}
        </TouchableOpacity>

        {/* Categories / Grid (Shows Close X if Active) */}
        <TouchableOpacity
          style={styles.iconButton}
          onPress={onExplorePress}
          activeOpacity={0.7}
        >
          {activeOverlay === 'explore' ? (
            <Ionicons name="close" size={22} color="#FFFFFF" />
          ) : (
            <Ionicons name="grid-outline" size={19} color="#FFFFFF" />
          )}
        </TouchableOpacity>

        {/* More 3-dots (Shows Close X if Active) */}
        <TouchableOpacity
          style={styles.iconButton}
          onPress={onMorePress}
          activeOpacity={0.7}
        >
          {activeOverlay === 'menu' ? (
            <Ionicons name="close" size={22} color="#FFFFFF" />
          ) : (
            <Ionicons name="ellipsis-vertical" size={19} color="#FFFFFF" />
          )}
        </TouchableOpacity>
      </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingLeft: 5, // Closer to the left edge
    paddingRight: 10,
    paddingBottom: 8,
    backgroundColor: '#000000',
    borderBottomWidth: 1,
    borderBottomColor: '#121216',
    zIndex: 10,
  },
  innerRow: {
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  brand: {
    flexDirection: 'row',
    alignItems: 'center',
    marginLeft: -20, // Shifts visible logo graphic closer to the left edge
  },
  logoImage: {
    width: 200, // Increased size
    height: 50, // Increased size
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  iconButton: {
    width: 38,
    height: 38,
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
    borderRadius: 8,
  },
  notifBadge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 16,
    height: 16,
    backgroundColor: '#FF6B2C',
    borderRadius: Layout.radius.full,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 3,
  },
  notifBadgeText: {
    fontSize: 9,
    fontWeight: '800',
    color: '#FFFFFF',
  },
});

