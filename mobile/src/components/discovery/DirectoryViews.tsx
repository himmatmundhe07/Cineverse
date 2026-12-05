import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  FlatList,
  StyleSheet,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { LinearGradient } from 'expo-linear-gradient';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import {
  ALL_CATEGORY_ITEMS,
  GENRE_CARD_OPTIONS,
  COUNTRY_CARD_OPTIONS,
  ALL_LANGUAGE_OPTIONS,
  groupAlphabetically,
} from '../../constants/discovery';
import { accountService, FranchiseItem } from '../../services/accountService';
import { getTmdbImageUrl } from '../../utils/tmdbImages';
import { MAX_CONTENT_WIDTH, useResponsiveLayout } from '../../utils/responsive';
import { FranchiseSkeleton } from './BrowseSkeletons';

// Shared Top Bar for Browse screens: symmetric Back + full centered Logo + Search
export function BrowseTopBar({ onTitlePress }: { onTitlePress?: () => void }) {
  return (
    <View style={styles.topBar}>
      <TouchableOpacity
        onPress={() => router.back()}
        style={styles.navIconBtn}
        activeOpacity={0.75}
      >
        <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.centerLogoWrap}
        onPress={onTitlePress || (() => router.replace('/(tabs)' as any))}
        activeOpacity={0.8}
      >
        <Image
          source={require('../../../assets/cineverse_rainbow_logo_transparent_8k.png')}
          style={styles.logoImg}
          contentFit="contain"
        />
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => router.push('/search')}
        style={styles.navIconBtn}
        activeOpacity={0.75}
      >
        <Ionicons name="search" size={19} color="#FFFFFF" />
      </TouchableOpacity>
    </View>
  );
}

