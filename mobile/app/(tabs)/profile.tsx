import React, { useState, useEffect, useCallback } from 'react';
import {
  View,
  StyleSheet,
  Alert,
  Modal,
  Text,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '../../src/context/AuthContext';
import { useUserActivity } from '../../src/context/UserActivityContext';
import { accountService, UserProfileStats } from '../../src/services/accountService';
import { AccountMenu } from '../../src/components/account/AccountMenu';
import { MyProfileView } from '../../src/components/account/MyProfileView';
import { SettingsView } from '../../src/components/account/SettingsView';
import { ContributionsView } from '../../src/components/account/ContributionsView';
import { LegalModal } from '../../src/components/account/LegalModal';

type ActiveAccountView = 'menu' | 'profile' | 'reviews' | 'contributions' | 'settings';

export default function ProfileTab() {
  const { user, logout, refreshProfile } = useAuth();
  const { profileVersion, triggerProfileSync } = useUserActivity();

  const [currentView, setCurrentView] = useState<ActiveAccountView>('menu');
  const [legalModalType, setLegalModalType] = useState<'privacy' | 'terms' | null>(null);

  // Stats cache
  const [stats, setStats] = useState<UserProfileStats | null>(null);

  // Edit Profile Modal
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [editFullName, setEditFullName] = useState(user?.fullName || '');
  const [editBio, setEditBio] = useState(user?.bio || '');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  const loadStats = useCallback(async () => {
    try {
      const res = await accountService.getProfileStats();
      if (res.success) {
        setStats(res.user);
        setEditFullName(res.user.fullName);
        setEditBio(res.user.bio || '');
      }
    } catch (err) {
      console.error('Failed to load profile stats:', err);
    }
  }, []);

  useEffect(() => {
    loadStats();
  }, [loadStats, profileVersion]);

  // ── Logout confirmation matching Screenshot 1 ───────────────────
  const handleLogout = () => {
    Alert.alert('Logout', 'Are you sure you want to log out of Cineverse?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Logout',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/(auth)/login');
        },
      },
    ]);
  };

  // ── Save Profile Edit ───────────────────────────────────────────
  const handleSaveProfile = async () => {
    if (!editFullName.trim()) {
      Alert.alert('Required', 'Full name cannot be empty');
      return;
    }

    setIsSavingProfile(true);
    try {
      await accountService.updateProfile({
        fullName: editFullName.trim(),
        bio: editBio.trim(),
      });
      await refreshProfile();
      triggerProfileSync();
      await loadStats();
      setShowEditProfileModal(false);
      Alert.alert('Profile Saved', 'Your profile information has been updated.');
    } catch (err: any) {
      Alert.alert('Save Failed', err.message || 'Could not update profile');
    } finally {
      setIsSavingProfile(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* 1. Account Navigation Menu matching Screenshot 1 */}
      {currentView === 'menu' && (
        <AccountMenu
          onNavigate={(view) => {
            if (view === 'privacy' || view === 'terms') {
              setLegalModalType(view);
            } else {
              setCurrentView(view);
            }
          }}
          onLogout={handleLogout}
          onClose={() => router.replace('/(tabs)')}
        />
      )}

      {/* 2. My Profile & My Reviews matching Screenshot 2, 3, 4 */}
      {(currentView === 'profile' || currentView === 'reviews') && (
        <MyProfileView
          onBack={() => setCurrentView('menu')}
          onOpenEditProfile={() => {
            setEditFullName(stats?.fullName || user?.fullName || '');
            setEditBio(stats?.bio || user?.bio || '');
            setShowEditProfileModal(true);
          }}
        />
      )}

      {/* 3. My Contributions */}
      {currentView === 'contributions' && (
        <ContributionsView onBack={() => setCurrentView('menu')} />
      )}

      {/* 4. Settings matching Screenshot 5 */}
      {currentView === 'settings' && (
        <SettingsView
          stats={stats}
          onBack={() => setCurrentView('menu')}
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

      {/* Edit Profile Modal */}
      <Modal visible={showEditProfileModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalTopRow}>
              <Text style={styles.modalTitle}>Edit Profile</Text>
              <TouchableOpacity onPress={() => setShowEditProfileModal(false)}>
                <Ionicons name="close" size={24} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>FULL NAME</Text>
              <TextInput
                style={styles.textInput}
                value={editFullName}
                onChangeText={setEditFullName}
                placeholder="Your full name"
                placeholderTextColor="#666"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>BIO / ABOUT</Text>
              <TextInput
                style={[styles.textInput, styles.textArea]}
                value={editBio}
                onChangeText={setEditBio}
                placeholder="Share your taste in movies and series..."
                placeholderTextColor="#666"
                multiline
                numberOfLines={3}
              />
            </View>

            <TouchableOpacity
              style={[styles.saveBtn, isSavingProfile && styles.btnDisabled]}
              onPress={handleSaveProfile}
              disabled={isSavingProfile}
              activeOpacity={0.8}
            >
              {isSavingProfile ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveBtnText}>Save Profile</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0B0F',
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.75)',
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  modalBox: {
    width: '100%',
    backgroundColor: '#13131A',
    borderRadius: 16,
    borderWidth: 1,
    borderColor: '#242436',
    padding: 20,
  },
  modalTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  inputGroup: {
    marginBottom: 16,
  },
  inputLabel: {
    color: '#777788',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  textInput: {
    height: 46,
    backgroundColor: '#161622',
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#262638',
    paddingHorizontal: 12,
    color: '#FFFFFF',
    fontSize: 14,
  },
  textArea: {
    height: 80,
    paddingTop: 10,
    textAlignVertical: 'top',
  },
  saveBtn: {
    height: 46,
    backgroundColor: '#A855F7',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  saveBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  btnDisabled: {
    opacity: 0.5,
  },
});
