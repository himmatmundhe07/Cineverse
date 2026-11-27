import React from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography } from '../../src/constants';

export default function LoungeTab() {
  return (
    <SafeAreaView style={styles.container}>
      <View style={styles.center}>
        <Ionicons name="cafe-outline" size={48} color="#8B5CF6" />
        <Text style={styles.title}>Community Lounge</Text>
        <Text style={styles.subtitle}>Coming in Phase 4</Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: Colors.bg.primary },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 12 },
  title: { ...Typography.sectionHeader, color: Colors.text.primary },
  subtitle: { ...Typography.body, color: Colors.text.secondary },
});

