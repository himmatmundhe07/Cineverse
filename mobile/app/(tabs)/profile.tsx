import React from 'react';
import { View, Text, StyleSheet, TouchableOpacity, Alert } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Layout } from '../../src/constants';
import { useAuth } from '../../src/context/AuthContext';

export default function ProfileTab() {
  const { user, logout } = useAuth();

  const handleSignOut = () => {
    Alert.alert('Sign Out', 'Are you sure you want to sign out?', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Sign Out',
        style: 'destructive',
        onPress: async () => {
          await logout();
          router.replace('/(auth)/login');
        },
      },
    ]);
  };

  const initial =
    user?.fullName?.[0]?.toUpperCase() ||
    user?.username?.[0]?.toUpperCase() ||
    user?.email?.[0]?.toUpperCase() ||
    'C';

  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.content}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initial}</Text>
        </View>

        <Text style={styles.name}>
          {user?.fullName || 'Cineverse Movie Lover'}
        </Text>

        <Text style={styles.username}>
          @{user?.username || 'cinebuff'}
        </Text>

        <Text style={styles.email}>
          {user?.email || ''}
        </Text>

        {user?.age ? (
          <View style={styles.tag}>
            <Text style={styles.tagText}>Age: {user.age}</Text>
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.cardTitle}>Cineverse Account</Text>
          <Text style={styles.cardSub}>
            Authenticated securely with JWT & verified email address.
          </Text>
        </View>

        {/* Action Buttons for Notifications */}
        <View style={styles.actionRow}>
          <TouchableOpacity
            style={styles.actionBtn}
            onPress={() => router.push('/notifications')}
            activeOpacity={0.8}
          >
            <Ionicons name="notifications-outline" size={18} color="#FFFFFF" style={{ marginRight: 6 }} />
            <Text style={styles.actionBtnText}>Notifications</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={[styles.actionBtn, styles.settingsBtn]}
            onPress={() => router.push('/notification-settings')}
            activeOpacity={0.8}
          >
            <Ionicons name="settings-outline" size={18} color="#A1A1AA" style={{ marginRight: 6 }} />
            <Text style={styles.settingsBtnText}>Settings</Text>
          </TouchableOpacity>
        </View>

        <TouchableOpacity
          style={styles.signOutBtn}
          onPress={handleSignOut}
          activeOpacity={0.8}
        >
          <Text style={styles.signOutText}>Sign Out</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  content: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 8,
    paddingHorizontal: 24,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: Colors.accent.primary,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 8,
  },
  avatarText: { fontSize: 32, fontWeight: '800', color: '#fff' },
  name: { ...Typography.sectionHeader, color: Colors.text.primary, fontSize: 22 },
  username: { fontSize: 15, fontWeight: '600', color: Colors.accent.hype },
  email: { ...Typography.body, color: Colors.text.secondary },
  tag: {
    backgroundColor: Colors.bg.input,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
    marginTop: 4,
  },
  tagText: { color: Colors.text.secondary, fontSize: 13, fontWeight: '600' },
  card: {
    backgroundColor: Colors.bg.elevated,
    borderRadius: Layout.radius.lg,
    padding: 16,
    borderWidth: 1,
    borderColor: Colors.border.subtle,
    width: '100%',
    alignItems: 'center',
    gap: 6,
    marginVertical: 16,
  },
  cardTitle: { fontSize: 15, fontWeight: '700', color: Colors.text.primary },
  cardSub: { fontSize: 13, color: Colors.text.secondary, textAlign: 'center', lineHeight: 18 },
  actionRow: {
    flexDirection: 'row',
    gap: 12,
    width: '100%',
    marginBottom: 16,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#1E1435',
    borderWidth: 1,
    borderColor: '#3B2963',
    borderRadius: Layout.radius.lg,
    paddingVertical: 12,
  },
  actionBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  settingsBtn: {
    backgroundColor: '#151320',
    borderColor: '#262235',
  },
  settingsBtnText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#A1A1AA',
  },
  signOutBtn: {
    backgroundColor: 'rgba(239, 68, 68, 0.15)',
    borderWidth: 1,
    borderColor: 'rgba(239, 68, 68, 0.4)',
    borderRadius: Layout.radius.lg,
    paddingVertical: 14,
    paddingHorizontal: 32,
    width: '100%',
    alignItems: 'center',
  },
  signOutText: {
    fontSize: 15,
    fontWeight: '700',
    color: Colors.verdict.skipIt,
  },
});
