import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Colors, Typography } from '../../src/constants';
import DiscoverScreen from '../../src/screens/DiscoverScreen';

// The Discover tab — renders the full DiscoverScreen
export default function DiscoverTab() {
  return <DiscoverScreen />;
}

