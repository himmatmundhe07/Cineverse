import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  TextInput,
  Alert,
  ActivityIndicator,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import * as ImagePicker from 'expo-image-picker';
import { accountService, UserProfileStats } from '../../services/accountService';
import { useAuth } from '../../context/AuthContext';
import { useUserActivity } from '../../context/UserActivityContext';
import { UserAvatar } from '../common/UserAvatar';

const GENRE_OPTIONS = [
  'Action',
  'Sci-Fi',
  'Drama',
  'Thriller',
  'Comedy',
  'Horror',
  'Romance',
  'Animation',
  'Anime',
  'Crime',
  'Fantasy',
  'Documentary',
];

interface EditProfileModalProps {
  visible: boolean;
  stats: UserProfileStats | null;
  onClose: () => void;
  onSaved?: () => void;
}

export const EditProfileModal: React.FC<EditProfileModalProps> = ({
  visible,
  stats,
  onClose,
  onSaved,
}) => {
  const { user, refreshProfile } = useAuth();
  const { triggerProfileSync } = useUserActivity();

  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [bio, setBio] = useState('');
  const [age, setAge] = useState('');
  const [phone, setPhone] = useState('');
  const [favoriteGenres, setFavoriteGenres] = useState<string[]>([]);
  const [profilePicture, setProfilePicture] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);

  const initialUsername = (stats?.username || user?.username || '').toLowerCase();

  useEffect(() => {
    if (visible) {
      setFullName(stats?.fullName || user?.fullName || '');
      setUsername(stats?.username || user?.username || '');
      setBio(stats?.bio || user?.bio || '');
      setAge(
        stats?.age !== undefined && stats?.age !== null
          ? String(stats.age)
          : user?.age !== undefined && user?.age !== null
          ? String(user.age)
          : ''
      );
      setPhone(stats?.phone || '');
      setFavoriteGenres(stats?.favoriteGenres || user?.favoriteGenres || []);
      setProfilePicture(stats?.picture || user?.picture || null);
    }
  }, [visible, stats, user]);

  const takePhotoWithCamera = async () => {
    try {
      const permission = await ImagePicker.requestCameraPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permission Required', 'Camera access is required to take a profile photo.');
        return;
      }
      const result = await ImagePicker.launchCameraAsync({
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.45,
        base64: true,
      });
      if (!result.canceled && result.assets && result.assets[0]) {
        const asset = result.assets[0];
        if (asset.base64) {
          setProfilePicture(`data:image/jpeg;base64,${asset.base64}`);
        } else if (asset.uri) {
          setProfilePicture(asset.uri);
        }
      }
    } catch (err: any) {
      Alert.alert('Camera Error', err?.message || 'Could not open camera.');
    }
  };

  const pickImageFromGallery = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        Alert.alert('Permission Required', 'Gallery access is required to select a profile photo.');
        return;
      }
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.45,
        base64: true,
      });
      if (!result.canceled && result.assets && result.assets[0]) {
        const asset = result.assets[0];
        if (asset.base64) {
          setProfilePicture(`data:image/jpeg;base64,${asset.base64}`);
        } else if (asset.uri) {
          setProfilePicture(asset.uri);
        }
      }
    } catch (err: any) {
      Alert.alert('Gallery Error', err?.message || 'Could not pick image.');
    }
  };

  const handleAvatarPress = () => {
    const buttons: any[] = [
      { text: 'Take Photo', onPress: takePhotoWithCamera },
      { text: 'Choose from Gallery', onPress: pickImageFromGallery },
    ];
    if (profilePicture) {
      buttons.push({
        text: 'Remove Photo',
        style: 'destructive',
        onPress: () => setProfilePicture(null),
      });
    }
    buttons.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert('Profile Photo', 'Update your profile picture', buttons);
  };

  const toggleGenre = (genre: string) => {
    setFavoriteGenres((prev) =>
      prev.includes(genre) ? prev.filter((g) => g !== genre) : [...prev, genre].slice(0, 10)
    );
  };

  const handleSave = async () => {
    const cleanFullName = fullName.trim();
    if (!cleanFullName) {
      Alert.alert('Validation Error', 'Full name cannot be empty.');
      return;
    }

    const cleanUsername = username.trim().toLowerCase();
    if (cleanUsername.length < 3 || !/^[a-z0-9_.]+$/.test(cleanUsername)) {
      Alert.alert(
        'Invalid Username',
        'Username must be at least 3 characters and contain only letters, numbers, _ and .'
      );
      return;
    }

    let parsedAge: number | null = null;
    if (age.trim()) {
      const n = Number(age.trim());
      if (isNaN(n) || n < 6 || n > 120) {
        Alert.alert('Invalid Age', 'Please enter a valid age between 6 and 120.');
        return;
      }
      parsedAge = n;
    }

    setIsSaving(true);
    try {
      if (cleanUsername !== initialUsername) {
        await accountService.changeUsername(cleanUsername);
      }

      await accountService.updateProfile({
        fullName: cleanFullName,
        bio: bio.trim(),
        picture: profilePicture || '',
        age: parsedAge,
        phone: phone.trim(),
        favoriteGenres,
      });

      await refreshProfile();
      triggerProfileSync();
      onSaved?.();
      onClose();
    } catch (err: any) {
      Alert.alert('Update Failed', err?.message || 'Could not save profile changes.');
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.overlay}
      >
        <View style={styles.sheet}>
          {/* Sheet Drag Handle + Header */}
          <View style={styles.dragHandle} />
          <View style={styles.header}>
            <TouchableOpacity onPress={onClose} hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Edit Profile</Text>
            <TouchableOpacity
              onPress={handleSave}
              disabled={isSaving}
              hitSlop={{ top: 10, bottom: 10, left: 10, right: 10 }}
            >
              {isSaving ? (
                <ActivityIndicator size="small" color="#A855F7" />
              ) : (
                <Text style={styles.saveHeaderText}>Done</Text>
              )}
            </TouchableOpacity>
          </View>

          <ScrollView
            showsVerticalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={styles.scrollBody}
          >
            {/* Avatar Editor */}
            <View style={styles.avatarSection}>
              <TouchableOpacity
                style={styles.avatarTapWrapper}
                onPress={handleAvatarPress}
                activeOpacity={0.8}
              >
                <UserAvatar
                  uri={profilePicture}
                  name={fullName}
                  username={username}
                  size={92}
                />
                <View style={styles.cameraFloatBadge}>
                  <Ionicons name="camera" size={16} color="#FFFFFF" />
                </View>
              </TouchableOpacity>

              <View style={styles.photoActionRow}>
                <TouchableOpacity style={styles.photoBtn} onPress={takePhotoWithCamera} activeOpacity={0.8}>
                  <Ionicons name="camera-outline" size={15} color="#C4B5FD" />
                  <Text style={styles.photoBtnText}>Camera</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.photoBtn} onPress={pickImageFromGallery} activeOpacity={0.8}>
                  <Ionicons name="images-outline" size={15} color="#C4B5FD" />
                  <Text style={styles.photoBtnText}>Gallery</Text>
                </TouchableOpacity>
                {profilePicture ? (
                  <TouchableOpacity
                    style={[styles.photoBtn, styles.removeBtn]}
                    onPress={() => setProfilePicture(null)}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="trash-outline" size={14} color="#F87171" />
                    <Text style={styles.removeBtnText}>Remove</Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            </View>

            {/* Full Name */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>FULL NAME</Text>
              <TextInput
                style={styles.input}
                value={fullName}
                onChangeText={setFullName}
                placeholder="Enter your full name"
                placeholderTextColor="#5C5A6E"
              />
            </View>

            {/* Username */}
            <View style={styles.fieldGroup}>
              <Text style={styles.label}>USERNAME</Text>
              <View style={styles.prefixInputRow}>
                <Text style={styles.atPrefix}>@</Text>
                <TextInput
                  style={styles.prefixInput}
                  value={username}
                  onChangeText={setUsername}
                  placeholder="username"
                  placeholderTextColor="#5C5A6E"
                  autoCapitalize="none"
                  autoCorrect={false}
                />
              </View>
            </View>

            {/* Bio */}
            <View style={styles.fieldGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>BIO / ABOUT YOU</Text>
                <Text style={styles.charCounter}>{bio.length}/300</Text>
              </View>
              <TextInput
                style={[styles.input, styles.textArea]}
                value={bio}
                onChangeText={(t) => setBio(t.slice(0, 300))}
                placeholder="Share your favorite films, genres, or hot takes..."
                placeholderTextColor="#5C5A6E"
                multiline
                numberOfLines={3}
              />
            </View>

            {/* Age & Phone Row */}
            <View style={styles.twoColRow}>
              <View style={[styles.fieldGroup, { flex: 1 }]}>
                <Text style={styles.label}>AGE</Text>
                <TextInput
                  style={styles.input}
                  value={age}
                  onChangeText={setAge}
                  placeholder="e.g. 22"
                  placeholderTextColor="#5C5A6E"
                  keyboardType="number-pad"
                  maxLength={3}
                />
              </View>

              <View style={[styles.fieldGroup, { flex: 1.6 }]}>
                <Text style={styles.label}>PHONE NUMBER</Text>
                <TextInput
                  style={styles.input}
                  value={phone}
                  onChangeText={setPhone}
                  placeholder="Optional phone"
                  placeholderTextColor="#5C5A6E"
                  keyboardType="phone-pad"
                />
              </View>
            </View>

            {/* Favorite Genres */}
            <View style={styles.fieldGroup}>
              <View style={styles.labelRow}>
                <Text style={styles.label}>FAVORITE GENRES</Text>
                <Text style={styles.charCounter}>{favoriteGenres.length}/10</Text>
              </View>
              <View style={styles.genresWrap}>
                {GENRE_OPTIONS.map((genre) => {
                  const selected = favoriteGenres.includes(genre);
                  return (
                    <TouchableOpacity
                      key={genre}
                      style={[styles.genreChip, selected && styles.genreChipActive]}
                      onPress={() => toggleGenre(genre)}
                      activeOpacity={0.75}
                    >
                      <Text style={[styles.genreChipText, selected && styles.genreChipTextActive]}>
                        {genre}
                      </Text>
                    </TouchableOpacity>
                  );
                })}
              </View>
            </View>

            {/* Account Email (Read-only Info) */}
            {(stats?.email || user?.email) ? (
              <View style={styles.emailBanner}>
                <Ionicons name="mail-outline" size={16} color="#8E8A9F" />
                <Text style={styles.emailText} numberOfLines={1}>
                  {stats?.email || user?.email}
                </Text>
                <View style={styles.verifiedTag}>
                  <Text style={styles.verifiedTagText}>Verified</Text>
                </View>
              </View>
            ) : null}

            {/* Primary Save Button */}
            <TouchableOpacity
              style={[styles.saveCtaWrapper, isSaving && { opacity: 0.6 }]}
              onPress={handleSave}
              disabled={isSaving}
              activeOpacity={0.85}
            >
              <LinearGradient
                colors={['#8B5CF6', '#7C3AED']}
                start={{ x: 0, y: 0 }}
                end={{ x: 1, y: 0 }}
                style={styles.saveCtaGradient}
              >
                {isSaving ? (
                  <ActivityIndicator color="#FFFFFF" />
                ) : (
                  <Text style={styles.saveCtaText}>Save Changes</Text>
                )}
              </LinearGradient>
            </TouchableOpacity>
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.78)',
    justifyContent: 'flex-end',
  },
  sheet: {
    backgroundColor: '#100E1B',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: '#25203B',
    maxHeight: '90%',
    paddingBottom: 24,
  },
  dragHandle: {
    width: 40,
    height: 4,
    borderRadius: 2,
    backgroundColor: '#352F52',
    alignSelf: 'center',
    marginTop: 10,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1E1A30',
  },
  cancelText: {
    color: '#9CA3AF',
    fontSize: 15,
    fontWeight: '500',
  },
  headerTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
  },
  saveHeaderText: {
    color: '#A855F7',
    fontSize: 15,
    fontWeight: '700',
  },
  scrollBody: {
    paddingHorizontal: 18,
    paddingTop: 18,
    paddingBottom: 24,
  },
  avatarSection: {
    alignItems: 'center',
    marginBottom: 22,
  },
  avatarTapWrapper: {
    position: 'relative',
    padding: 3,
    borderRadius: 52,
    borderWidth: 2,
    borderColor: 'rgba(139, 92, 246, 0.5)',
  },
  cameraFloatBadge: {
    position: 'absolute',
    bottom: 0,
    right: 0,
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#8B5CF6',
    borderWidth: 2,
    borderColor: '#100E1B',
    justifyContent: 'center',
    alignItems: 'center',
  },
  photoActionRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 12,
  },
  photoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#1A162E',
    borderWidth: 1,
    borderColor: '#2E274E',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
  },
  photoBtnText: {
    color: '#E5E7EB',
    fontSize: 12,
    fontWeight: '600',
  },
  removeBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.1)',
    borderColor: 'rgba(239, 68, 68, 0.35)',
  },
  removeBtnText: {
    color: '#F87171',
    fontSize: 12,
    fontWeight: '600',
  },
  fieldGroup: {
    marginBottom: 16,
  },
  labelRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  label: {
    color: '#8E8A9F',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 7,
  },
  charCounter: {
    color: '#6B7280',
    fontSize: 11,
    marginBottom: 7,
  },
  input: {
    height: 46,
    backgroundColor: '#171426',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A2542',
    paddingHorizontal: 14,
    color: '#FFFFFF',
    fontSize: 14,
  },
  prefixInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    height: 46,
    backgroundColor: '#171426',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#2A2542',
    paddingHorizontal: 14,
  },
  atPrefix: {
    color: '#A855F7',
    fontSize: 15,
    fontWeight: '700',
    marginRight: 4,
  },
  prefixInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
    paddingVertical: 0,
  },
  textArea: {
    height: 86,
    paddingTop: 11,
    textAlignVertical: 'top',
  },
  twoColRow: {
    flexDirection: 'row',
    gap: 12,
  },
  genresWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  genreChip: {
    backgroundColor: '#171426',
    borderWidth: 1,
    borderColor: '#292440',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 16,
  },
  genreChipActive: {
    backgroundColor: 'rgba(139, 92, 246, 0.22)',
    borderColor: '#8B5CF6',
  },
  genreChipText: {
    color: '#9CA3AF',
    fontSize: 12,
    fontWeight: '600',
  },
  genreChipTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  emailBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#141221',
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#221E36',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 8,
    marginBottom: 18,
  },
  emailText: {
    flex: 1,
    color: '#9CA3AF',
    fontSize: 12.5,
  },
  verifiedTag: {
    backgroundColor: 'rgba(16, 185, 129, 0.14)',
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 8,
  },
  verifiedTagText: {
    color: '#10B981',
    fontSize: 11,
    fontWeight: '700',
  },
  saveCtaWrapper: {
    borderRadius: 14,
    overflow: 'hidden',
  },
  saveCtaGradient: {
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  saveCtaText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
});
