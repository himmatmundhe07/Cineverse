import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { accountService, UserProfileStats } from '../../services/accountService';
import { useAuth } from '../../context/AuthContext';
import { useUserActivity } from '../../context/UserActivityContext';

interface SettingsViewProps {
  stats: UserProfileStats | null;
  onBack: () => void;
  onNavigateContributions: () => void;
  onNavigatePrivacy: () => void;
  onNavigateTerms: () => void;
  onProfileUpdated: () => void;
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  stats,
  onBack,
  onNavigateContributions,
  onNavigatePrivacy,
  onNavigateTerms,
  onProfileUpdated,
}) => {
  const { user, logout, refreshProfile } = useAuth();
  const { triggerProfileSync } = useUserActivity();

  // Modals state
  const [showEditProfileModal, setShowEditProfileModal] = useState(false);
  const [showChangeUsernameModal, setShowChangeUsernameModal] = useState(false);
  const [showProfileHealthModal, setShowProfileHealthModal] = useState(false);
  const [showDeleteAccountModal, setShowDeleteAccountModal] = useState(false);

  // Edit Profile Form State
  const [fullName, setFullName] = useState(stats?.fullName || user?.fullName || '');
  const [bio, setBio] = useState(stats?.bio || user?.bio || '');
  const [isSavingProfile, setIsSavingProfile] = useState(false);

  // Change Username Form State
  const [newUsername, setNewUsername] = useState('');
  const [usernameError, setUsernameError] = useState('');
  const [isSavingUsername, setIsSavingUsername] = useState(false);

  // Delete Account Confirmation
  const [deleteConfirmationInput, setDeleteConfirmationInput] = useState('');
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);

  // ── 1. Save Profile ──────────────────────────────────────────────
  const handleSaveProfile = async () => {
    if (!fullName.trim()) {
      Alert.alert('Error', 'Full name cannot be empty');
      return;
    }
    setIsSavingProfile(true);
    try {
      await accountService.updateProfile({
        fullName: fullName.trim(),
        bio: bio.trim(),
      });
      await refreshProfile();
      triggerProfileSync();
      onProfileUpdated();
      setShowEditProfileModal(false);
      Alert.alert('Success', 'Profile updated successfully');
    } catch (err: any) {
      Alert.alert('Update Failed', err.message || 'Could not update profile');
    } finally {
      setIsSavingProfile(false);
    }
  };

  // ── 2. Save Username ────────────────────────────────────────────
  const handleSaveUsername = async () => {
    const clean = newUsername.trim().toLowerCase();
    if (clean.length < 3) {
      setUsernameError('Username must be at least 3 characters long');
      return;
    }
    if (!/^[a-z0-9_.]+$/.test(clean)) {
      setUsernameError('Username can only contain letters, numbers, _ and .');
      return;
    }

    setIsSavingUsername(true);
    setUsernameError('');

    try {
      await accountService.changeUsername(clean);
      await refreshProfile();
      triggerProfileSync();
      onProfileUpdated();
      setShowChangeUsernameModal(false);
      setNewUsername('');
      Alert.alert('Success', `Username changed to @${clean}`);
    } catch (err: any) {
      setUsernameError(err.message || 'Failed to update username');
    } finally {
      setIsSavingUsername(false);
    }
  };

  // ── 3. Delete Account ───────────────────────────────────────────
  const handleDeleteAccount = async () => {
    if (deleteConfirmationInput.trim().toUpperCase() !== 'DELETE') {
      Alert.alert('Confirmation Required', 'Please type DELETE to confirm permanent account deletion.');
      return;
    }

    setIsDeletingAccount(true);
    try {
      await accountService.deleteAccount();
      await logout();
      Alert.alert(
        'Account Deleted',
        'Your Cineverse account and all associated data have been permanently removed.'
      );
    } catch (err: any) {
      Alert.alert('Deletion Failed', err.message || 'Could not delete account. Please try again.');
      setIsDeletingAccount(false);
    }
  };

  // ── Calculate Genuine Profile Health ────────────────────────────
  const healthChecklist = [
    { label: 'Account Verified Email', completed: true, weight: 20 },
    { label: 'Profile Bio Added', completed: !!(stats?.bio || user?.bio), weight: 20 },
    { label: 'First Review Posted', completed: (stats?.reviewsCount || 0) > 0, weight: 20 },
    { label: 'Public Collection Created', completed: (stats?.publicCollectionsCount || 0) > 0, weight: 20 },
    { label: 'Community Following / Activity', completed: (stats?.followingCount || 0) > 0, weight: 20 },
  ];

  const totalScore = healthChecklist.reduce(
    (acc, item) => acc + (item.completed ? item.weight : 0),
    0
  );

  return (
    <View style={styles.container}>
      {/* Header matching Screenshot 5 */}
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backBtn} activeOpacity={0.7}>
          <Ionicons name="chevron-back" size={24} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Settings</Text>
        <View style={{ width: 24 }} />
      </View>

      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Main Settings Options Stack */}
        <View style={styles.cardStack}>
          {/* 1. Edit Profile */}
          <TouchableOpacity
            style={styles.settingCard}
            onPress={() => {
              setFullName(stats?.fullName || user?.fullName || '');
              setBio(stats?.bio || user?.bio || '');
              setShowEditProfileModal(true);
            }}
            activeOpacity={0.7}
          >
            <View style={styles.cardLeft}>
              <Ionicons name="person-outline" size={20} color="#FFFFFF" />
              <Text style={styles.cardTitle}>Edit profile</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#666677" />
          </TouchableOpacity>

          {/* 2. Profile Health */}
          <TouchableOpacity
            style={styles.settingCard}
            onPress={() => setShowProfileHealthModal(true)}
            activeOpacity={0.7}
          >
            <View style={styles.cardLeft}>
              <Ionicons name="pulse-outline" size={20} color="#FFFFFF" />
              <Text style={styles.cardTitle}>Profile Health</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#666677" />
          </TouchableOpacity>

          {/* 3. My Contributions */}
          <TouchableOpacity
            style={styles.settingCard}
            onPress={onNavigateContributions}
            activeOpacity={0.7}
          >
            <View style={styles.cardLeft}>
              <Ionicons name="add-circle-outline" size={20} color="#FFFFFF" />
              <Text style={styles.cardTitle}>My Contributions</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#666677" />
          </TouchableOpacity>

          {/* 4. Change Username */}
          <TouchableOpacity
            style={styles.settingCard}
            onPress={() => {
              setNewUsername('');
              setUsernameError('');
              setShowChangeUsernameModal(true);
            }}
            activeOpacity={0.7}
          >
            <View style={styles.cardLeft}>
              <Ionicons name="lock-closed-outline" size={20} color="#FFFFFF" />
              <Text style={styles.cardTitle}>Change Username</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#666677" />
          </TouchableOpacity>

          {/* 5. Delete Account */}
          <TouchableOpacity
            style={styles.settingCard}
            onPress={() => {
              setDeleteConfirmationInput('');
              setShowDeleteAccountModal(true);
            }}
            activeOpacity={0.7}
          >
            <View style={styles.cardLeft}>
              <Ionicons name="trash-outline" size={20} color="#EF4444" />
              <Text style={[styles.cardTitle, { color: '#EF4444' }]}>Delete Account</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#666677" />
          </TouchableOpacity>
        </View>

        {/* MORE Section matching Screenshot 5 */}
        <Text style={styles.sectionHeading}>MORE</Text>

        <View style={styles.cardStack}>
          {/* 6. Privacy Policy */}
          <TouchableOpacity
            style={styles.settingCard}
            onPress={onNavigatePrivacy}
            activeOpacity={0.7}
          >
            <View style={styles.cardLeft}>
              <Ionicons name="shield-checkmark-outline" size={20} color="#FFFFFF" />
              <Text style={styles.cardTitle}>Privacy Policy</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#666677" />
          </TouchableOpacity>

          {/* 7. Terms of Service */}
          <TouchableOpacity
            style={styles.settingCard}
            onPress={onNavigateTerms}
            activeOpacity={0.7}
          >
            <View style={styles.cardLeft}>
              <Ionicons name="document-text-outline" size={20} color="#FFFFFF" />
              <Text style={styles.cardTitle}>Terms of Service</Text>
            </View>
            <Ionicons name="chevron-forward" size={18} color="#666677" />
          </TouchableOpacity>
        </View>
      </ScrollView>

      {/* ── Modal 1: Edit Profile ─────────────────────────────────── */}
      <Modal visible={showEditProfileModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalTopRow}>
              <Text style={styles.modalTitle}>Edit Profile</Text>
              <TouchableOpacity onPress={() => setShowEditProfileModal(false)}>
                <Ionicons name="close" size={22} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>FULL NAME</Text>
              <TextInput
                style={styles.textInput}
                value={fullName}
                onChangeText={setFullName}
                placeholder="Enter your full name"
                placeholderTextColor="#666"
              />
            </View>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>BIO / ABOUT YOU</Text>
              <TextInput
                style={[styles.textInput, styles.textArea]}
                value={bio}
                onChangeText={setBio}
                placeholder="Tell the community about your taste in films..."
                placeholderTextColor="#666"
                multiline
                numberOfLines={3}
              />
            </View>

            <TouchableOpacity
              style={[styles.primaryModalBtn, isSavingProfile && styles.btnDisabled]}
              onPress={handleSaveProfile}
              disabled={isSavingProfile}
              activeOpacity={0.8}
            >
              {isSavingProfile ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryModalBtnText}>Save Changes</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── Modal 2: Change Username ──────────────────────────────── */}
      <Modal visible={showChangeUsernameModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalTopRow}>
              <Text style={styles.modalTitle}>Change Username</Text>
              <TouchableOpacity onPress={() => setShowChangeUsernameModal(false)}>
                <Ionicons name="close" size={22} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSubtitle}>
              Your current username is <Text style={{ color: '#FFFFFF' }}>@{stats?.username || user?.username}</Text>. Usernames must be unique and contain letters, numbers, _ and .
            </Text>

            <View style={styles.inputGroup}>
              <Text style={styles.inputLabel}>NEW USERNAME</Text>
              <TextInput
                style={styles.textInput}
                value={newUsername}
                onChangeText={(val) => {
                  setNewUsername(val.toLowerCase());
                  setUsernameError('');
                }}
                placeholder="e.g. cinephile_07"
                placeholderTextColor="#666"
                autoCapitalize="none"
              />
              {usernameError ? <Text style={styles.errorText}>{usernameError}</Text> : null}
            </View>

            <TouchableOpacity
              style={[styles.primaryModalBtn, isSavingUsername && styles.btnDisabled]}
              onPress={handleSaveUsername}
              disabled={isSavingUsername}
              activeOpacity={0.8}
            >
              {isSavingUsername ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.primaryModalBtnText}>Update Username</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── Modal 3: Profile Health ───────────────────────────────── */}
      <Modal visible={showProfileHealthModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalBox}>
            <View style={styles.modalTopRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="pulse" size={20} color="#22C55E" />
                <Text style={styles.modalTitle}>Profile Completeness</Text>
              </View>
              <TouchableOpacity onPress={() => setShowProfileHealthModal(false)}>
                <Ionicons name="close" size={22} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <Text style={styles.modalSubtitle}>
              A comprehensive view of your Cineverse identity & community activity completeness.
            </Text>

            {/* Score Bar */}
            <View style={styles.healthScoreContainer}>
              <View style={styles.scoreRow}>
                <Text style={styles.scoreNumber}>{totalScore}%</Text>
                <Text style={styles.scoreLabel}>
                  {totalScore === 100
                    ? 'All Star Profile'
                    : totalScore >= 60
                    ? 'Active Profile'
                    : 'Getting Started'}
                </Text>
              </View>
              <View style={styles.progressBarTrack}>
                <View
                  style={[
                    styles.progressBarFill,
                    {
                      width: `${totalScore}%`,
                      backgroundColor:
                        totalScore >= 80 ? '#22C55E' : totalScore >= 50 ? '#EAB308' : '#A855F7',
                    },
                  ]}
                />
              </View>
            </View>

            {/* Checklist */}
            <View style={styles.checklist}>
              {healthChecklist.map((item, idx) => (
                <View key={idx} style={styles.checklistItem}>
                  <Ionicons
                    name={item.completed ? 'checkmark-circle' : 'ellipse-outline'}
                    size={20}
                    color={item.completed ? '#22C55E' : '#666677'}
                  />
                  <Text
                    style={[
                      styles.checklistText,
                      item.completed && styles.checklistTextCompleted,
                    ]}
                  >
                    {item.label}
                  </Text>
                </View>
              ))}
            </View>

            <TouchableOpacity
              style={styles.secondaryModalBtn}
              onPress={() => setShowProfileHealthModal(false)}
            >
              <Text style={styles.secondaryModalBtnText}>Got it</Text>
            </TouchableOpacity>
          </View>
        </View>
      </Modal>

      {/* ── Modal 4: Delete Account Confirmation ──────────────────── */}
      <Modal visible={showDeleteAccountModal} transparent animationType="slide">
        <View style={styles.modalOverlay}>
          <View style={[styles.modalBox, { borderColor: '#5C1A1A' }]}>
            <View style={styles.modalTopRow}>
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                <Ionicons name="warning" size={22} color="#EF4444" />
                <Text style={[styles.modalTitle, { color: '#EF4444' }]}>Delete Account</Text>
              </View>
              <TouchableOpacity onPress={() => setShowDeleteAccountModal(false)}>
                <Ionicons name="close" size={22} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            <Text style={styles.deleteWarningText}>
              This action is <Text style={{ fontWeight: '700', color: '#FFFFFF' }}>permanent and irreversible</Text>.
            </Text>

            <View style={styles.deleteExplanationBox}>
              <Text style={styles.deleteItemText}>• Your profile and username will be removed.</Text>
              <Text style={styles.deleteItemText}>• All your posted reviews will be deleted.</Text>
              <Text style={styles.deleteItemText}>• All your created collections and watchlist entries will be removed.</Text>
              <Text style={styles.deleteItemText}>• Your viewing history will be wiped.</Text>
            </View>

            <Text style={styles.confirmationInstruction}>
              Type <Text style={{ color: '#EF4444', fontWeight: '700' }}>DELETE</Text> below to confirm:
            </Text>

            <TextInput
              style={[styles.textInput, { borderColor: '#5C1A1A', marginBottom: 16 }]}
              value={deleteConfirmationInput}
              onChangeText={setDeleteConfirmationInput}
              placeholder="DELETE"
              placeholderTextColor="#666"
              autoCapitalize="characters"
            />

            <TouchableOpacity
              style={[
                styles.deleteActionBtn,
                (deleteConfirmationInput.trim() !== 'DELETE' || isDeletingAccount) &&
                  styles.btnDisabled,
              ]}
              onPress={handleDeleteAccount}
              disabled={deleteConfirmationInput.trim() !== 'DELETE' || isDeletingAccount}
            >
              {isDeletingAccount ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.deleteActionBtnText}>Permanently Delete My Account</Text>
              )}
            </TouchableOpacity>
          </View>
        </View>
      </Modal>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0B0F',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#161622',
  },
  backBtn: {
    padding: 4,
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 20,
    fontWeight: '700',
  },
  content: {
    padding: 16,
    paddingBottom: 40,
  },
  cardStack: {
    gap: 10,
  },
  settingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    backgroundColor: '#13131A',
    borderRadius: 12,
    paddingVertical: 16,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: '#20202C',
  },
  cardLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  cardTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '600',
  },
  sectionHeading: {
    color: '#777788',
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 1,
    marginTop: 28,
    marginBottom: 12,
    paddingHorizontal: 4,
  },
  // Modal Styles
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
    marginBottom: 14,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 18,
    fontWeight: '700',
  },
  modalSubtitle: {
    color: '#888899',
    fontSize: 13,
    lineHeight: 18,
    marginBottom: 16,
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
  errorText: {
    color: '#EF4444',
    fontSize: 12,
    marginTop: 6,
  },
  primaryModalBtn: {
    height: 46,
    backgroundColor: '#A855F7',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 6,
  },
  primaryModalBtnText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  secondaryModalBtn: {
    height: 42,
    backgroundColor: '#1C1C28',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 18,
  },
  secondaryModalBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  btnDisabled: {
    opacity: 0.5,
  },
  healthScoreContainer: {
    backgroundColor: '#181824',
    borderRadius: 12,
    padding: 14,
    marginBottom: 18,
  },
  scoreRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: 8,
  },
  scoreNumber: {
    color: '#FFFFFF',
    fontSize: 24,
    fontWeight: '800',
  },
  scoreLabel: {
    color: '#9999AA',
    fontSize: 13,
    fontWeight: '600',
  },
  progressBarTrack: {
    height: 8,
    backgroundColor: '#262638',
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressBarFill: {
    height: '100%',
    borderRadius: 4,
  },
  checklist: {
    gap: 12,
  },
  checklistItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  checklistText: {
    color: '#777788',
    fontSize: 13,
  },
  checklistTextCompleted: {
    color: '#D4D4E8',
  },
  deleteWarningText: {
    color: '#EF4444',
    fontSize: 13,
    marginBottom: 12,
    lineHeight: 18,
  },
  deleteExplanationBox: {
    backgroundColor: '#1D1212',
    borderRadius: 8,
    padding: 12,
    borderWidth: 1,
    borderColor: '#3D1B1B',
    gap: 6,
    marginBottom: 14,
  },
  deleteItemText: {
    color: '#D4B0B0',
    fontSize: 12,
    lineHeight: 16,
  },
  confirmationInstruction: {
    color: '#888899',
    fontSize: 13,
    marginBottom: 8,
  },
  deleteActionBtn: {
    height: 46,
    backgroundColor: '#DC2626',
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteActionBtnText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
});
