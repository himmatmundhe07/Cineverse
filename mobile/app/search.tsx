import React from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  FlatList,
  StyleSheet,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { Colors, Typography, Layout } from '../src/constants';

export default function SearchScreen() {
  const [query, setQuery] = React.useState('');

  return (
    <SafeAreaView style={styles.container}>
      {/* Search Header */}
      <View style={styles.header}>
        <View style={styles.searchBar}>
          <Ionicons name="search" size={18} color="#888" style={{ marginLeft: 8, marginRight: 4 }} />
          <TextInput
            style={styles.input}
            placeholder="Search movies, shows, actors..."
            placeholderTextColor={Colors.text.muted}
            value={query}
            onChangeText={setQuery}
            autoFocus
            returnKeyType="search"
            selectionColor={Colors.accent.hype}
          />
          {query.length > 0 && (
            <TouchableOpacity onPress={() => setQuery('')}>
              <Ionicons name="close-circle" size={18} color="#888" style={{ marginRight: 8 }} />
            </TouchableOpacity>
          )}
        </View>
        <TouchableOpacity onPress={() => router.back()} style={styles.cancelBtn}>
          <Text style={styles.cancelText}>Cancel</Text>
        </TouchableOpacity>
      </View>

      {/* Empty / Placeholder state */}
      {query.length === 0 && (
        <View style={styles.emptyState}>
          <Ionicons name="film-outline" size={54} color="#555" />
          <Text style={styles.emptyTitle}>Search Cineverse</Text>
          <Text style={styles.emptySubtitle}>
            Find movies, TV shows, actors, directors, and community members
          </Text>
        </View>
      )}
      {/* TODO: Results list powered by Atlas Search autocomplete */}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.bg.primary,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Layout.screenPaddingH,
    gap: Layout.spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border.subtle,
  },
  searchBar: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: Colors.bg.elevated,
    borderRadius: Layout.radius.lg,
    paddingHorizontal: Layout.spacing.md,
    height: 44,
    gap: Layout.spacing.sm,
    borderWidth: 1,
    borderColor: Colors.border.default,
  },
  searchIcon: {
    fontSize: 16,
  },
  input: {
    flex: 1,
    ...Typography.body,
    color: Colors.text.primary,
    paddingVertical: 0,
  },
  clearIcon: {
    fontSize: 14,
    color: Colors.text.muted,
    padding: 4,
  },
  cancelBtn: {
    paddingVertical: 8,
  },
  cancelText: {
    ...Typography.bodyMedium,
    color: Colors.accent.hype,
  },
  emptyState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 12,
    paddingHorizontal: 32,
  },
  emptyEmoji: {
    fontSize: 56,
    marginBottom: 8,
  },
  emptyTitle: {
    ...Typography.sectionHeader,
    color: Colors.text.primary,
  },
  emptySubtitle: {
    ...Typography.body,
    color: Colors.text.secondary,
    textAlign: 'center',
    lineHeight: 22,
  },
});

