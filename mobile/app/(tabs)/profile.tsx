import React, { useState, useEffect, useCallback } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useFocusEffect } from 'expo-router';
import { useUserActivity } from '../../src/context/UserActivityContext';
import { accountService, UserProfileStats } from '../../src/services/accountService';
import { MyProfileView } from '../../src/components/account/MyProfileView';
import { SettingsView } from '../../src/components/account/SettingsView';
import { ContributionsView } from '../../src/components/account/ContributionsView';
import { LegalModal } from '../../src/components/account/LegalModal';
import { EditProfileModal } from '../../src/components/account/EditProfileModal';
import { AppHeader } from '../../src/components/ui/AppHeader';
import {
  MenuOverlay,
  BrowseByOverlay,
  NotificationsOverlay,
} from '../../src/components/home/HeaderOverlays';
import { fetchNotifications } from '../../src/services/notificationService';

type ActiveAccountView = 'profile' | 'contributions' | 'settings';

export default function ProfileTab() {
  const { profileVersion } = useUserActivity();

  const [activeOverlay, setActiveOverlay] = useState<'none' | 'menu' | 'explore' | 'notifications'>('none');
  const [unreadCount, setUnreadCount] = useState(0);
  const [currentView, setCurrentView] = useState<ActiveAccountView>('profile');
  const [legalModalType, setLegalModalType] = useState<'privacy' | 'terms' | null>(null);
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [stats, setStats] = useState<UserProfileStats | null>(null);

  const loadStats = useCallback(async () => {
    try {
      const res = await accountService.getProfileStats();
      if (res.success) {
        setStats(res.user);
      }
    } catch (err) {
      console.error('Failed to load profile stats:', err);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats, profileVersion]);

  useFocusEffect(
    useCallback(() => {
      fetchNotifications('all')
        .then((res) => setUnreadCount(res.unreadCount || 0))
        .catch(() => {});
    }, [])
  );

  return (
    <View style={styles.container}>
      {currentView === 'profile' ? (
        <>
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
            <MyProfileView
              stats={stats}
              onRefreshStats={loadStats}
              onOpenSettings={() => setCurrentView('settings')}
              onOpenEditProfile={() => setShowEditProfileModal(true)}
              onOpenContributions={() => setCurrentView('contributions')}
            />
          )}
        </>
      ) : null}

      {/* 2. My Contributions */}
      {currentView === 'contributions' && (
        <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
          <ContributionsView onBack={() => setCurrentView('profile')} />
        </SafeAreaView>
      )}

      {/* 3. Settings */}
      {currentView === 'settings' && (
        <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
          <SettingsView
            stats={stats}
            onBack={() => setCurrentView('profile')}
            onNavigateContributions={() => setCurrentView('contributions')}
            onNavigatePrivacy={() => setLegalModalType('privacy')}
            onNavigateTerms={() => setLegalModalType('terms')}
            onProfileUpdated={loadStats}
          />
        </SafeAreaView>
      )}

      {/* Privacy Policy & Terms of Service Viewer Modal */}
      <LegalModal
        type={legalModalType}
        onClose={() => setLegalModalType(null)}
      />

      {/* Unified Sleek Edit Profile Modal */}
      <EditProfileModal
        visible={showEditProfileModal}
        stats={stats}
        onClose={() => setShowEditProfileModal(false)}
        onSaved={loadStats}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0B0F',
  },
});
