import React, { useEffect, useState, useMemo, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  FlatList,
  ScrollView,
  Linking,
  Share,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Image } from 'expo-image';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import {
  accountService,
  PersonDetails,
  PersonCreditItem,
} from '../../src/services/accountService';
import { getTmdbImageUrl } from '../../src/utils/tmdbImages';
import { formatReleaseDate } from '../../src/utils/formatters';
import { PersonDetailSkeleton } from '../../src/components/skeletons/ScreenSkeletons';

type MediaFilter = 'all' | 'movie' | 'tv';
type SortOrder = 'newest' | 'oldest' | 'popular';
type RoleCategory = 'all' | 'acting' | 'directing' | 'writing' | 'production' | 'other';

const PAGE_SIZE = 20;

// Session-level client cache for person details (30 min TTL)
const personDetailsCache = new Map<string, { data: PersonDetails; expiresAt: number }>();

function calculateAge(birthday?: string | null, deathday?: string | null): number | null {
  if (!birthday) return null;
  const birth = new Date(birthday);
  if (isNaN(birth.getTime())) return null;
  const end = deathday ? new Date(deathday) : new Date();
  if (isNaN(end.getTime())) return null;

  let age = end.getFullYear() - birth.getFullYear();
  const m = end.getMonth() - birth.getMonth();
  if (m < 0 || (m === 0 && end.getDate() < birth.getDate())) {
    age--;
  }
  return age >= 0 ? age : null;
}

function getGenderLabel(gender?: number): string | null {
  if (gender === 1) return 'Female';
  if (gender === 2) return 'Male';
  if (gender === 3) return 'Non-binary';
  return null;
}

interface CreditRowProps {
  item: PersonCreditItem;
  onPress: (item: PersonCreditItem) => void;
}

const FilmographyRow = React.memo<CreditRowProps>(({ item, onPress }) => {
  const posterUrl = getTmdbImageUrl(item.posterPath, 'w185');
  const year = item.releaseDate ? item.releaseDate.slice(0, 4) : 'TBA';
  const isTv = item.mediaType === 'tv';
  const roleLabel =
    item.department === 'Acting'
      ? item.character
        ? `as ${item.character}`
        : 'Actor'
      : item.job || item.department || 'Crew';

  return (
    <TouchableOpacity
      style={styles.creditCard}
      onPress={() => onPress(item)}
      activeOpacity={0.75}
    >
      {posterUrl ? (
        <Image
          source={{ uri: posterUrl }}
          style={styles.creditPoster}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={150}
        />
      ) : (
        <View style={[styles.creditPoster, styles.posterPlaceholder]}>
          <Ionicons name="film-outline" size={22} color="#5C5778" />
        </View>
      )}

      <View style={styles.creditInfo}>
        <Text style={styles.creditTitle} numberOfLines={1}>
          {item.title}
        </Text>

        <View style={styles.creditMetaRow}>
          <View style={[styles.mediaTypePill, isTv && styles.mediaTypePillTv]}>
            <Text style={styles.mediaTypePillText}>{isTv ? 'Show' : 'Movie'}</Text>
          </View>
          <Text style={styles.creditYear}>{year}</Text>
          {item.voteAverage && item.voteAverage > 0 ? (
            <View style={styles.ratingInline}>
              <Ionicons name="star" size={11} color="#F59E0B" />
              <Text style={styles.ratingInlineText}>{item.voteAverage.toFixed(1)}</Text>
            </View>
          ) : null}
        </View>

        <Text style={styles.creditRole} numberOfLines={2}>
          {roleLabel}
          {isTv && item.episodeCount && item.episodeCount > 0
            ? ` • ${item.episodeCount} ${item.episodeCount === 1 ? 'episode' : 'episodes'}`
            : ''}
        </Text>
      </View>

      <Ionicons name="chevron-forward" size={18} color="#6B7280" />
    </TouchableOpacity>
  );
});

