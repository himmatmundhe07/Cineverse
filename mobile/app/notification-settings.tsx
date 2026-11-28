import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Switch,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors } from '../src/constants';
import {
  fetchNotificationPreferences,
  updateNotificationPreferences,
  NotificationPreferences,
} from '../src/services/notificationService';

export default function NotificationSettingsScreen() {
  const [prefs, setPrefs] = useState<NotificationPreferences>({
    social: true,
    movie: true,
    push: true,
  });
  const [loading, setLoading] = useState<boolean>(true);
  const [updating, setUpdating] = useState<boolean>(false);

  useEffect(() => {
    async function load() {
      try {
        setLoading(true);
        const data = await fetchNotificationPreferences();
        setPrefs(data);
      } catch (err) {
        console.warn('Failed loading preferences:', err);
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const handleToggle = async (key: keyof NotificationPreferences, value: boolean) => {
    const updated = { ...prefs, [key]: value };
    setPrefs(updated);
    try {
      setUpdating(true);
      await updateNotificationPreferences({ [key]: value });
    } catch (err) {
      console.warn('Failed saving preference:', err);
      // Revert if failed
      setPrefs(prefs);
    } finally {
      setUpdating(false);
    }
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity
          style={styles.backButton}
          activeOpacity={0.7}
          onPress={() => router.back()}
        >
          <Ionicons name="arrow-back" size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>Notification Preferences</Text>
        <View style={{ width: 36 }} />
      </View>

      {loading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color="#FF6B2C" />
          <Text style={styles.loadingText}>Loading settings...</Text>
        </View>
      ) : (
        <ScrollView style={styles.scroll} contentContainerStyle={styles.scrollContent}>
          <Text style={styles.sectionHeader}>Alert Types</Text>

          {/* Social Notifications Card */}
          <View style={styles.preferenceCard}>
            <View style={styles.iconCircle}>
              <Ionicons name="people-outline" size={22} color="#8B5CF6" />
            </View>
            <View style={styles.cardTextContainer}>
              <Text style={styles.cardTitle}>Social Notifications</Text>
              <Text style={styles.cardSubtitle}>
                Follows, likes, and comments on your reviews
              </Text>
            </View>
            <Switch
              value={prefs.social}
              onValueChange={(val) => handleToggle('social', val)}
              trackColor={{ false: '#262038', true: '#8B5CF6' }}
              thumbColor={prefs.social ? '#FFFFFF' : '#A1A1AA'}
            />
          </View>

          {/* Movie Notifications Card */}
          <View style={styles.preferenceCard}>
            <View style={[styles.iconCircle, { backgroundColor: '#2B170B' }]}>
              <Ionicons name="film-outline" size={22} color="#FF6B2C" />
            </View>
            <View style={styles.cardTextContainer}>
              <Text style={styles.cardTitle}>Movie & TV Notifications</Text>
              <Text style={styles.cardSubtitle}>
                Theatrical releases, OTT streaming alerts, and new trailers for your watchlist
              </Text>
            </View>
            <Switch
              value={prefs.movie}
              onValueChange={(val) => handleToggle('movie', val)}
              trackColor={{ false: '#262038', true: '#FF6B2C' }}
              thumbColor={prefs.movie ? '#FFFFFF' : '#A1A1AA'}
            />
          </View>

          <Text style={[styles.sectionHeader, { marginTop: 24 }]}>Delivery Channel</Text>

          {/* Push Notifications Card */}
          <View style={styles.preferenceCard}>
            <View style={[styles.iconCircle, { backgroundColor: '#1C1929' }]}>
              <Ionicons name="notifications-outline" size={22} color="#38BDF8" />
            </View>
            <View style={styles.cardTextContainer}>
              <Text style={styles.cardTitle}>Device Push Notifications</Text>
              <Text style={styles.cardSubtitle}>
                Receive alerts on your lock screen and notification bar
              </Text>
            </View>
            <Switch
              value={prefs.push}
              onValueChange={(val) => handleToggle('push', val)}
              trackColor={{ false: '#262038', true: '#38BDF8' }}
              thumbColor={prefs.push ? '#FFFFFF' : '#A1A1AA'}
            />
          </View>

          {updating && (
            <View style={styles.updatingIndicator}>
              <ActivityIndicator size="small" color="#8B5CF6" />
              <Text style={styles.updatingText}>Saving preference...</Text>
            </View>
          )}

          <Text style={styles.footerNote}>
            Preferences are saved to your Cineverse account across all devices.
          </Text>
        </ScrollView>
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#07050E',
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1A1627',
  },
  backButton: {
    padding: 6,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 40,
  },
  sectionHeader: {
    fontSize: 13,
    fontWeight: '700',
    color: '#71717A',
    textTransform: 'uppercase',
    letterSpacing: 0.8,
    marginBottom: 10,
    marginLeft: 4,
  },
  preferenceCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#0F0C1B',
    borderWidth: 1,
    borderColor: '#1D1730',
    borderRadius: 14,
    padding: 16,
    marginBottom: 10,
  },
  iconCircle: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: '#1E1435',
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  cardTextContainer: {
    flex: 1,
    paddingRight: 12,
  },
  cardTitle: {
    fontSize: 15,
    fontWeight: '600',
    color: '#FFFFFF',
    marginBottom: 4,
  },
  cardSubtitle: {
    fontSize: 12,
    color: '#A1A1AA',
    lineHeight: 16,
  },
  updatingIndicator: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 16,
  },
  updatingText: {
    fontSize: 12,
    color: '#8B5CF6',
  },
  footerNote: {
    fontSize: 12,
    color: '#71717A',
    textAlign: 'center',
    marginTop: 32,
    lineHeight: 18,
  },
  centerContainer: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
  },
  loadingText: {
    fontSize: 14,
    color: '#A1A1AA',
  },
});
