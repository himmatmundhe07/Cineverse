// (tabs)/_layout.tsx
// Protected tab group — redirects signed-out users to login.
import { ActivityIndicator, View, Platform } from 'react-native';
import { Redirect, Tabs } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Layout } from '../../src/constants';
import { useAuth } from '../../src/context/AuthContext';

export default function TabLayout() {
  const { isAuthenticated, isLoading } = useAuth();

  if (isLoading) {
    return (
      <View style={{ flex: 1, backgroundColor: Colors.bg.primary, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" color={Colors.accent.primary} />
      </View>
    );
  }

  if (!isAuthenticated) {
    return <Redirect href="/(auth)/login" />;
  }

  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarShowLabel: false,
        tabBarStyle: {
          backgroundColor: '#000000',
          borderTopColor: '#141419',
          borderTopWidth: 1,
          height: Platform.OS === 'ios' ? 76 : 62,
          paddingBottom: Platform.OS === 'ios' ? 20 : 8,
          paddingTop: 8,
          elevation: 0,
          shadowOpacity: 0,
        },
        tabBarActiveTintColor: '#FFFFFF',
        tabBarInactiveTintColor: '#5C5778',
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Discover',
          tabBarIcon: ({ focused }) => (
            <Ionicons name={focused ? 'compass' : 'compass-outline'} size={24} color={focused ? '#FFFFFF' : '#5C5778'} />
          ),
        }}
      />
      <Tabs.Screen
        name="calendar"
        options={{
          title: 'Calendar',
          tabBarIcon: ({ focused }) => (
            <Ionicons name={focused ? 'calendar' : 'calendar-outline'} size={21} color={focused ? '#FFFFFF' : '#5C5778'} />
          ),
        }}
      />
      <Tabs.Screen
        name="lounge"
        options={{
          title: 'Lounge',
          tabBarIcon: ({ focused }) => (
            <Ionicons name={focused ? 'cafe' : 'cafe-outline'} size={21} color={focused ? '#FFFFFF' : '#5C5778'} />
          ),
        }}
      />
      <Tabs.Screen
        name="library"
        options={{
          title: 'Library',
          tabBarIcon: ({ focused }) => (
            <Ionicons name={focused ? 'bookmark' : 'bookmark-outline'} size={21} color={focused ? '#FFFFFF' : '#5C5778'} />
          ),
        }}
      />
      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ focused }) => (
            <Ionicons name={focused ? 'person' : 'person-outline'} size={21} color={focused ? '#FFFFFF' : '#5C5778'} />
          ),
        }}
      />
    </Tabs>
  );
}