export default function PersonDetailScreen() {
  const { id } = useLocalSearchParams<{ id?: string }>();
  const personId = String(id || '').trim();

  const [person, setPerson] = useState<PersonDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isBioExpanded, setIsBioExpanded] = useState(false);

  const [mediaFilter, setMediaFilter] = useState<MediaFilter>('all');
  const [sortOrder, setSortOrder] = useState<SortOrder>('newest');
  const [roleCategory, setRoleCategory] = useState<RoleCategory>('all');
  const [visibleCount, setVisibleCount] = useState(PAGE_SIZE);

  const abortRef = useRef<AbortController | null>(null);

  const loadPerson = useCallback(
    async (forceRefresh = false) => {
      if (!personId || isNaN(Number(personId)) || Number(personId) <= 0) {
        setError('Invalid person identifier.');
        setLoading(false);
        return;
      }

      if (!forceRefresh) {
        const cached = personDetailsCache.get(personId);
        if (cached && cached.expiresAt > Date.now()) {
          setPerson(cached.data);
          setError(null);
          setLoading(false);
          return;
        }
      }

      if (abortRef.current) abortRef.current.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      setLoading(true);
      setError(null);

      try {
        const res = await accountService.getPersonDetails(personId, controller.signal);
        if (res.success && res.person) {
          setPerson(res.person);
          personDetailsCache.set(personId, {
            data: res.person,
            expiresAt: Date.now() + 30 * 60 * 1000,
          });
        } else {
          setError('Could not load person details.');
        }
      } catch (err: any) {
        if (err?.name === 'AbortError') return;
        setError(err?.message || 'Failed to load person details.');
      } finally {
        setLoading(false);
      }
    },
    [personId]
  );

  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
    setRoleCategory('all');
    setMediaFilter('all');
    setSortOrder('newest');
    setIsBioExpanded(false);
    loadPerson(false);

    return () => {
      if (abortRef.current) abortRef.current.abort();
    };
  }, [loadPerson]);

  // Reset pagination slice when filter/category/sort changes
  useEffect(() => {
    setVisibleCount(PAGE_SIZE);
  }, [mediaFilter, sortOrder, roleCategory]);

  // Categorize filmography credits dynamically based on actual TMDB data
  const categorizedCredits = useMemo(() => {
    const cast = person?.credits?.cast || [];
    const crew = person?.credits?.crew || [];

    const acting = cast;
    const directing = crew.filter((c) => c.department === 'Directing');
    const writing = crew.filter((c) => c.department === 'Writing');
    const production = crew.filter((c) => c.department === 'Production');
    const other = crew.filter(
      (c) => !['Directing', 'Writing', 'Production'].includes(c.department || '')
    );

    // Combined unique list for "All" tab (keeping distinct role/department entries)
    const all = [...acting, ...crew];

    return { all, acting, directing, writing, production, other };
  }, [person]);

  // Determine which category tabs actually have credits
  const availableRoleTabs = useMemo(() => {
    const tabs: Array<{ key: RoleCategory; label: string; count: number }> = [];
    if (categorizedCredits.all.length > 0) {
      tabs.push({ key: 'all', label: 'All', count: categorizedCredits.all.length });
    }
    if (categorizedCredits.acting.length > 0) {
      tabs.push({ key: 'acting', label: 'Acting', count: categorizedCredits.acting.length });
    }
    if (categorizedCredits.directing.length > 0) {
      tabs.push({ key: 'directing', label: 'Directing', count: categorizedCredits.directing.length });
    }
    if (categorizedCredits.writing.length > 0) {
      tabs.push({ key: 'writing', label: 'Writing', count: categorizedCredits.writing.length });
    }
    if (categorizedCredits.production.length > 0) {
      tabs.push({ key: 'production', label: 'Production', count: categorizedCredits.production.length });
    }
    if (categorizedCredits.other.length > 0) {
      tabs.push({ key: 'other', label: 'Other Crew', count: categorizedCredits.other.length });
    }
    return tabs;
  }, [categorizedCredits]);

  // Distinct role summary string (e.g. "Acting • Directing • Production")
  const knownForRolesSummary = useMemo(() => {
    return availableRoleTabs
      .filter((t) => t.key !== 'all')
      .map((t) => t.label)
      .join(' • ');
  }, [availableRoleTabs]);

  const filteredAndSortedCredits = useMemo(() => {
    const pool = categorizedCredits[roleCategory] || [];
    const mediaFiltered =
      mediaFilter === 'all' ? pool : pool.filter((item) => item.mediaType === mediaFilter);

    const sorted = [...mediaFiltered];
    if (sortOrder === 'newest') {
      sorted.sort((a, b) => {
        if (!a.releaseDate && !b.releaseDate) return (b.popularity || 0) - (a.popularity || 0);
        if (!a.releaseDate) return 1;
        if (!b.releaseDate) return -1;
        return b.releaseDate.localeCompare(a.releaseDate);
      });
    } else if (sortOrder === 'oldest') {
      sorted.sort((a, b) => {
        if (!a.releaseDate && !b.releaseDate) return (b.popularity || 0) - (a.popularity || 0);
        if (!a.releaseDate) return 1;
        if (!b.releaseDate) return -1;
        return a.releaseDate.localeCompare(b.releaseDate);
      });
    } else {
      sorted.sort((a, b) => {
        const scoreA = (a.voteCount || 0) * 0.4 + (a.popularity || 0) * 10;
        const scoreB = (b.voteCount || 0) * 0.4 + (b.popularity || 0) * 10;
        return scoreB - scoreA;
      });
    }

    return sorted;
  }, [categorizedCredits, roleCategory, mediaFilter, sortOrder]);

  const visibleCredits = useMemo(
    () => filteredAndSortedCredits.slice(0, visibleCount),
    [filteredAndSortedCredits, visibleCount]
  );

  const hasMoreCredits = visibleCredits.length < filteredAndSortedCredits.length;

  const handleLoadMoreCredits = useCallback(() => {
    if (hasMoreCredits) {
      setVisibleCount((prev) => prev + PAGE_SIZE);
    }
  }, [hasMoreCredits]);

  const handleOpenMedia = useCallback((item: PersonCreditItem) => {
    router.push(`/media/${item.tmdbId}?type=${item.mediaType || 'movie'}`);
  }, []);

  const handleShare = useCallback(async () => {
    if (!person) return;
    try {
      await Share.share({
        title: person.name,
        message: `Check out ${person.name}'s filmography on Cineverse!`,
      });
    } catch {}
  }, [person]);

  const openExternalUrl = useCallback((url: string) => {
    Linking.openURL(url).catch(() => {});
  }, []);

  if (loading && !person) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconCircle}>
            <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.topBarTitle}>Person Profile</Text>
          <View style={{ width: 38 }} />
        </View>
        <PersonDetailSkeleton />
      </SafeAreaView>
    );
  }

  if (error || !person) {
    return (
      <SafeAreaView style={styles.container}>
        <View style={styles.topBar}>
          <TouchableOpacity onPress={() => router.back()} style={styles.iconCircle}>
            <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
          </TouchableOpacity>
          <Text style={styles.topBarTitle}>Person Profile</Text>
          <View style={{ width: 38 }} />
        </View>
        <View style={styles.centerState}>
          <Ionicons name="alert-circle-outline" size={48} color="#EF4444" />
          <Text style={styles.errorTitle}>Unable to load profile</Text>
          <Text style={styles.errorSub}>{error || 'Person details were not found.'}</Text>
          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => loadPerson(true)}
            activeOpacity={0.8}
          >
            <Ionicons name="refresh" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
            <Text style={styles.retryButtonText}>Retry</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  const profileUrl = getTmdbImageUrl(person.profilePath, 'w342');
  const age = calculateAge(person.birthday, person.deathday);
  const genderLabel = getGenderLabel(person.gender);
  const ext = person.externalIds || {};
  const hasExternalLinks =
    Boolean(ext.imdbId || ext.instagramId || ext.twitterId || person.homepage);

  const renderListHeader = () => (
    <View>
      {/* ── Ambient Header Gradient + Person Hero ── */}
      <LinearGradient
        colors={['#251540', '#0B0B0F']}
        style={styles.heroGradient}
        locations={[0, 1]}
      >
        <View style={styles.heroRow}>
          {profileUrl ? (
            <Image
              source={{ uri: profileUrl }}
              style={styles.profilePhoto}
              contentFit="cover"
              cachePolicy="memory-disk"
              transition={200}
            />
          ) : (
            <View style={[styles.profilePhoto, styles.profilePlaceholder]}>
              <Ionicons name="person" size={44} color="#8E8A9F" />
            </View>
          )}

          <View style={styles.heroInfoCol}>
            <Text style={styles.personName}>{person.name}</Text>

            <View style={styles.deptBadgeRow}>
              <View style={styles.deptBadge}>
                <Text style={styles.deptBadgeText}>
                  {person.knownForDepartment || 'Artist'}
                </Text>
              </View>
              {genderLabel ? (
                <View style={styles.genderBadge}>
                  <Text style={styles.genderBadgeText}>{genderLabel}</Text>
                </View>
              ) : null}
            </View>

            {knownForRolesSummary ? (
              <Text style={styles.rolesSummaryText} numberOfLines={2}>
                {knownForRolesSummary}
              </Text>
            ) : null}

            <View style={styles.metaStatsCol}>
              {person.birthday ? (
                <View style={styles.metaLine}>
                  <Ionicons name="calendar-outline" size={13} color="#A855F7" />
                  <Text style={styles.metaLineText}>
                    Born {formatReleaseDate(person.birthday)}
                    {!person.deathday && age !== null ? ` (${age} yrs)` : ''}
                  </Text>
                </View>
              ) : null}

              {person.deathday ? (
                <View style={styles.metaLine}>
                  <Ionicons name="flower-outline" size={13} color="#9CA3AF" />
                  <Text style={styles.metaLineText}>
                    Died {formatReleaseDate(person.deathday)}
                    {age !== null ? ` (aged ${age})` : ''}
                  </Text>
                </View>
              ) : null}

              {person.placeOfBirth ? (
                <View style={styles.metaLine}>
                  <Ionicons name="location-outline" size={13} color="#A855F7" />
                  <Text style={styles.metaLineText} numberOfLines={2}>
                    {person.placeOfBirth}
                  </Text>
                </View>
              ) : null}
            </View>
          </View>
        </View>
      </LinearGradient>

      {/* ── Biography Section ── */}
      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Biography</Text>
        {person.biography ? (
          <View>
            <Text
              style={styles.bioText}
              numberOfLines={isBioExpanded ? undefined : 4}
            >
              {person.biography}
            </Text>
            {person.biography.length > 220 ? (
              <TouchableOpacity
                onPress={() => setIsBioExpanded((prev) => !prev)}
                style={styles.readMoreBtn}
                activeOpacity={0.7}
              >
                <Text style={styles.readMoreText}>
                  {isBioExpanded ? 'Read Less' : 'Read More'}
                </Text>
              </TouchableOpacity>
            ) : null}
          </View>
        ) : (
          <View style={styles.emptyBox}>
            <Text style={styles.emptyBoxText}>
              No biography available for {person.name} yet.
            </Text>
          </View>
        )}
      </View>

      {/* ── Additional Info (Also Known As & External Links) ── */}
      {(person.alsoKnownAs?.length > 0 || hasExternalLinks) ? (
        <View style={styles.section}>
          {hasExternalLinks ? (
            <View style={styles.externalLinksRow}>
              {ext.imdbId ? (
                <TouchableOpacity
                  style={styles.extPill}
                  onPress={() => openExternalUrl(`https://www.imdb.com/name/${ext.imdbId}`)}
                >
                  <Ionicons name="film-outline" size={14} color="#F59E0B" />
                  <Text style={styles.extPillText}>IMDb</Text>
                </TouchableOpacity>
              ) : null}
              {ext.instagramId ? (
                <TouchableOpacity
                  style={styles.extPill}
                  onPress={() => openExternalUrl(`https://instagram.com/${ext.instagramId}`)}
                >
                  <Ionicons name="logo-instagram" size={14} color="#EC4899" />
                  <Text style={styles.extPillText}>Instagram</Text>
                </TouchableOpacity>
              ) : null}
              {ext.twitterId ? (
                <TouchableOpacity
                  style={styles.extPill}
                  onPress={() => openExternalUrl(`https://x.com/${ext.twitterId}`)}
                >
                  <Ionicons name="logo-twitter" size={14} color="#38BDF8" />
                  <Text style={styles.extPillText}>X / Twitter</Text>
                </TouchableOpacity>
              ) : null}
              {person.homepage ? (
                <TouchableOpacity
                  style={styles.extPill}
                  onPress={() => openExternalUrl(person.homepage!)}
                >
                  <Ionicons name="globe-outline" size={14} color="#A855F7" />
                  <Text style={styles.extPillText}>Website</Text>
                </TouchableOpacity>
              ) : null}
            </View>
          ) : null}

          {person.alsoKnownAs && person.alsoKnownAs.length > 0 ? (
            <View style={{ marginTop: hasExternalLinks ? 12 : 0 }}>
              <Text style={styles.subLabel}>ALSO KNOWN AS</Text>
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                contentContainerStyle={styles.akaRow}
              >
                {person.alsoKnownAs.map((alias, idx) => (
                  <View key={`${alias}:${idx}`} style={styles.akaChip}>
                    <Text style={styles.akaChipText}>{alias}</Text>
                  </View>
                ))}
              </ScrollView>
            </View>
          ) : null}
        </View>
      ) : null}

      {/* ── Known For Highlight Rail ── */}
      {person.knownFor && person.knownFor.length > 0 ? (
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Known For</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.knownForRail}
          >
            {person.knownFor.map((item) => {
              const posterUrl = getTmdbImageUrl(item.posterPath, 'w342');
              const year = item.releaseDate ? item.releaseDate.slice(0, 4) : '';
              return (
                <TouchableOpacity
                  key={`kf:${item.mediaType}:${item.tmdbId}`}
                  style={styles.knownForCard}
                  onPress={() => handleOpenMedia(item)}
                  activeOpacity={0.8}
                >
                  {posterUrl ? (
                    <Image
                      source={{ uri: posterUrl }}
                      style={styles.knownForPoster}
                      contentFit="cover"
                      cachePolicy="memory-disk"
                      transition={150}
                    />
                  ) : (
                    <View style={[styles.knownForPoster, styles.posterPlaceholder]}>
                      <Ionicons name="film-outline" size={26} color="#5C5778" />
                    </View>
                  )}
                  <Text style={styles.knownForTitle} numberOfLines={2}>
                    {item.title}
                  </Text>
                  <Text style={styles.knownForSub} numberOfLines={1}>
                    {item.mediaType === 'tv' ? 'Show' : 'Movie'}
                    {year ? ` • ${year}` : ''}
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        </View>
      ) : null}

      {/* ── Filmography Header, Media Filter, Sort & Department Tabs ── */}
      <View style={styles.filmographyHeader}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionTitle}>
            Filmography ({filteredAndSortedCredits.length})
          </Text>

          {/* Sort Pill Cycle */}
          <View style={styles.sortPillsRow}>
            {(
              [
                { key: 'newest', label: 'Newest' },
                { key: 'oldest', label: 'Oldest' },
                { key: 'popular', label: 'Popular' },
              ] as const
            ).map((opt) => (
              <TouchableOpacity
                key={opt.key}
                style={[styles.sortChip, sortOrder === opt.key && styles.sortChipActive]}
                onPress={() => setSortOrder(opt.key)}
                activeOpacity={0.75}
              >
                <Text
                  style={[
                    styles.sortChipText,
                    sortOrder === opt.key && styles.sortChipTextActive,
                  ]}
                >
                  {opt.label}
                </Text>
              </TouchableOpacity>
            ))}
          </View>
        </View>

        {/* Media Type Filter: All | Movies | TV Shows */}
        <View style={styles.mediaFilterRow}>
          {(
            [
              { key: 'all', label: 'All' },
              { key: 'movie', label: 'Movies' },
              { key: 'tv', label: 'TV Shows' },
            ] as const
          ).map((opt) => (
            <TouchableOpacity
              key={opt.key}
              style={[
                styles.mediaFilterBtn,
                mediaFilter === opt.key && styles.mediaFilterBtnActive,
              ]}
              onPress={() => setMediaFilter(opt.key)}
              activeOpacity={0.75}
            >
              <Text
                style={[
                  styles.mediaFilterBtnText,
                  mediaFilter === opt.key && styles.mediaFilterBtnTextActive,
                ]}
              >
                {opt.label}
              </Text>
            </TouchableOpacity>
          ))}
        </View>

        {/* Dynamic Role Category Tabs (only non-empty categories) */}
        {availableRoleTabs.length > 0 ? (
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={styles.roleTabsContainer}
          >
            {availableRoleTabs.map((tab) => {
              const active = roleCategory === tab.key;
              return (
                <TouchableOpacity
                  key={tab.key}
                  style={[styles.roleTab, active && styles.roleTabActive]}
                  onPress={() => setRoleCategory(tab.key)}
                  activeOpacity={0.75}
                >
                  <Text style={[styles.roleTabText, active && styles.roleTabTextActive]}>
                    {tab.label} ({tab.count})
                  </Text>
                </TouchableOpacity>
              );
            })}
          </ScrollView>
        ) : null}
      </View>
    </View>
  );

  const renderFooter = () => {
    if (hasMoreCredits) {
      return (
        <TouchableOpacity
          style={styles.loadMoreBtn}
          onPress={handleLoadMoreCredits}
          activeOpacity={0.8}
        >
          <Text style={styles.loadMoreBtnText}>
            Load More ({filteredAndSortedCredits.length - visibleCredits.length} remaining)
          </Text>
        </TouchableOpacity>
      );
    }
    if (filteredAndSortedCredits.length > 0) {
      return <View style={{ height: 36 }} />;
    }
    return null;
  };

  const renderEmptyCredits = () => (
    <View style={styles.emptyCreditsBox}>
      <Ionicons name="film-outline" size={38} color="#4B5563" />
      <Text style={styles.emptyCreditsTitle}>No filmography credits found</Text>
      <Text style={styles.emptyCreditsSub}>
        Try changing the Movies / TV Shows or role filter above.
      </Text>
    </View>
  );

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Sticky Top Header */}
      <View style={styles.topBar}>
        <TouchableOpacity onPress={() => router.back()} style={styles.iconCircle}>
          <Ionicons name="chevron-back" size={22} color="#FFFFFF" />
        </TouchableOpacity>
        <Text style={styles.topBarTitle} numberOfLines={1}>
          {person.name}
        </Text>
        <TouchableOpacity onPress={handleShare} style={styles.iconCircle}>
          <Ionicons name="share-outline" size={19} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      <FlatList
        data={visibleCredits}
        keyExtractor={(item, idx) =>
          `${item.mediaType}:${item.tmdbId}:${item.department}:${item.job}:${idx}`
        }
        renderItem={({ item }) => <FilmographyRow item={item} onPress={handleOpenMedia} />}
        ListHeaderComponent={renderListHeader}
        ListEmptyComponent={renderEmptyCredits}
        ListFooterComponent={renderFooter}
        onEndReached={handleLoadMoreCredits}
        onEndReachedThreshold={0.4}
        contentContainerStyle={styles.listContent}
        initialNumToRender={10}
        maxToRenderPerBatch={10}
        windowSize={6}
        removeClippedSubviews
      />
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0B0B0F',
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#181822',
    backgroundColor: '#0B0B0F',
  },
  iconCircle: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#171526',
    borderWidth: 1,
    borderColor: '#28243E',
    justifyContent: 'center',
    alignItems: 'center',
  },
  topBarTitle: {
    flex: 1,
    textAlign: 'center',
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '700',
    marginHorizontal: 12,
  },
  centerState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: 28,
  },
  loadingText: {
    color: '#9CA3AF',
    fontSize: 14,
    marginTop: 12,
  },
  errorTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
    marginTop: 12,
  },
  errorSub: {
    color: '#9CA3AF',
    fontSize: 13,
    textAlign: 'center',
    marginTop: 6,
  },
  retryButton: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 20,
    marginTop: 18,
  },
  retryButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  listContent: {
    paddingBottom: 24,
  },

  // Hero
  heroGradient: {
    paddingHorizontal: 16,
    paddingTop: 18,
    paddingBottom: 20,
  },
  heroRow: {
    flexDirection: 'row',
    gap: 16,
  },
  profilePhoto: {
    width: 118,
    height: 164,
    borderRadius: 14,
    backgroundColor: '#191729',
    borderWidth: 1,
    borderColor: '#2D2945',
  },
  profilePlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  heroInfoCol: {
    flex: 1,
    justifyContent: 'center',
  },
  personName: {
    color: '#FFFFFF',
    fontSize: 22,
    fontWeight: '800',
    lineHeight: 27,
  },
  deptBadgeRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 8,
  },
  deptBadge: {
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
  },
  deptBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
  },
  genderBadge: {
    backgroundColor: '#1D1B2C',
    borderWidth: 1,
    borderColor: '#312C4A',
    paddingHorizontal: 9,
    paddingVertical: 3,
    borderRadius: 6,
  },
  genderBadgeText: {
    color: '#D1D5DB',
    fontSize: 11,
    fontWeight: '600',
  },
  rolesSummaryText: {
    color: '#C4B5FD',
    fontSize: 12,
    fontWeight: '600',
    marginTop: 8,
    lineHeight: 17,
  },
  metaStatsCol: {
    marginTop: 10,
    gap: 5,
  },
  metaLine: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 6,
  },
  metaLineText: {
    flex: 1,
    color: '#9CA3AF',
    fontSize: 12,
    lineHeight: 16,
  },

  // Sections
  section: {
    paddingHorizontal: 16,
    marginTop: 18,
  },
  sectionTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '800',
    marginBottom: 10,
  },
  bioText: {
    color: '#D1D5DB',
    fontSize: 13.5,
    lineHeight: 20,
  },
  readMoreBtn: {
    marginTop: 6,
    alignSelf: 'flex-start',
  },
  readMoreText: {
    color: '#A855F7',
    fontSize: 13,
    fontWeight: '700',
  },
  emptyBox: {
    backgroundColor: '#13131A',
    borderRadius: 12,
    padding: 14,
    borderWidth: 1,
    borderColor: '#1F1F29',
  },
  emptyBoxText: {
    color: '#6B7280',
    fontSize: 13,
    fontStyle: 'italic',
  },

  // External & AKA
  externalLinksRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  extPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: '#161423',
    borderWidth: 1,
    borderColor: '#2B2642',
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
  },
  extPillText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '600',
  },
  subLabel: {
    color: '#777788',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.8,
    marginBottom: 8,
  },
  akaRow: {
    gap: 8,
  },
  akaChip: {
    backgroundColor: '#14141C',
    borderWidth: 1,
    borderColor: '#232332',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 12,
  },
  akaChipText: {
    color: '#9CA3AF',
    fontSize: 11.5,
  },

  // Known For Rail
  knownForRail: {
    gap: 12,
    paddingRight: 8,
  },
  knownForCard: {
    width: 116,
  },
  knownForPoster: {
    width: 116,
    height: 172,
    borderRadius: 12,
    backgroundColor: '#161324',
  },
  posterPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#161324',
  },
  knownForTitle: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
    marginTop: 7,
    lineHeight: 16,
  },
  knownForSub: {
    color: '#9CA3AF',
    fontSize: 11,
    marginTop: 2,
  },

  // Filmography Controls
  filmographyHeader: {
    paddingHorizontal: 16,
    marginTop: 24,
    marginBottom: 10,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sortPillsRow: {
    flexDirection: 'row',
    gap: 6,
    marginBottom: 10,
  },
  sortChip: {
    paddingHorizontal: 9,
    paddingVertical: 4,
    borderRadius: 10,
    backgroundColor: '#15151E',
    borderWidth: 1,
    borderColor: '#252534',
  },
  sortChipActive: {
    backgroundColor: 'rgba(139, 92, 246, 0.2)',
    borderColor: '#8B5CF6',
  },
  sortChipText: {
    color: '#8E8A9F',
    fontSize: 11,
    fontWeight: '600',
  },
  sortChipTextActive: {
    color: '#FFFFFF',
  },
  mediaFilterRow: {
    flexDirection: 'row',
    gap: 8,
    marginTop: 4,
    marginBottom: 12,
  },
  mediaFilterBtn: {
    flex: 1,
    paddingVertical: 8,
    borderRadius: 10,
    backgroundColor: '#14141D',
    borderWidth: 1,
    borderColor: '#242432',
    alignItems: 'center',
  },
  mediaFilterBtnActive: {
    backgroundColor: '#8B5CF6',
    borderColor: '#8B5CF6',
  },
  mediaFilterBtnText: {
    color: '#9CA3AF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  mediaFilterBtnTextActive: {
    color: '#FFFFFF',
  },
  roleTabsContainer: {
    gap: 8,
    paddingBottom: 6,
  },
  roleTab: {
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 18,
    backgroundColor: '#151324',
    borderWidth: 1,
    borderColor: '#26223D',
  },
  roleTabActive: {
    backgroundColor: 'rgba(168, 85, 247, 0.18)',
    borderColor: '#A855F7',
  },
  roleTabText: {
    color: '#9CA3AF',
    fontSize: 12,
    fontWeight: '600',
  },
  roleTabTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },

  // Filmography Item Row
  creditCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#13131A',
    marginHorizontal: 16,
    marginBottom: 10,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#1F1F29',
  },
  creditPoster: {
    width: 56,
    height: 84,
    borderRadius: 8,
    backgroundColor: '#1C192E',
  },
  creditInfo: {
    flex: 1,
    marginLeft: 12,
    marginRight: 8,
  },
  creditTitle: {
    color: '#FFFFFF',
    fontSize: 14.5,
    fontWeight: '700',
  },
  creditMetaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginTop: 5,
  },
  mediaTypePill: {
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 6,
    paddingVertical: 1.5,
    borderRadius: 4,
  },
  mediaTypePillTv: {
    backgroundColor: '#3B82F6',
  },
  mediaTypePillText: {
    color: '#FFFFFF',
    fontSize: 10,
    fontWeight: '700',
    textTransform: 'uppercase',
  },
  creditYear: {
    color: '#9CA3AF',
    fontSize: 12,
    fontWeight: '600',
  },
  ratingInline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  ratingInlineText: {
    color: '#F59E0B',
    fontSize: 11.5,
    fontWeight: '700',
  },
  creditRole: {
    color: '#C4B5FD',
    fontSize: 12,
    marginTop: 5,
    lineHeight: 16,
  },

  // Empty & Footer
  emptyCreditsBox: {
    alignItems: 'center',
    paddingVertical: 40,
    paddingHorizontal: 24,
  },
  emptyCreditsTitle: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
    marginTop: 10,
  },
  emptyCreditsSub: {
    color: '#888899',
    fontSize: 12.5,
    marginTop: 4,
    textAlign: 'center',
  },
  loadMoreBtn: {
    marginHorizontal: 16,
    marginTop: 8,
    marginBottom: 20,
    backgroundColor: '#19162B',
    borderWidth: 1,
    borderColor: '#382F5E',
    paddingVertical: 12,
    borderRadius: 12,
    alignItems: 'center',
  },
  loadMoreBtnText: {
    color: '#C4B5FD',
    fontSize: 13,
    fontWeight: '700',
  },
});
