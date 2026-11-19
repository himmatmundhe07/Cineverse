// Root layout — AuthProvider + QueryClientProvider + Expo Router Stack
import * as WebBrowser from 'expo-web-browser';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { Colors } from '../src/constants';
import { AuthProvider } from '../src/context/AuthContext';
import { UserActivityProvider } from '../src/context/UserActivityContext';
// import { CinematicSplashScreen } from '../src/components/splash/CinematicSplashScreen';

// Crucial for OAuth sessions
WebBrowser.maybeCompleteAuthSession();

// Ensure native splash screen hides immediately during testing
SplashScreen.hideAsync().catch(() => {});

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { staleTime: 1000 * 60 * 5, gcTime: 1000 * 60 * 10, retry: 2 },
  },
});

export default function RootLayout() {
  return (
    <AuthProvider>
      <UserActivityProvider>
        <SafeAreaProvider>
          <QueryClientProvider client={queryClient}>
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
          </Stack>

          {/* Full-screen Cinematic Video Splash Screen (Disabled during testing for fast reloads) */}
          {/* <CinematicSplashScreen /> */}
        </QueryClientProvider>
      </SafeAreaProvider>
    </UserActivityProvider>
  </AuthProvider>
  );
}
