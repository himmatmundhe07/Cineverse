import * as SecureStore from 'expo-secure-store';
import { Platform } from 'react-native';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { User } from '../types/auth';

const TOKEN_KEY = 'cineverse_auth_token';
const USER_KEY = 'cineverse_auth_user';

// Web fallback since SecureStore requires native hardware Keystore/Keychain
const isWeb = Platform.OS === 'web';

export const storage = {
  // ── Token Management ──────────────────────────────────────────
  async getToken(): Promise<string | null> {
    try {
      if (isWeb) {
        return await AsyncStorage.getItem(TOKEN_KEY);
      }
      return await SecureStore.getItemAsync(TOKEN_KEY);
    } catch (e) {
      console.warn('Error reading token from storage:', e);
      return null;
    }
  },

  async setToken(token: string): Promise<void> {
    try {
      if (isWeb) {
        await AsyncStorage.setItem(TOKEN_KEY, token);
      } else {
        await SecureStore.setItemAsync(TOKEN_KEY, token);
      }
    } catch (e) {
      console.warn('Error saving token to storage:', e);
    }
  },

  async removeToken(): Promise<void> {
    try {
      if (isWeb) {
        await AsyncStorage.removeItem(TOKEN_KEY);
      } else {
        await SecureStore.deleteItemAsync(TOKEN_KEY);
      }
    } catch (e) {
      console.warn('Error deleting token from storage:', e);
    }
  },

  // ── User Data Cache ───────────────────────────────────────────
  async getUser(): Promise<User | null> {
    try {
      const data = isWeb
        ? await AsyncStorage.getItem(USER_KEY)
        : await SecureStore.getItemAsync(USER_KEY);
      return data ? JSON.parse(data) : null;
    } catch {
      return null;
    }
  },

  async setUser(user: User): Promise<void> {
    try {
      const serialized = JSON.stringify(user);
      if (isWeb) {
        await AsyncStorage.setItem(USER_KEY, serialized);
      } else {
        await SecureStore.setItemAsync(USER_KEY, serialized);
      }
    } catch (e) {
      console.warn('Error saving user data:', e);
    }
  },

  async removeUser(): Promise<void> {
    try {
      if (isWeb) {
        await AsyncStorage.removeItem(USER_KEY);
      } else {
        await SecureStore.deleteItemAsync(USER_KEY);
      }
    } catch (e) {
      console.warn('Error clearing user data:', e);
    }
  },

  async clearAll(): Promise<void> {
    await this.removeToken();
    await this.removeUser();
  },
};