// ── 1. Categories Directory (Alphabetical A-Z grouped list, Screenshot 1) ──
export function CategoriesDirectoryView() {
  const [filterText, setFilterText] = useState('');

  const sections = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    const filtered = q
      ? ALL_CATEGORY_ITEMS.filter((it) => it.label.toLowerCase().includes(q))
      : ALL_CATEGORY_ITEMS;
    return groupAlphabetically(filtered, (it) => it.label);
  }, [filterText]);

  const handleOpenCategory = (tag: string, label: string) => {
    router.push({
      pathname: '/browse/[category]',
      params: { category: 'explore', categoryTag: tag, title: label },
    } as any);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <BrowseTopBar />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.pageHeading}>Categories</Text>

        <View style={styles.searchBox}>
          <Ionicons name="search" size={17} color="#6B7280" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search category"
            placeholderTextColor="#6B7280"
            value={filterText}
            onChangeText={setFilterText}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {filterText.length > 0 ? (
            <TouchableOpacity onPress={() => setFilterText('')}>
              <Ionicons name="close-circle" size={17} color="#6B7280" />
            </TouchableOpacity>
          ) : null}
        </View>

        {sections.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>No categories match "{filterText}"</Text>
          </View>
        ) : (
          sections.map((section, sIdx) => (
            <View key={section.letter}>
              <View style={styles.alphaRow}>
                <Text style={styles.alphaLetter}>{section.letter}</Text>
                <View style={styles.alphaCardsCol}>
                  {section.items.map((item) => (
                    <TouchableOpacity
                      key={item.tag}
                      style={styles.alphaCard}
                      onPress={() => handleOpenCategory(item.tag, item.label)}
                      activeOpacity={0.75}
                    >
                      <Text style={styles.alphaCardText}>{item.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              {sIdx < sections.length - 1 ? <View style={styles.alphaDivider} /> : null}
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ── 2. Genres Directory (Full-width atmospheric gradient cards, Screenshot 6) ──
export function GenresDirectoryView() {
  const [filterText, setFilterText] = useState('');

  const items = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return q
      ? GENRE_CARD_OPTIONS.filter((g) => g.label.toLowerCase().includes(q))
      : GENRE_CARD_OPTIONS;
  }, [filterText]);

  const handleOpenGenre = (id: string, label: string) => {
    router.push({
      pathname: '/browse/[category]',
      params: { category: 'explore', genres: id, title: label },
    } as any);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <BrowseTopBar />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.pageHeading}>Genres</Text>

        <View style={styles.searchBox}>
          <Ionicons name="search" size={17} color="#6B7280" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search genre"
            placeholderTextColor="#6B7280"
            value={filterText}
            onChangeText={setFilterText}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {filterText.length > 0 ? (
            <TouchableOpacity onPress={() => setFilterText('')}>
              <Ionicons name="close-circle" size={17} color="#6B7280" />
            </TouchableOpacity>
          ) : null}
        </View>

        {items.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>No genres match "{filterText}"</Text>
          </View>
        ) : (
          <View style={styles.genreList}>
            {items.map((g) => (
              <TouchableOpacity
                key={g.id}
                onPress={() => handleOpenGenre(g.id, g.label)}
                activeOpacity={0.82}
              >
                <LinearGradient
                  colors={g.gradientColors}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 1 }}
                  style={styles.genreCard}
                >
                  <Text style={styles.genreCardTitle}>{g.label}</Text>
                </LinearGradient>
              </TouchableOpacity>
            ))}
          </View>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ── 3. Countries Directory (Responsive flag grid cards) ─────────
export function CountriesDirectoryView() {
  const [filterText, setFilterText] = useState('');
  const { contentWidth, directoryColumns } = useResponsiveLayout();
  const cardWidth = Math.floor(
    (contentWidth - 32 - 12 * (directoryColumns - 1)) / directoryColumns
  );

  const items = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    return q
      ? COUNTRY_CARD_OPTIONS.filter((c) => c.name.toLowerCase().includes(q))
      : COUNTRY_CARD_OPTIONS;
  }, [filterText]);

  const handleOpenCountry = (code: string, name: string) => {
    router.push({
      pathname: '/browse/[category]',
      params: { category: 'explore', country: code, title: name },
    } as any);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <BrowseTopBar />

      <View style={styles.countryHeaderBlock}>
        <Text style={styles.pageHeading}>Countries</Text>
        <View style={[styles.searchBox, { marginBottom: 4 }]}>
          <Ionicons name="search" size={17} color="#6B7280" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search country"
            placeholderTextColor="#6B7280"
            value={filterText}
            onChangeText={setFilterText}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {filterText.length > 0 ? (
            <TouchableOpacity onPress={() => setFilterText('')}>
              <Ionicons name="close-circle" size={17} color="#6B7280" />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {items.length === 0 ? (
        <View style={styles.emptyBox}>
          <Text style={styles.emptyText}>No countries match "{filterText}"</Text>
        </View>
      ) : (
        <FlatList
          key={`countries-cols-${directoryColumns}`}
          data={items}
          numColumns={directoryColumns}
          keyExtractor={(c) => c.code}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.countryGridContent}
          columnWrapperStyle={styles.countryColumnWrap}
          renderItem={({ item }) => (
            <TouchableOpacity
              style={[styles.countryCard, { width: cardWidth }]}
              onPress={() => handleOpenCountry(item.code, item.name)}
              activeOpacity={0.78}
            >
              <View style={styles.countryFlagWrap}>
                <Text style={styles.countryFlag}>{item.flag}</Text>
              </View>
              <Text style={styles.countryName} numberOfLines={1}>
                {item.name}
              </Text>
            </TouchableOpacity>
          )}
        />
      )}
    </SafeAreaView>
  );
}

// ── 4. Languages Directory (Alphabetical A-Z grouped list, Screenshot 8) ──
export function LanguagesDirectoryView() {
  const [filterText, setFilterText] = useState('');

  const sections = useMemo(() => {
    const q = filterText.trim().toLowerCase();
    const filtered = q
      ? ALL_LANGUAGE_OPTIONS.filter((l) => l.label.toLowerCase().includes(q))
      : ALL_LANGUAGE_OPTIONS;
    return groupAlphabetically(filtered, (l) => l.label);
  }, [filterText]);

  const handleOpenLanguage = (code: string, label: string) => {
    router.push({
      pathname: '/browse/[category]',
      params: { category: 'explore', language: code, title: label },
    } as any);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <BrowseTopBar />
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <Text style={styles.pageHeading}>Languages</Text>

        <View style={styles.searchBox}>
          <Ionicons name="search" size={17} color="#6B7280" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search language"
            placeholderTextColor="#6B7280"
            value={filterText}
            onChangeText={setFilterText}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {filterText.length > 0 ? (
            <TouchableOpacity onPress={() => setFilterText('')}>
              <Ionicons name="close-circle" size={17} color="#6B7280" />
            </TouchableOpacity>
          ) : null}
        </View>

        {sections.length === 0 ? (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyText}>No languages match "{filterText}"</Text>
          </View>
        ) : (
          sections.map((section, sIdx) => (
            <View key={section.letter}>
              <View style={styles.alphaRow}>
                <Text style={styles.alphaLetter}>{section.letter}</Text>
                <View style={styles.alphaCardsCol}>
                  {section.items.map((item) => (
                    <TouchableOpacity
                      key={`${item.code}-${item.label}`}
                      style={styles.alphaCard}
                      onPress={() => handleOpenLanguage(item.code, item.label)}
                      activeOpacity={0.75}
                    >
                      <Text style={styles.alphaCardText}>{item.label}</Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              {sIdx < sections.length - 1 ? <View style={styles.alphaDivider} /> : null}
            </View>
          ))
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

// ── 5. Franchise Directory (Full-width 16:9 backdrop cards + TMDB search, Screenshot 10) ──
export function FranchisesDirectoryView() {
  const [query, setQuery] = useState('');
  const [franchises, setFranchises] = useState<FranchiseItem[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  const loadFranchises = async (q: string) => {
    if (abortRef.current) abortRef.current.abort();
    const controller = new AbortController();
    abortRef.current = controller;
    setIsLoading(true);
    setErrorMsg(null);

    try {
      const res = await accountService.getFranchiseDirectory(q, 1, controller.signal);
      setFranchises(Array.isArray(res.results) ? res.results : []);
    } catch (err: any) {
      if (err?.name === 'AbortError') return;
      setErrorMsg(err?.message || 'Could not load franchise collections.');
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const timer = setTimeout(() => {
      loadFranchises(query.trim());
    }, query.trim() ? 350 : 0);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, []);

  const handleOpenFranchise = (item: FranchiseItem) => {
    router.push({
      pathname: '/browse/[category]',
      params: { category: 'explore', franchiseId: String(item.id), title: item.name },
    } as any);
  };

  return (
    <SafeAreaView style={styles.container} edges={['top']}>
      <BrowseTopBar />
      <View style={styles.franchiseHeaderBlock}>
        <Text style={styles.pageHeading}>Franchise</Text>
        <View style={[styles.searchBox, { marginBottom: 4 }]}>
          <Ionicons name="search" size={17} color="#6B7280" style={{ marginRight: 8 }} />
          <TextInput
            style={styles.searchInput}
            placeholder="Search franchise collections"
            placeholderTextColor="#6B7280"
            value={query}
            onChangeText={setQuery}
            autoCapitalize="none"
            autoCorrect={false}
          />
          {query.length > 0 ? (
            <TouchableOpacity onPress={() => setQuery('')}>
              <Ionicons name="close-circle" size={17} color="#6B7280" />
            </TouchableOpacity>
          ) : null}
        </View>
      </View>

      {isLoading ? (
        <FranchiseSkeleton />
      ) : errorMsg ? (
        <View style={styles.centerState}>
          <Ionicons name="cloud-offline-outline" size={44} color="#EF4444" />
          <Text style={styles.stateText}>{errorMsg}</Text>
          <TouchableOpacity
            style={styles.retryBtn}
            onPress={() => loadFranchises(query.trim())}
          >
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      ) : franchises.length === 0 ? (
        <View style={styles.centerState}>
          <Ionicons name="film-outline" size={44} color="#4B5563" />
          <Text style={styles.stateText}>No franchise collections found</Text>
        </View>
      ) : (
        <FlatList
          data={franchises}
          keyExtractor={(item) => String(item.id)}
          contentContainerStyle={styles.franchiseListContent}
          showsVerticalScrollIndicator={false}
          renderItem={({ item }) => {
            const imgUrl = getTmdbImageUrl(item.backdropPath || item.posterPath, 'w780');
            return (
              <TouchableOpacity
                style={styles.franchiseCard}
                onPress={() => handleOpenFranchise(item)}
                activeOpacity={0.82}
              >
                {imgUrl ? (
                  <Image
                    source={{ uri: imgUrl }}
                    style={styles.franchiseBackdrop}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                    transition={150}
                  />
                ) : (
                  <View style={[styles.franchiseBackdrop, styles.backdropFallback]}>
                    <Ionicons name="film-outline" size={34} color="#4B5563" />
                  </View>
                )}
                <Text style={styles.franchiseTitle} numberOfLines={1}>
                  {item.name}
                </Text>
              </TouchableOpacity>
            );
          }}
        />
      )}
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#09090D',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 8,
    backgroundColor: '#000000',
    borderBottomWidth: 1,
    borderBottomColor: '#16161F',
  },
  navIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#13131B',
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#232330',
  },
  centerLogoWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoImg: {
    width: 176,
    height: 42,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 36,
  },
  pageHeading: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    marginBottom: 14,
  },
  searchBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#16161C',
    borderWidth: 1,
    borderColor: '#23232D',
    borderRadius: 24,
    paddingHorizontal: 14,
    height: 44,
    marginBottom: 20,
  },
  searchInput: {
    flex: 1,
    color: '#FFFFFF',
    fontSize: 14,
    paddingVertical: 0,
  },
  emptyBox: {
    paddingVertical: 48,
    alignItems: 'center',
  },
  emptyText: {
    color: '#6B7280',
    fontSize: 14,
  },

  // Alphabetical Grouping (Categories & Languages)
  alphaRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
  },
  alphaLetter: {
    width: 58,
    color: '#FFFFFF',
    fontSize: 34,
    fontWeight: '800',
    lineHeight: 44,
    paddingTop: 4,
  },
  alphaCardsCol: {
    flex: 1,
    gap: 10,
  },
  alphaCard: {
    backgroundColor: '#121217',
    borderWidth: 1,
    borderColor: '#1F1F28',
    borderRadius: 10,
    paddingHorizontal: 16,
    paddingVertical: 15,
  },
  alphaCardText: {
    color: '#F3F4F6',
    fontSize: 14.5,
    fontWeight: '600',
  },
  alphaDivider: {
    height: 1,
    backgroundColor: '#1B1B24',
    marginVertical: 20,
  },

  // Genres Directory
  genreList: {
    gap: 14,
  },
  genreCard: {
    height: 108,
    borderRadius: 14,
    padding: 18,
    borderWidth: 1,
    borderColor: 'rgba(255,255,255,0.06)',
    justifyContent: 'flex-start',
  },
  genreCardTitle: {
    color: '#FFFFFF',
    fontSize: 19,
    fontWeight: '800',
  },

  // Countries Directory
  countryHeaderBlock: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 12,
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
  },
  countryGridContent: {
    paddingHorizontal: 16,
    paddingBottom: 36,
    width: '100%',
    maxWidth: MAX_CONTENT_WIDTH,
    alignSelf: 'center',
  },
  countryColumnWrap: {
    justifyContent: 'flex-start',
    gap: 12,
    marginBottom: 12,
  },
  countryCard: {
    backgroundColor: '#121219',
    borderWidth: 1,
    borderColor: '#20202C',
    borderRadius: 16,
    paddingVertical: 22,
    paddingHorizontal: 12,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  countryFlagWrap: {
    width: 64,
    height: 48,
    borderRadius: 12,
    backgroundColor: 'rgba(255, 255, 255, 0.03)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  countryFlag: {
    fontSize: 38,
  },
  countryName: {
    color: '#F3F4F6',
    fontSize: 14.5,
    fontWeight: '700',
    textAlign: 'center',
  },

  // Franchises Directory
  franchiseHeaderBlock: {
    paddingHorizontal: 16,
    paddingTop: 16,
    paddingBottom: 10,
  },
  franchiseListContent: {
    paddingHorizontal: 16,
    paddingBottom: 32,
    gap: 18,
  },
  franchiseCard: {
    gap: 8,
  },
  franchiseBackdrop: {
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 14,
    backgroundColor: '#14141B',
  },
  backdropFallback: {
    alignItems: 'center',
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: '#22222C',
  },
  franchiseTitle: {
    color: '#F3F4F6',
    fontSize: 15,
    fontWeight: '700',
  },
  centerState: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
    gap: 12,
  },
  stateText: {
    color: '#9CA3AF',
    fontSize: 14,
    textAlign: 'center',
  },
  retryBtn: {
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 18,
    paddingVertical: 9,
    borderRadius: 18,
    marginTop: 4,
  },
  retryBtnText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
});
