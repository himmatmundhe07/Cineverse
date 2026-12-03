import React, { useState, useEffect, useCallback } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useUserActivity } from '../../src/context/UserActivityContext';
import { accountService, UserProfileStats } from '../../src/services/accountService';
import { MyProfileView } from '../../src/components/account/MyProfileView';
import { SettingsView } from '../../src/components/account/SettingsView';
import { ContributionsView } from '../../src/components/account/ContributionsView';
import { LegalModal } from '../../src/components/account/LegalModal';
import { EditProfileModal } from '../../src/components/account/EditProfileModal';

type ActiveAccountView = 'profile' | 'contributions' | 'settings';

export default function ProfileTab() {
  const { profileVersion } = useUserActivity();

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

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* 1. Direct My Profile View (opens immediately when clicking Profile tab) */}
      {currentView === 'profile' && (
        <MyProfileView
          stats={stats}
          onRefreshStats={loadStats}
          onOpenSettings={() => setCurrentView('settings')}
          onOpenEditProfile={() => setShowEditProfileModal(true)}
          onOpenContributions={() => setCurrentView('contributions')}
        />
      )}

      {/* 2. My Contributions */}
      {currentView === 'contributions' && (
        <ContributionsView onBack={() => setCurrentView('profile')} />
      )}

      {/* 3. Settings */}
      {currentView === 'settings' && (
        <SettingsView
          stats={stats}
          onBack={() => setCurrentView('profile')}
          onNavigateContributions={() => setCurrentView('contributions')}
          onNavigatePrivacy={() => setLegalModalType('privacy')}
          onNavigateTerms={() => setLegalModalType('terms')}
          onProfileUpdated={loadStats}
        />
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
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0B0F',
  },
});
