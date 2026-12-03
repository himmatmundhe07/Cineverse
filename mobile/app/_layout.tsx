// Root layout — AuthProvider + UserActivityProvider + Expo Router Stack
import React, { useEffect, useState } from 'react';
import * as WebBrowser from 'expo-web-browser';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Stack } from 'expo-router';
import { Colors } from '../src/constants';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { UserActivityProvider } from '../src/context/UserActivityContext';
import { CinematicSplashScreen } from '../src/components/splash/CinematicSplashScreen';
import { api } from '../src/api/client';
import { getCachedHomeSnapshot } from '../src/services/homeDashboardService';

// Crucial for OAuth sessions
WebBrowser.maybeCompleteAuthSession();

function AppShell() {
  const { isLoading: isAuthLoading } = useAuth();
  const [hasCacheOrServerReady, setHasCacheOrServerReady] = useState(false);

  useEffect(() => {
    let mounted = true;

    // 1. Check cached home snapshot immediately for warm launches
    getCachedHomeSnapshot()
      .then((snapshot) => {
        if (mounted && snapshot) {
          setHasCacheOrServerReady(true);
        }
      })
      .catch(() => {});

    // 2. Fire 0ms background /api/health wake-up call (55s timeout for Render cold starts)
    api
      .get('/health', { timeoutMs: 55000 })
      .catch(() => {})
      .finally(() => {
        if (mounted) {
          setHasCacheOrServerReady(true);
        }
      });

    return () => {
      mounted = false;
    };
  }, []);

  const isSplashReady = !isAuthLoading && hasCacheOrServerReady;

  return (
    <SafeAreaProvider>
      <StatusBar style="light" />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: Colors.bg.primary },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="(auth)" options={{ headerShown: false }} />
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen
          name="media/[id]"
          options={{
            headerShown: false,
            animation: 'slide_from_bottom',
            presentation: 'modal',
          }}
        />
        <Stack.Screen
          name="search"
          options={{
            headerShown: false,
            animation: 'fade',
          }}
        />
        <Stack.Screen
          name="browse/following-activity"
          options={{
            headerShown: false,
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="browse/monthly-ranking"
          options={{
            headerShown: false,
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="browse/top-100"
          options={{
            headerShown: false,
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="browse/[category]"
          options={{
            headerShown: false,
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="person/[id]"
          options={{
            headerShown: false,
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="collection/[id]"
          options={{
            headerShown: false,
            animation: 'slide_from_right',
          }}
        />
        <Stack.Screen
          name="user/[id]"
          options={{
            headerShown: false,
            animation: 'slide_from_right',
          }}
        />
      </Stack>

      {/* Smart Early-Exit Cinematic Video Splash Screen */}
      <CinematicSplashScreen isReady={isSplashReady} />
    </SafeAreaProvider>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <UserActivityProvider>
        <AppShell />
      </UserActivityProvider>
    </AuthProvider>
  );
}
