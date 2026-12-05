import React, { useEffect, useState, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  Alert,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { accountService } from '../../src/services/accountService';
import { useUserActivity } from '../../src/context/UserActivityContext';
import { getTmdbImageUrl } from '../../src/utils/tmdbImages';
import { MAX_CONTENT_WIDTH, useResponsiveLayout } from '../../src/utils/responsive';
import { UserAvatar } from '../../src/components/common/UserAvatar';
import { storage } from '../../src/utils/storage';
import { CollectionDetailSkeleton } from '../../src/components/skeletons/ScreenSkeletons';

export default function CollectionDetailScreen() {
  const { contentWidth, gridColumns } = useResponsiveLayout();
  const cardWidth = Math.floor(
    (contentWidth - 32 - 12 * (gridColumns - 1)) / gridColumns
  );
  const posterHeight = Math.round(cardWidth * 1.48);
  const { id } = useLocalSearchParams<{ id?: string }>();
  const collectionId = String(id || '').trim();
  const { toggleSaveCollection } = useUserActivity();

  const [collection, setCollection] = useState<any>(null);
  const [isSaved, setIsSaved] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadCollection = useCallback(async () => {
    if (!collectionId) {
      setError('Invalid collection ID.');
      setLoading(false);
      return;
    }
    setLoading(true);
    setError(null);
    try {
      const res = await accountService.getCollectionDetails(collectionId);
      if (res.success && res.collection) {
        setCollection(res.collection);
        setIsSaved(Boolean(res.collection.isSaved));
      } else {
        setError('Collection not found.');
      }
    } catch (err: any) {
      setError(err?.message || 'Unable to load collection.');
    } finally {
      setLoading(false);
    }
  }, [collectionId]);

  useEffect(() => {
    loadCollection();
  }, [loadCollection]);

  const handleToggleSave = async () => {
    const user = await storage.getUser();
    if (!user) {
      router.push('/(auth)/login' as any);
      return;
    }

    const prev = isSaved;
    setIsSaved(!prev);
    try {
      await toggleSaveCollection(collectionId);
    } catch (err: any) {
      setIsSaved(prev);
      Alert.alert('Error', err?.message || 'Could not update saved state.');
    }
  };

  if (loading && !collection) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
            <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Collection</Text>
          <View style={{ width: 38 }} />
        </View>
        <CollectionDetailSkeleton />
      </SafeAreaView>
    );
  }

  if (error || !collection) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.header}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
            <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Collection</Text>
          <View style={{ width: 38 }} />
        </View>
        <View style={styles.center}>
          <Ionicons name="lock-closed-outline" size={44} color="#6B7280" />
          <Text style={styles.errorTitle}>{error || 'Collection unavailable'}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={loadCollection}>
            <Text style={styles.retryText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const coverUrl = getTmdbImageUrl(collection.coverImageUrl, 'w780');
  const items = Array.isArray(collection.items) ? collection.items : [];

  const renderHeader = () => (
    <View style={styles.metaHeader}>
      {coverUrl ? (
        <Image
          source={{ uri: coverUrl }}
          style={styles.coverBanner}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={200}
        />
      ) : null}

      <View style={styles.titleRow}>
        <Text style={styles.collectionTitle}>{collection.title}</Text>
        <View style={styles.visibilityBadge}>
          <Ionicons
            name={collection.visibility === 'private' ? 'lock-closed' : 'globe-outline'}
            size={12}
            color="#C4B5FD"
          />
          <Text style={styles.visibilityText}>
            {collection.visibility === 'private' ? 'Private' : 'Public'}
          </Text>
        </View>
      </View>

      {collection.description ? (
        <Text style={styles.description}>{collection.description}</Text>
      ) : null}

      <View style={styles.creatorBar}>
        <TouchableOpacity
          style={styles.creatorLeft}
          onPress={() =>
            collection.owner?._id && router.push(`/user/${collection.owner._id}` as any)
          }
          activeOpacity={0.75}
        >
          <UserAvatar
            uri={collection.owner?.picture}
            name={collection.owner?.fullName}
            username={collection.owner?.username}
            size={32}
          />
          <View style={{ marginLeft: 10 }}>
            <Text style={styles.creatorName}>
              {collection.owner?.fullName || collection.owner?.username || 'Cineverse User'}
            </Text>
            <Text style={styles.creatorHandle}>
              @{collection.owner?.username || 'user'} • {items.length} titles •{' '}
              {collection.likesCount || 0} likes
            </Text>
          </View>
        </TouchableOpacity>

        {!collection.isOwner ? (
          <TouchableOpacity
            style={[styles.saveBtn, isSaved && styles.saveBtnActive]}
            onPress={handleToggleSave}
            activeOpacity={0.8}
          >
            <Ionicons
              name={isSaved ? 'bookmark' : 'bookmark-outline'}
              size={16}
              color="#FFFFFF"
              style={{ marginRight: 6 }}
            />
            <Text style={styles.saveBtnText}>{isSaved ? 'Saved' : 'Save'}</Text>
          </TouchableOpacity>
        ) : null}
      </View>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      <View style={styles.header}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconBtn}>
          <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.headerTitle} numberOfLines={1}>
          {collection.title}
        </Text>
        <View style={{ width: 38 }} />
      </View>

      <FlatList
        key={`col-items-${gridColumns}`}
        data={items}
        numColumns={gridColumns}
        keyExtractor={(item: any, idx) => `${item.mediaType}:${item.tmdbId}:${idx}`}
        ListHeaderComponent={renderHeader}
        columnWrapperStyle={styles.gridRow}
        contentContainerStyle={styles.listContent}
        ListEmptyComponent={
          <View style={styles.emptyBox}>
            <Ionicons name="albums-outline" size={40} color="#4B5563" />
            <Text style={styles.emptyText}>No titles in this collection yet.</Text>
          </View>
        }
        renderItem={({ item }: { item: any }) => {
          const posterUrl = getTmdbImageUrl(item.posterPath, 'w342');
          return (
            <TouchableOpacity
              style={{ width: cardWidth }}
              onPress={() =>
                router.push(`/media/${item.tmdbId}?type=${item.mediaType || 'movie'}`)
              }
              activeOpacity={0.8}
            >
              {posterUrl ? (
                <Image
                  source={{ uri: posterUrl }}
                  style={[styles.gridPoster, { width: cardWidth, height: posterHeight }]}
                  contentFit="cover"
                  cachePolicy="memory-disk"
                  transition={150}
                />
              ) : (
                <View style={[styles.gridPoster, styles.posterPlaceholder, { width: cardWidth, height: posterHeight }]}>
                  <Ionicons name="film-outline" size={28} color="#555" />
                </View>
              )}
              <Text style={styles.gridTitle} numberOfLines={1}>
                {item.title}
              </Text>
              <Text style={styles.gridType}>
                {item.mediaType === 'tv' ? 'Show' : 'Movie'}
              </Text>
            </TouchableOpacity>
          );
        }}
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#0B0B0F' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#181822',
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
  },
  iconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#171526',
    borderWidth: 1,
    borderColor: '#28243E',
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginHorizontal: 10,
  },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 24 },
  errorTitle: { color: '#FFFFFF', fontSize: 16, fontWeight: '700', marginTop: 12 },
  retryBtn: {
    marginTop: 14,
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 18,
  },
  retryText: { color: '#FFFFFF', fontWeight: '700', fontSize: 13 },
  listContent: {
    paddingBottom: 32,
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
  },
  metaHeader: { padding: 16 },
  coverBanner: {
    width: '100%',
    height: 180,
    borderRadius: 14,
    backgroundColor: '#161324',
    marginBottom: 14,
  },
  titleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  collectionTitle: { flex: 1, color: '#FFFFFF', fontSize: 21, fontWeight: '800' },
  visibilityBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: '#1C1733',
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
  },
  visibilityText: { color: '#C4B5FD', fontSize: 11, fontWeight: '700' },
  description: { color: '#9CA3AF', fontSize: 13.5, marginTop: 8, lineHeight: 19 },
  creatorBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 16,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#1C1A29',
  },
  creatorLeft: { flexDirection: 'row', alignItems: 'center', flex: 1, marginRight: 10 },
  creatorName: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700' },
  creatorHandle: { color: '#9CA3AF', fontSize: 12, marginTop: 2 },
  saveBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 18,
  },
  saveBtnActive: {
    backgroundColor: '#10B981',
  },
  saveBtnText: { color: '#FFFFFF', fontSize: 12.5, fontWeight: '700' },
  gridRow: { paddingHorizontal: 16, gap: 12, marginBottom: 14 },
  gridPoster: {
    borderRadius: 12,
    backgroundColor: '#161324',
  },
  posterPlaceholder: { justifyContent: 'center', alignItems: 'center' },
  gridTitle: { color: '#FFFFFF', fontSize: 13.5, fontWeight: '700', marginTop: 6 },
  gridType: { color: '#9CA3AF', fontSize: 11.5, marginTop: 2 },
  emptyBox: { alignItems: 'center', paddingVertical: 48 },
  emptyText: { color: '#888899', fontSize: 14, marginTop: 10 },
});
