import React from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
} from 'react-native';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';

interface AccountMenuProps {
  onNavigate: (view: 'profile' | 'reviews' | 'contributions' | 'settings' | 'privacy' | 'terms') => void;
  onLogout: () => void;
  onClose: () => void;
}

export const AccountMenu: React.FC<AccountMenuProps> = ({
  onNavigate,
  onLogout,
  onClose,
}) => {
  return (
    <View style={styles.container}>
      {/* Header matching Screenshot 1 */}
      <View style={styles.header}>
        <TouchableOpacity
          onPress={() => router.replace('/(tabs)')}
          activeOpacity={0.8}
        >
          <Image
            source={require('../../../assets/cineverse_rainbow_logo_transparent_8k.png')}
            style={styles.logo}
            contentFit="contain"
          />
        </TouchableOpacity>

        <View style={styles.headerIcons}>
          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => router.push('/search')}
            activeOpacity={0.7}
          >
            <Ionicons name="search" size={20} color="#FFFFFF" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => router.push('/notifications')}
            activeOpacity={0.7}
          >
            <Ionicons name="notifications-outline" size={20} color="#FFFFFF" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.iconBtn}
            onPress={() => router.push('/(tabs)/library')}
            activeOpacity={0.7}
          >
            <Ionicons name="grid-outline" size={20} color="#FFFFFF" />
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.iconBtn}
            onPress={onClose}
            activeOpacity={0.7}
          >
            <Ionicons name="close" size={24} color="#FFFFFF" />
          </TouchableOpacity>
        </View>
      </View>

      <ScrollView
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {/* Menu Cards Stack matching Screenshot 1 */}
        <View style={styles.menuStack}>
          {/* 1. My Profile */}
          <TouchableOpacity
            style={styles.menuCard}
            onPress={() => onNavigate('profile')}
            activeOpacity={0.75}
          >
            <View style={styles.iconContainer}>
              <Ionicons name="person-outline" size={22} color="#FFFFFF" />
            </View>
            <Text style={styles.menuTitle}>My Profile</Text>
          </TouchableOpacity>

          {/* 2. My Reviews */}
          <TouchableOpacity
            style={styles.menuCard}
            onPress={() => onNavigate('reviews')}
            activeOpacity={0.75}
          >
            <View style={styles.iconContainer}>
              <Ionicons name="create-outline" size={22} color="#FFFFFF" />
            </View>
            <Text style={styles.menuTitle}>My Reviews</Text>
          </TouchableOpacity>

          {/* 3. My Contributions */}
          <TouchableOpacity
            style={styles.menuCard}
            onPress={() => onNavigate('contributions')}
            activeOpacity={0.75}
          >
            <View style={styles.iconContainer}>
              <Ionicons name="add-circle-outline" size={22} color="#FFFFFF" />
            </View>
            <Text style={styles.menuTitle}>My Contributions</Text>
          </TouchableOpacity>

          {/* 4. Settings */}
          <TouchableOpacity
            style={styles.menuCard}
            onPress={() => onNavigate('settings')}
            activeOpacity={0.75}
          >
            <View style={styles.iconContainer}>
              <Ionicons name="settings-outline" size={22} color="#FFFFFF" />
            </View>
            <Text style={styles.menuTitle}>Settings</Text>
          </TouchableOpacity>

          {/* 5. Logout with distinctive subtle red tint */}
          <TouchableOpacity
            style={[styles.menuCard, styles.logoutCard]}
            onPress={onLogout}
            activeOpacity={0.75}
          >
            <View style={styles.iconContainer}>
              <Ionicons name="log-out-outline" size={22} color="#EF4444" />
            </View>
            <Text style={[styles.menuTitle, styles.logoutTitle]}>Logout</Text>
          </TouchableOpacity>
        </View>

        {/* Footer Links matching Screenshot 1 */}
        <View style={styles.footer}>
          <View style={styles.footerLinksRow}>
            <TouchableOpacity
              onPress={() =>
                Alert.alert('Advertise with Us', 'For sponsorship & advertising inquiries, please email partner@cineverse.app')
              }
            >
              <Text style={styles.footerLink}>Advertise with Us</Text>
            </TouchableOpacity>
            <TouchableOpacity onPress={() => onNavigate('privacy')}>
              <Text style={styles.footerLink}>Privacy Policy</Text>
            </TouchableOpacity>
          </View>

          <View style={styles.footerLinksRow}>
            <TouchableOpacity onPress={() => onNavigate('terms')}>
              <Text style={styles.footerLink}>Terms of Service</Text>
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() =>
                Alert.alert('Contact Us', 'Need help or want to report an issue? Reach us at support@cineverse.app')
              }
            >
              <Text style={styles.footerLink}>Contact Us</Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.copyrightText}>© 2026 Cineverse Pvt. Ltd.</Text>
        </View>
      </ScrollView>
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
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#161622',
  },
  logo: {
    width: 130,
    height: 38,
  },
  headerIcons: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  iconBtn: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#15151F',
  },
  content: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 40,
  },
  menuStack: {
    gap: 12,
  },
  menuCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#13131A',
    borderRadius: 14,
    paddingVertical: 18,
    paddingHorizontal: 18,
    borderWidth: 1,
    borderColor: '#20202C',
  },
  iconContainer: {
    width: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: 14,
  },
  menuTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '600',
  },
  logoutCard: {
    backgroundColor: '#1A0E0E',
    borderColor: '#381616',
  },
  logoutTitle: {
    color: '#EF4444',
  },
  footer: {
    marginTop: 48,
    paddingTop: 24,
    borderTopWidth: 1,
    borderTopColor: '#161622',
    alignItems: 'center',
  },
  footerLinksRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 24,
    marginBottom: 12,
  },
  footerLink: {
    color: '#828299',
    fontSize: 13,
    fontWeight: '500',
  },
  copyrightText: {
    color: '#555566',
    fontSize: 12,
    marginTop: 16,
  },
});
