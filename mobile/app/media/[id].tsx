import React, { useEffect, useState, useMemo, useRef, useCallback } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  ActivityIndicator,
  Linking,
  TextInput,
  Share,
  Modal,
  KeyboardAvoidingView,
  Platform,
  Alert,
} from 'react-native';
import { Image } from 'expo-image';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router, useLocalSearchParams } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import Svg, { Path } from 'react-native-svg';
import { api } from '../../src/api/client';
import { storage } from '../../src/utils/storage';
import { getTmdbImageUrl } from '../../src/utils/tmdbImages';
import { DEVICE_PROFILE } from '../../src/utils/deviceTier';
import { MAX_CONTENT_WIDTH, useResponsiveLayout } from '../../src/utils/responsive';
import { User } from '../../src/types/auth';
import { useUserActivity } from '../../src/context/UserActivityContext';
import { UserAvatar } from '../../src/components/common/UserAvatar';
import { MediaDetailSkeleton } from '../../src/components/skeletons/ScreenSkeletons';
import {
  formatInterestedCount,
  formatReleaseDate,
  formatRuntime,
  isUpcoming,
} from '../../src/utils/formatters';

interface BookingProvider {
  name: string;
  url: string;
  logo?: string | null;
}

interface WatchProvider {
  providerId: number;
  providerName: string;
  logoPath?: string | null;
  type?: string;
  url?: string | null;
}

interface SeasonItem {
  id: number;
  name: string;
  seasonNumber: number;
  episodeCount: number;
  airDate?: string | null;
  airYear?: number | null;
  posterPath?: string | null;
  overview?: string;
  voteAverage?: number;
}

interface CreatedByItem {
  id?: number;
  name: string;
  profilePath?: string | null;
}

interface CrewMember {
  id?: number;
  name: string;
  job: string;
  profilePath?: string | null;
}

interface CastMember {
  id: number;
  name: string;
  character: string;
  profilePath?: string | null;
}

interface ProductionCompany {
  id?: number;
  name: string;
  logoPath?: string | null;
}

interface UserCollection {
  _id: string;
  title: string;
  description?: string;
  coverImageUrl?: string | null;
  visibility: 'public' | 'private';
  itemCount: number;
  likesCount: number;
  owner?: {
    _id?: string;
    username: string;
    fullName?: string;
    picture?: string | null;
  };
  items?: Array<{ tmdbId: number; mediaType: string }>;
}

interface MovieDetails {
  tmdbId: number;
  mediaType?: 'movie' | 'tv';
  imdbId?: string;
  title: string;
  overview: string;
  posterPath?: string;
  backdropPath?: string;
  releaseDate?: string;
  runtime?: number;
  genres: string[];
  director?: { id?: number | null; name: string; profilePath?: string | null };
  crew?: CrewMember[];
  country?: string;
  language?: string;
  ageRating?: string;
  tags?: string[];
  productionCompanies?: (string | ProductionCompany)[];
  inTheaters?: boolean;
  ticketUrl?: string;
  bookingProviders?: BookingProvider[];
  voteAverage: number;
  voteCount: number;
  trailerKey?: string | null;
  cast: CastMember[];
  // TV Series specific fields
  seasons?: SeasonItem[];
  numberOfSeasons?: number;
  createdBy?: CreatedByItem[];
  networks?: Array<{ id?: number; name: string; logoPath?: string | null }>;
  watchProviders?: WatchProvider[];
}

interface ReviewItem {
  _id: string;
  user: {
    _id?: string;
    fullName?: string;
    username: string;
    picture?: string | null;
  };
  seasonNumber?: number | null;
  verdict: 'perfection' | 'go_for_it' | 'timepass' | 'skip';
  content: string;
  likes: any[];
  commentsCount: number;
  isSpoiler?: boolean;
  createdAt: string | Date;
}

interface MeterStats {
  score: number;
  dominantCategory?: 'perfection' | 'go_for_it' | 'timepass' | 'skip';
  totalVotes: number;
  positiveVotes: number;
  breakdown: {
    perfection: { percentage: number; count: number };
    go_for_it: { percentage: number; count: number };
    timepass: { percentage: number; count: number };
    skip: { percentage: number; count: number };
  };
}

function formatRelativeTime(dateInput: string | Date | undefined): string {
  if (!dateInput) return '';
  const now = Date.now();
  const date = new Date(dateInput).getTime();
  const diffSec = Math.floor((now - date) / 1000);

  if (diffSec < 60) return 'Just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHour = Math.floor(diffMin / 60);
  if (diffHour < 24) return `${diffHour}h ago`;
  const diffDay = Math.floor(diffHour / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  const diffWeek = Math.floor(diffDay / 7);
  if (diffWeek < 5) return `${diffWeek}w ago`;
  return new Date(dateInput).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

function getReleaseCountdown(dateStr?: string): string | null {
  if (!dateStr) return null;
  const target = new Date(dateStr).getTime();
  if (isNaN(target)) return null;
  const now = Date.now();
  const diffDays = Math.ceil((target - now) / (1000 * 60 * 60 * 24));
  if (diffDays <= 0) return null;
  if (diffDays === 1) return 'Releases tomorrow';
  if (diffDays < 30) return `Releases in ${diffDays} days`;
  const months = Math.round(diffDays / 30);
  if (months === 1) return 'Releases in 1 month';
  return `Releases in ${months} months`;
}

const INITIAL_REVIEWS_CAP = 15;

interface PersonAvatarCardProps {
  id?: number;
  name: string;
  role: string;
  profilePath?: string | null;
  isCrew?: boolean;
  recyclingKey: string;
  onPress: (personId: number) => void;
}

const PersonAvatarCard = React.memo(function PersonAvatarCard({
  id,
  name,
  role,
  profilePath,
  isCrew,
  recyclingKey,
  onPress,
}: PersonAvatarCardProps) {
  const profileUri = getTmdbImageUrl(profilePath);
  return (
    <TouchableOpacity
      style={styles.personCard}
      onPress={() => id && onPress(id)}
      activeOpacity={0.75}
      disabled={!id}
    >
      {profileUri ? (
        <Image
          source={{ uri: profileUri }}
          style={styles.circleAvatar}
          contentFit="cover"
          cachePolicy="memory-disk"
          transition={150}
          recyclingKey={recyclingKey}
        />
      ) : (
        <View style={[styles.circleAvatar, styles.avatarPlaceholder]}>
          <Ionicons name="person-outline" size={30} color="#8E8A9F" />
        </View>
      )}
      <Text style={styles.personName} numberOfLines={1}>{name}</Text>
      <Text style={isCrew ? styles.crewRoleText : styles.personRole} numberOfLines={1}>
        {role}
      </Text>
    </TouchableOpacity>
  );
});

interface WatchProviderBadgeProps {
  provider: WatchProvider;
  recyclingKey: string;
}

const WatchProviderBadge = React.memo(function WatchProviderBadge({
  provider,
  recyclingKey,
}: WatchProviderBadgeProps) {
  let typeLabel = 'Stream Now';
  if (provider.type === 'ads') typeLabel = 'Free with Ads';
  else if (provider.type === 'free') typeLabel = 'Free Stream';
  else if (provider.type === 'rent') typeLabel = 'Rent';
  else if (provider.type === 'buy') typeLabel = 'Buy';

  const logoUri = getTmdbImageUrl(provider.logoPath, 'w185');

  return (
    <TouchableOpacity
      style={styles.watchProviderCard}
      onPress={() => {
        if (provider.url) Linking.openURL(provider.url).catch(() => {});
      }}
      activeOpacity={0.85}
    >
      {logoUri ? (
        <Image
          source={{ uri: logoUri }}
          style={styles.providerLogoImg}
          contentFit="contain"
          cachePolicy="memory-disk"
          transition={150}
          recyclingKey={recyclingKey}
        />
      ) : (
        <View style={styles.providerLogoPlaceholder}>
          <Ionicons name="tv-outline" size={18} color="#FFFFFF" />
        </View>
      )}
      <View style={styles.providerInfoCol}>
        <Text style={styles.providerNameText} numberOfLines={1}>{provider.providerName}</Text>
        <Text style={styles.providerTypeSub}>{typeLabel}</Text>
      </View>
      <Ionicons
        name="arrow-forward-outline"
        size={16}
        color="#A8A2BF"
        style={{ transform: [{ rotate: '-45deg' }] }}
      />
    </TouchableOpacity>
  );
});

interface ReviewCardItemProps {
  rev: ReviewItem;
  isExpanded: boolean;
  isSpoilerVisible: boolean;
  isLiked: boolean;
  likeCount: number;
  onUnmaskSpoiler: (reviewId: string) => void;
  onExpandReview: (reviewId: string) => void;
  onLikeReview: (reviewId: string) => void;
  onOpenComments: (rev: ReviewItem) => void;
}

const ReviewCardItem = React.memo(function ReviewCardItem({
  rev,
  isExpanded,
  isSpoilerVisible,
  isLiked,
  likeCount,
  onUnmaskSpoiler,
  onExpandReview,
  onLikeReview,
  onOpenComments,
}: ReviewCardItemProps) {
  let badgeColor = '#10B981';
  let badgeLabel = 'Go For It';
  let badgeTextColor = '#07050E';

  if (rev.verdict === 'perfection') {
    badgeColor = '#A855F7';
    badgeLabel = 'Perfection';
    badgeTextColor = '#FFFFFF';
  } else if (rev.verdict === 'timepass') {
    badgeColor = '#FBBF24';
    badgeLabel = 'Timepass';
    badgeTextColor = '#07050E';
  } else if (rev.verdict === 'skip') {
    badgeColor = '#FF4D6D';
    badgeLabel = 'Skip';
    badgeTextColor = '#FFFFFF';
  }

  return (
    <View style={styles.userReviewItem}>
      {/* Header */}
      <View style={styles.rowBetween}>
        <View style={styles.reviewUserLeft}>
          <UserAvatar
            uri={rev.user?.picture}
            name={rev.user?.fullName}
            username={rev.user?.username}
            size={36}
          />
          <View style={{ marginLeft: 10 }}>
            <Text style={styles.reviewAuthorName}>{rev.user.username}</Text>
            <Text style={styles.reviewTimeAgo}>{formatRelativeTime(rev.createdAt)}</Text>
          </View>
        </View>

        <View style={[styles.verdictBadgeSmall, { backgroundColor: badgeColor }]}>
          <Text style={[styles.verdictBadgeSmallText, { color: badgeTextColor }]}>{badgeLabel}</Text>
        </View>
      </View>

      {/* Content */}
      {rev.isSpoiler && !isSpoilerVisible ? (
        <View style={styles.spoilerBox}>
          <Text style={styles.spoilerHiddenText}>This review contains spoilers.</Text>
          <TouchableOpacity
            style={styles.showSpoilerPill}
            onPress={() => onUnmaskSpoiler(rev._id)}
          >
            <Text style={styles.showSpoilerPillText}>Show Spoilers</Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.reviewBodyContainer}>
          <Text
            style={styles.reviewBodyText}
            numberOfLines={isExpanded ? undefined : 3}
          >
            {rev.content}
          </Text>
          {rev.content.length > 120 && !isExpanded ? (
            <TouchableOpacity onPress={() => onExpandReview(rev._id)}>
              <Text style={styles.moreExpanderText}>... more</Text>
            </TouchableOpacity>
          ) : null}
        </View>
      )}

      {/* Footer Actions */}
      <View style={styles.reviewActionFooter}>
        <TouchableOpacity
          style={styles.actionCountItem}
          onPress={() => onLikeReview(rev._id)}
          activeOpacity={0.7}
        >
          <Ionicons
            name={isLiked ? 'heart' : 'heart-outline'}
            size={18}
            color={isLiked ? '#FF4D6D' : '#D1D5DB'}
          />
          <Text style={styles.actionCountText}>{likeCount}</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.actionCountItem}
          onPress={() => onOpenComments(rev)}
          activeOpacity={0.7}
        >
          <Ionicons name="chatbubble-outline" size={17} color="#D1D5DB" />
          <Text style={styles.actionCountText}>{rev.commentsCount || 0}</Text>
        </TouchableOpacity>
      </View>
    </View>
  );
});

export default function MediaDetailScreen() {
  const params = useLocalSearchParams<{
    id?: string;
    tmdbId?: string;
    type?: string;
  }>();

  // Resolve valid numeric TMDB ID from either query param or path param
  const resolvedMediaMeta = useMemo(() => {
    if (params.tmdbId && !isNaN(Number(params.tmdbId))) {
      return { tmdbId: Number(params.tmdbId), type: params.type || 'movie' };
    }
    if (params.id && !isNaN(Number(params.id))) {
      return { tmdbId: Number(params.id), type: params.type || 'movie' };
    }
    return { tmdbId: null, type: params.type || 'movie' };
  }, [params.tmdbId, params.id, params.type]);

  const effectiveTmdbId = resolvedMediaMeta.tmdbId;
  const type = resolvedMediaMeta.type;

  const insets = useSafeAreaInsets();
  const { width, isTablet, isDesktop } = useResponsiveLayout();
  const detailMaxWidth = Math.min(width, 1080);
  const backdropHeight = isTablet
    ? Math.min(440, Math.round(detailMaxWidth * 0.44))
    : Math.max(250, Math.round(width * 0.62));
  const [movie, setMovie] = useState<MovieDetails | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // User Activity Global Synchronization
  const {
    loadMediaStatus,
    mediaStatuses,
    addToWatchlist,
    removeFromWatchlist,
    markAsWatched,
    removeFromWatched,
    toggleInterest,
    myCollections,
    fetchCollections,
    toggleItemInCollection,
    createCollection,
  } = useUserActivity();

  const activeMediaType = movie?.mediaType || type || 'movie';
  const mediaKey = `${effectiveTmdbId}:${activeMediaType}`;
  const currentStatus = mediaStatuses[mediaKey];

  const isWatchlist = currentStatus?.isWatchlisted ?? false;
  const isWatched = currentStatus?.isWatched ?? false;
  const isInterested = currentStatus?.isInterested ?? false;
  const interestedCount = currentStatus?.interestedCount ?? 0;

  const isItemInAnyCollection = useMemo(() => {
    return myCollections.some((c) =>
      c.items?.some(
        (it) => it.tmdbId === effectiveTmdbId && it.mediaType === (movie?.mediaType || type || 'movie')
      )
    );
  }, [myCollections, effectiveTmdbId, movie?.mediaType, type]);

  // Upcoming Screen States (Real Community Records)
  const [publicCollections, setPublicCollections] = useState<UserCollection[]>([]);
  const [isCollectionModalVisible, setIsCollectionModalVisible] = useState(false);
  const [newCollectionTitle, setNewCollectionTitle] = useState('');
  const [isCreatingCollection, setIsCreatingCollection] = useState(false);
  const [isOverviewExpanded, setIsOverviewExpanded] = useState(false);

  // Reviews & Genuine Meter State (Initialized strictly to 0)
  const [meter, setMeter] = useState<MeterStats>({
    score: 0,
    dominantCategory: 'go_for_it',
    totalVotes: 0,
    positiveVotes: 0,
    breakdown: {
      perfection: { percentage: 0, count: 0 },
      go_for_it: { percentage: 0, count: 0 },
      timepass: { percentage: 0, count: 0 },
      skip: { percentage: 0, count: 0 },
    },
  });
  const [reviews, setReviews] = useState<ReviewItem[]>([]);
  const [visibleReviewCount, setVisibleReviewCount] = useState(INITIAL_REVIEWS_CAP);
  const [expandedReviews, setExpandedReviews] = useState<Record<string, boolean>>({});
  const [unmaskedSpoilers, setUnmaskedSpoilers] = useState<Record<string, boolean>>({});
  const [likedReviews, setLikedReviews] = useState<Record<string, boolean>>({});

  const mediaStatusesRef = useRef(mediaStatuses);
  mediaStatusesRef.current = mediaStatuses;
  const reviewsRef = useRef(reviews);
  reviewsRef.current = reviews;
  const likedReviewsRef = useRef(likedReviews);
  likedReviewsRef.current = likedReviews;

  // Interactive Comments Modal State
  const [selectedReviewForComments, setSelectedReviewForComments] = useState<ReviewItem | null>(null);
  const [reviewComments, setReviewComments] = useState<any[]>([]);
  const [isLoadingComments, setIsLoadingComments] = useState(false);
  const [commentInputText, setCommentInputText] = useState('');
  const [isPostingComment, setIsPostingComment] = useState(false);
  const [replyingToComment, setReplyingToComment] = useState<{ id: string; username: string } | null>(null);

  // Current Logged-in User
  const [currentUser, setCurrentUser] = useState<User | null>(null);

  // Review Form State
  const [selectedVerdict, setSelectedVerdict] = useState<'skip' | 'timepass' | 'go_for_it' | 'perfection'>('go_for_it');
  const [reviewInput, setReviewInput] = useState('');
  const [existingReviewId, setExistingReviewId] = useState<string | null>(null);
  const [isSubmittingReview, setIsSubmittingReview] = useState(false);

  // Filter State
  const [sortBy, setSortBy] = useState<'liked' | 'recent'>('liked');
  const [showSpoilersGlobal, setShowSpoilersGlobal] = useState(false);
  const [followingOnly, setFollowingOnly] = useState(false);

  // TV Series Seasons & Online Watch State
  const [selectedSeasonNumber, setSelectedSeasonNumber] = useState<number>(1);
  const [seasonSort, setSeasonSort] = useState<'sequence' | 'newest' | 'oldest'>('sequence');
  const [isSeasonSortDropdownOpen, setIsSeasonSortDropdownOpen] = useState(false);
  const [seasonsSummary, setSeasonsSummary] = useState<Record<number, { reviewCount: number; dominantSentiment?: string | null }>>({});
  const [seasonCast, setSeasonCast] = useState<CastMember[]>([]);
  const [seasonCrew, setSeasonCrew] = useState<CrewMember[]>([]);
  const [isLoadingSeasonData, setIsLoadingSeasonData] = useState(false);

  const seasonScrollRef = useRef<any>(null);
  const [seasonScrollX, setSeasonScrollX] = useState(0);
  const [seasonMaxScroll, setSeasonMaxScroll] = useState(0);

  const isTvSeries = useMemo(() => {
    return (movie?.mediaType === 'tv' || type === 'tv');
  }, [movie?.mediaType, type]);

  const scrollSeason = (direction: 'left' | 'right') => {
    const delta = direction === 'left' ? -200 : 200;
    seasonScrollRef.current?.scrollTo({
      x: Math.max(0, seasonScrollX + delta),
      animated: true,
    });
  };

  const sortedSeasons = useMemo(() => {
    if (!movie?.seasons || movie.seasons.length === 0) return [];
    const list = [...movie.seasons];
    if (seasonSort === 'newest') {
      list.sort((a, b) => b.seasonNumber - a.seasonNumber);
    } else if (seasonSort === 'oldest') {
      list.sort((a, b) => (new Date(a.airDate || '').getTime() || a.seasonNumber) - (new Date(b.airDate || '').getTime() || b.seasonNumber));
    } else {
      list.sort((a, b) => a.seasonNumber - b.seasonNumber);
    }
    return list;
  }, [movie?.seasons, seasonSort]);

  // Horizontal Scroll Controls
  const castScrollRef = useRef<any>(null);
  const [castScrollX, setCastScrollX] = useState(0);
  const [castMaxScroll, setCastMaxScroll] = useState(0);

  const crewScrollRef = useRef<any>(null);
  const [crewScrollX, setCrewScrollX] = useState(0);
  const [crewMaxScroll, setCrewMaxScroll] = useState(0);

  const scrollCast = (direction: 'left' | 'right') => {
    const delta = direction === 'left' ? -220 : 220;
    castScrollRef.current?.scrollTo({
      x: Math.max(0, castScrollX + delta),
      animated: true,
    });
  };

  const scrollCrew = (direction: 'left' | 'right') => {
    const delta = direction === 'left' ? -220 : 220;
    crewScrollRef.current?.scrollTo({
      x: Math.max(0, crewScrollX + delta),
      animated: true,
    });
  };

  // Fetch Current Logged-In User
  useEffect(() => {
    storage.getUser().then((u) => {
      if (u) setCurrentUser(u);
    }).catch(() => {});
  }, []);

  // Fetch Movie / TV Details, Reviews, Meter Stats & Season Credits
  useEffect(() => {
    let isMounted = true;

    async function loadData() {
      if (!effectiveTmdbId) {
        setLoading(false);
        return;
      }

      const queryType = type || 'movie';

      try {
        setLoading(true);
        setError(null);
        setVisibleReviewCount(INITIAL_REVIEWS_CAP);

        const defaultSeason = 1;
        const cachedStatus = mediaStatusesRef.current[`${effectiveTmdbId}:${queryType}`];
        const hasCachedStatus = Boolean(cachedStatus && cachedStatus.interestedCount !== undefined);

        const reviewUrl = queryType === 'tv'
          ? `/social/reviews/movie/${effectiveTmdbId}?type=tv&season=${defaultSeason}`
          : `/social/reviews/movie/${effectiveTmdbId}?type=${queryType}`;

        if (myCollections.length === 0) {
          fetchCollections();
        }

        const [
          movieSettled,
          _statusSettled,
          collectionsSettled,
          reviewsSettled,
          seasonCreditsSettled,
          userSettled,
        ] = await Promise.allSettled([
          api.get<{ success: boolean; movie: MovieDetails }>(
            `/movies/${effectiveTmdbId}?type=${queryType}`
          ),
          hasCachedStatus
            ? Promise.resolve(cachedStatus)
            : loadMediaStatus(effectiveTmdbId, queryType),
          api.get<{ success: boolean; collections: UserCollection[] }>(
            `/social/collections/media/${effectiveTmdbId}?type=${queryType}`
          ),
          api.get<{
            success: boolean;
            meter: MeterStats;
            reviews: ReviewItem[];
            seasonsSummary?: Record<number, { reviewCount: number; dominantSentiment?: string | null }>;
          }>(reviewUrl),
          queryType === 'tv'
            ? api.get<{ success: boolean; cast: CastMember[]; crew: CrewMember[] }>(
                `/movies/${effectiveTmdbId}/season/${defaultSeason}/credits`
              )
            : Promise.resolve(null),
          storage.getUser(),
        ]);

        if (!isMounted) return;

        // 1. Main Movie / TV Details (never blocked by secondary endpoints)
        if (movieSettled.status !== 'fulfilled' || !movieSettled.value?.movie) {
          const errReason: any = movieSettled.status === 'rejected' ? movieSettled.reason : null;
          setError(errReason?.message || 'Failed to load details');
          return;
        }

        const loadedMovie = movieSettled.value.movie;
        setMovie(loadedMovie);

        const resolvedMediaType = loadedMovie.mediaType || queryType;
        if (resolvedMediaType !== queryType) {
          const altCached = mediaStatusesRef.current[`${effectiveTmdbId}:${resolvedMediaType}`];
          if (!altCached || altCached.interestedCount === undefined) {
            loadMediaStatus(effectiveTmdbId, resolvedMediaType).catch(() => {});
          }
        }

        let activeSeason = defaultSeason;
        if (resolvedMediaType === 'tv' && Array.isArray(loadedMovie.seasons) && loadedMovie.seasons.length > 0) {
          const valid = loadedMovie.seasons.filter((s) => s.seasonNumber > 0);
          if (valid.length > 0) {
            activeSeason = valid[0].seasonNumber;
            setSelectedSeasonNumber(activeSeason);
          }
        }

        // 2. Public Collections (non-fatal)
        if (
          collectionsSettled.status === 'fulfilled' &&
          collectionsSettled.value?.success &&
          Array.isArray(collectionsSettled.value.collections)
        ) {
          setPublicCollections(collectionsSettled.value.collections);
        }

        const userDoc = userSettled.status === 'fulfilled' ? userSettled.value : null;

        const applyReviewsPayload = (revRes: {
          success: boolean;
          meter: MeterStats;
          reviews: ReviewItem[];
          seasonsSummary?: Record<number, { reviewCount: number; dominantSentiment?: string | null }>;
        }) => {
          if (!revRes?.success) return;
          if (revRes.meter) setMeter(revRes.meter);
          if (Array.isArray(revRes.reviews)) {
            setReviews(revRes.reviews);
            if (userDoc) {
              const myReview = revRes.reviews.find(
                (r) => r.user?._id === userDoc._id || r.user?.username === userDoc.username
              );
              if (myReview) {
                setSelectedVerdict(myReview.verdict);
                setReviewInput(myReview.content);
                setExistingReviewId(myReview._id);
              }

              const initialLikes: Record<string, boolean> = {};
              revRes.reviews.forEach((r) => {
                if (
                  Array.isArray(r.likes) &&
                  r.likes.some((u: any) => (u._id || u).toString() === userDoc._id.toString())
                ) {
                  initialLikes[r._id] = true;
                }
              });
              setLikedReviews(initialLikes);
            }
          }
          if (revRes.seasonsSummary) {
            setSeasonsSummary(revRes.seasonsSummary);
          }
        };

        // 3. Apply initial reviews & season credits, or re-fetch if TV default season !== 1
        const needsDifferentSeason = resolvedMediaType === 'tv' && (queryType !== 'tv' || activeSeason !== defaultSeason);

        if (needsDifferentSeason) {
          const [seasonRevRes, seasonCredRes] = await Promise.allSettled([
            api.get<{
              success: boolean;
              meter: MeterStats;
              reviews: ReviewItem[];
              seasonsSummary?: Record<number, { reviewCount: number; dominantSentiment?: string | null }>;
            }>(`/social/reviews/movie/${effectiveTmdbId}?type=tv&season=${activeSeason}`),
            api.get<{ success: boolean; cast: CastMember[]; crew: CrewMember[] }>(
              `/movies/${effectiveTmdbId}/season/${activeSeason}/credits`
            ),
          ]);

          if (isMounted && seasonRevRes.status === 'fulfilled') {
            applyReviewsPayload(seasonRevRes.value);
          }
          if (isMounted && seasonCredRes.status === 'fulfilled' && seasonCredRes.value?.success) {
            if (Array.isArray(seasonCredRes.value.cast) && seasonCredRes.value.cast.length > 0) {
              setSeasonCast(seasonCredRes.value.cast);
            }
            if (Array.isArray(seasonCredRes.value.crew) && seasonCredRes.value.crew.length > 0) {
              setSeasonCrew(seasonCredRes.value.crew);
            }
          }
        } else {
          if (reviewsSettled.status === 'fulfilled') {
            applyReviewsPayload(reviewsSettled.value);
          }
          if (
            queryType === 'tv' &&
            seasonCreditsSettled.status === 'fulfilled' &&
            seasonCreditsSettled.value?.success
          ) {
            if (Array.isArray(seasonCreditsSettled.value.cast) && seasonCreditsSettled.value.cast.length > 0) {
              setSeasonCast(seasonCreditsSettled.value.cast);
            }
            if (Array.isArray(seasonCreditsSettled.value.crew) && seasonCreditsSettled.value.crew.length > 0) {
              setSeasonCrew(seasonCreditsSettled.value.crew);
            }
          }
        }
      } catch (err: any) {
        if (isMounted) {
          setError(err.message || 'Failed to load details');
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadData();
    return () => {
      isMounted = false;
    };
  }, [effectiveTmdbId, type]);

  const handleSelectSeason = async (seasonNum: number) => {
    if (selectedSeasonNumber === seasonNum || !movie) return;
    setSelectedSeasonNumber(seasonNum);
    setVisibleReviewCount(INITIAL_REVIEWS_CAP);
    setIsLoadingSeasonData(true);

    // Reset user review input for this newly selected season context
    setSelectedVerdict('go_for_it');
    setReviewInput('');
    setExistingReviewId(null);

    try {
      // 1. Fetch Season-specific reviews & Cineverse Meter
      const revRes = await api.get<{
        success: boolean;
        meter: MeterStats;
        reviews: ReviewItem[];
        seasonsSummary?: Record<number, { reviewCount: number; dominantSentiment?: string | null }>;
      }>(`/social/reviews/movie/${movie.tmdbId}?type=tv&season=${seasonNum}`);

      if (revRes.success) {
        if (revRes.meter) setMeter(revRes.meter);
        if (Array.isArray(revRes.reviews)) {
          setReviews(revRes.reviews);

          // Check if user already reviewed this season
          const userDoc = await storage.getUser();
          if (userDoc) {
            const myReview = revRes.reviews.find(
              (r) => r.user?._id === userDoc._id || r.user?.username === userDoc.username
            );
            if (myReview) {
              setSelectedVerdict(myReview.verdict);
              setReviewInput(myReview.content);
              setExistingReviewId(myReview._id);
            }
          }
        }
        if (revRes.seasonsSummary) {
          setSeasonsSummary(revRes.seasonsSummary);
        }
      }

      // 2. Fetch Season-specific credits from TMDB
      api.get<{ success: boolean; cast: CastMember[]; crew: CrewMember[] }>(
        `/movies/${movie.tmdbId}/season/${seasonNum}/credits`
      ).then((credRes) => {
        if (credRes.success) {
          setSeasonCast(Array.isArray(credRes.cast) ? credRes.cast : []);
          setSeasonCrew(Array.isArray(credRes.crew) ? credRes.crew : []);
        }
      }).catch(() => {});
    } catch (err: any) {
      console.warn('Failed to switch season:', err.message);
    } finally {
      setIsLoadingSeasonData(false);
    }
  };

  const openTrailer = () => {
    if (movie?.trailerKey) {
      Linking.openURL(`https://www.youtube.com/watch?v=${movie.trailerKey}`).catch(() => {});
    } else if (movie?.title) {
      const mediaLabel = isTvSeries ? 'series' : 'movie';
      const query = `${movie.title} ${mediaLabel} official trailer`;
      Linking.openURL(`https://www.youtube.com/results?search_query=${encodeURIComponent(query)}`).catch(() => {});
    }
  };

  const handleShare = async () => {
    if (!movie) return;
    try {
      await Share.share({
        title: movie.title,
        message: `Check out ${movie.title} on Cineverse!`,
      });
    } catch (e) {}
  };

  const handleToggleWatchlist = async () => {
    if (!movie) return;
    const user = await storage.getUser();
    if (!user) {
      router.push('/(auth)/login' as any);
      return;
    }

    if (isWatchlist) {
      await removeFromWatchlist(movie.tmdbId, movie.mediaType || type || 'movie');
    } else {
      await addToWatchlist({
        tmdbId: movie.tmdbId,
        mediaType: movie.mediaType || type || 'movie',
        title: movie.title,
        posterPath: movie.posterPath,
        releaseDate: movie.releaseDate,
        trailerKey: movie.trailerKey,
      });
    }
  };

  const handleToggleWatched = async () => {
    if (!movie) return;
    const user = await storage.getUser();
    if (!user) {
      router.push('/(auth)/login' as any);
      return;
    }

    if (isWatched) {
      await removeFromWatched(movie.tmdbId, movie.mediaType || type || 'movie');
    } else {
      await markAsWatched({
        tmdbId: movie.tmdbId,
        mediaType: movie.mediaType || type || 'movie',
        title: movie.title,
        posterPath: movie.posterPath,
        releaseDate: movie.releaseDate,
      });
    }
  };

  const handlePostReview = async () => {
    if (!reviewInput.trim() || !movie) return;

    try {
      setIsSubmittingReview(true);
      const res = await api.post<{ success: boolean; review: ReviewItem; isUpdated?: boolean }>('/social/reviews', {
        tmdbId: movie.tmdbId,
        mediaType: movie.mediaType || (isTvSeries ? 'tv' : 'movie'),
        seasonNumber: isTvSeries ? selectedSeasonNumber : null,
        movieTitle: isTvSeries ? `${movie.title} – Season ${selectedSeasonNumber}` : movie.title,
        moviePoster: movie.posterPath,
        content: reviewInput.trim(),
        verdict: selectedVerdict,
      });

      if (res.success && res.review) {
        // Refresh meter and reviews feed immediately from backend for this season
        const revUrl = isTvSeries
          ? `/social/reviews/movie/${movie.tmdbId}?type=tv&season=${selectedSeasonNumber}`
          : `/social/reviews/movie/${movie.tmdbId}?type=${movie.mediaType || 'movie'}`;

        const revRes = await api.get<{
          success: boolean;
          meter: MeterStats;
          reviews: ReviewItem[];
          seasonsSummary?: Record<number, { reviewCount: number; dominantSentiment?: string | null }>;
        }>(revUrl);

        if (revRes.success) {
          if (revRes.meter) setMeter(revRes.meter);
          if (revRes.reviews) setReviews(revRes.reviews);
          if (revRes.seasonsSummary) setSeasonsSummary(revRes.seasonsSummary);
        }
        setExistingReviewId(res.review._id);
      }
    } catch (err: any) {
      console.warn('Failed to submit review:', err.message);
    } finally {
      setIsSubmittingReview(false);
    }
  };

  const handleLikeReview = useCallback(async (reviewId: string) => {
    const user = await storage.getUser();
    if (!user) {
      router.push('/(auth)/login' as any);
      return;
    }

    const currentRev = reviewsRef.current.find((r) => r._id === reviewId);
    const wasLiked = likedReviewsRef.current[reviewId] !== undefined
      ? !!likedReviewsRef.current[reviewId]
      : (Array.isArray(currentRev?.likes) && currentRev.likes.some((u: any) => (u._id || u).toString() === user._id.toString()));

    const nextLiked = !wasLiked;
    setLikedReviews((prev) => ({ ...prev, [reviewId]: nextLiked }));

    try {
      const res = await api.post<{ success: boolean; isLiked?: boolean; likesCount?: number }>(
        `/social/reviews/${reviewId}/like`
      );
      if (res.success && res.isLiked !== undefined) {
        setLikedReviews((prev) => ({ ...prev, [reviewId]: res.isLiked! }));
        setReviews((prev) =>
          prev.map((r) =>
            r._id === reviewId
              ? {
                  ...r,
                  likes: res.isLiked
                    ? [...(r.likes || []).filter((u: any) => (u._id || u).toString() !== user._id.toString()), user._id]
                    : (r.likes || []).filter((u: any) => (u._id || u).toString() !== user._id.toString()),
                }
              : r
          )
        );
      }
    } catch {
      setLikedReviews((prev) => ({ ...prev, [reviewId]: wasLiked }));
    }
  }, []);

  const openCommentsModal = useCallback(async (rev: ReviewItem) => {
    setSelectedReviewForComments(rev);
    setReviewComments([]);
    setReplyingToComment(null);
    setCommentInputText('');
    setIsLoadingComments(true);
    try {
      const res = await api.get<{ success: boolean; review: ReviewItem; comments: any[] }>(
        `/social/reviews/${rev._id}`
      );
      if (res.success && Array.isArray(res.comments)) {
        setReviewComments(res.comments);
      }
    } catch (e: any) {
      console.warn('Failed to load comments:', e.message);
    } finally {
      setIsLoadingComments(false);
    }
  }, []);

  const handleUnmaskSpoiler = useCallback((reviewId: string) => {
    setUnmaskedSpoilers((prev) => ({ ...prev, [reviewId]: true }));
  }, []);

  const handleExpandReview = useCallback((reviewId: string) => {
    setExpandedReviews((prev) => ({ ...prev, [reviewId]: true }));
  }, []);

  const handlePressPerson = useCallback((personId: number) => {
    router.push(`/person/${personId}` as any);
  }, []);

  const handlePostComment = async () => {
    if (!commentInputText.trim() || !selectedReviewForComments) return;
    const user = await storage.getUser();
    if (!user) {
      router.push('/(auth)/login' as any);
      return;
    }

    try {
      setIsPostingComment(true);
      const res = await api.post<{ success: boolean; comment: any }>(
        `/social/reviews/${selectedReviewForComments._id}/comments`,
        {
          content: commentInputText.trim(),
          parentCommentId: replyingToComment?.id || null,
        }
      );
      if (res.success && res.comment) {
        setReviewComments((prev) => [...prev, res.comment]);
        setCommentInputText('');
        setReplyingToComment(null);

        // Increment count on the review in the feed
        setReviews((prev) =>
          prev.map((r) =>
            r._id === selectedReviewForComments._id
              ? { ...r, commentsCount: (r.commentsCount || 0) + 1 }
              : r
          )
        );
      }
    } catch (err: any) {
      Alert.alert('Error', err.message || 'Failed to post comment.');
    } finally {
      setIsPostingComment(false);
    }
  };

  const filteredReviews = useMemo(() => {
    let list = [...reviews];
    if (sortBy === 'liked') {
      list.sort((a, b) => (b.likes?.length || 0) - (a.likes?.length || 0));
    } else {
      list.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    }
    return list;
  }, [reviews, sortBy]);

  const visibleReviews = useMemo(() => {
    return filteredReviews.slice(0, visibleReviewCount);
  }, [filteredReviews, visibleReviewCount]);

  const isUpcomingContent = useMemo(() => {
    if (!movie?.releaseDate) return false;
    return isUpcoming(movie.releaseDate);
  }, [movie?.releaseDate]);

  const countdownText = useMemo(() => {
    return getReleaseCountdown(movie?.releaseDate);
  }, [movie?.releaseDate]);

  const handleToggleInterest = async () => {
    if (!movie) return;
    const user = await storage.getUser();
    if (!user) {
      router.push('/(auth)/login' as any);
      return;
    }

    try {
      await toggleInterest(movie.tmdbId, movie.mediaType || type || 'movie');
    } catch (err: any) {
      Alert.alert('Error', err?.message || 'Could not update interest status.');
    }
  };

  const openCollectionModal = async () => {
    const user = await storage.getUser();
    if (!user) {
      router.push('/(auth)/login' as any);
      return;
    }

    setIsCollectionModalVisible(true);
    fetchCollections();
  };

  const handleToggleItemInCollection = async (collectionId: string) => {
    if (!movie) return;
    try {
      await toggleItemInCollection(
        collectionId,
        movie.tmdbId,
        movie.mediaType || type || 'movie',
        movie.title,
        movie.posterPath
      );
    } catch {}
  };

  const handleCreateCollection = async () => {
    if (!movie || !newCollectionTitle.trim()) return;
    try {
      setIsCreatingCollection(true);
      const newCol = await createCollection({
        title: newCollectionTitle.trim(),
        visibility: 'public',
      });
      if (newCol?._id) {
        await toggleItemInCollection(
          newCol._id,
          movie.tmdbId,
          movie.mediaType || type || 'movie',
          movie.title,
          movie.posterPath
        );
      }
      setNewCollectionTitle('');
    } catch {
    } finally {
      setIsCreatingCollection(false);
    }
  };

  const renderCastSection = () => {
    const activeCast = (isTvSeries && seasonCast.length > 0) ? seasonCast : (movie?.cast || []);
    if (!activeCast || activeCast.length === 0) return null;
    return (
      <View style={styles.sectionBlock}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionHeading}>{isTvSeries ? `Cast (Season ${selectedSeasonNumber})` : 'Cast'}</Text>
          <View style={styles.chevronPair}>
            <TouchableOpacity
              onPress={() => scrollCast('left')}
              disabled={castScrollX <= 5}
              style={{ opacity: castScrollX <= 5 ? 0.3 : 1 }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="chevron-back" size={18} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => scrollCast('right')}
              disabled={castMaxScroll > 0 && castScrollX >= castMaxScroll - 10}
              style={{ opacity: castMaxScroll > 0 && castScrollX >= castMaxScroll - 10 ? 0.3 : 1 }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView
          ref={castScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.avatarListContent}
          onScroll={(e) => setCastScrollX(e.nativeEvent.contentOffset.x)}
          onContentSizeChange={(w) => setCastMaxScroll(Math.max(0, w - detailMaxWidth))}
          scrollEventThrottle={16}
        >
          {activeCast.map((actor) => (
            <PersonAvatarCard
              key={actor.id}
              id={actor.id}
              name={actor.name}
              role={actor.character || 'Cast'}
              profilePath={actor.profilePath}
              recyclingKey={`cast-${actor.id}`}
              onPress={handlePressPerson}
            />
          ))}
        </ScrollView>
      </View>
    );
  };

  const renderCrewSection = () => {
    const activeCrew = (isTvSeries && seasonCrew.length > 0) ? seasonCrew : (movie?.crew || []);
    if (!activeCrew || activeCrew.length === 0) return null;
    return (
      <View style={styles.sectionBlock}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionHeading}>{isTvSeries ? `Crew (Season ${selectedSeasonNumber})` : 'Crew'}</Text>
          <View style={styles.chevronPair}>
            <TouchableOpacity
              onPress={() => scrollCrew('left')}
              disabled={crewScrollX <= 5}
              style={{ opacity: crewScrollX <= 5 ? 0.3 : 1 }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="chevron-back" size={18} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => scrollCrew('right')}
              disabled={crewMaxScroll > 0 && crewScrollX >= crewMaxScroll - 10}
              style={{ opacity: crewMaxScroll > 0 && crewScrollX >= crewMaxScroll - 10 ? 0.3 : 1 }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView
          ref={crewScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.avatarListContent}
          onScroll={(e) => setCrewScrollX(e.nativeEvent.contentOffset.x)}
          onContentSizeChange={(w) => setCrewMaxScroll(Math.max(0, w - detailMaxWidth))}
          scrollEventThrottle={16}
        >
          {activeCrew.map((member, idx) => (
            <PersonAvatarCard
              key={`${member.id || member.name}:${idx}`}
              id={member.id}
              name={member.name}
              role={member.job}
              profilePath={member.profilePath}
              isCrew
              recyclingKey={`crew-${member.id || member.name}-${idx}`}
              onPress={handlePressPerson}
            />
          ))}
        </ScrollView>
      </View>
    );
  };

  const renderSeasonsSection = () => {
    if (!isTvSeries || !sortedSeasons || sortedSeasons.length === 0) return null;

    const sortLabels: Record<string, string> = {
      sequence: 'Sequence',
      newest: 'Newest First',
      oldest: 'Oldest First',
    };

    return (
      <View style={styles.sectionBlock}>
        <View style={styles.rowBetween}>
          <View style={styles.seasonHeaderLeft}>
            <Text style={styles.sectionHeading}>Seasons</Text>

            {/* In-place Sequence Sorting Dropdown Anchor */}
            <View style={styles.seasonSortAnchor}>
              <TouchableOpacity
                style={styles.seasonSortPill}
                onPress={() => setIsSeasonSortDropdownOpen((prev) => !prev)}
                activeOpacity={0.7}
              >
                <Text style={styles.seasonSortPillText}>{sortLabels[seasonSort] || 'Sequence'}</Text>
                <Ionicons
                  name={isSeasonSortDropdownOpen ? 'chevron-up' : 'chevron-down'}
                  size={12}
                  color="#D1D5DB"
                  style={{ marginLeft: 4 }}
                />
              </TouchableOpacity>

              {isSeasonSortDropdownOpen && (
                <View style={styles.seasonDropdownMenu}>
                  {(['sequence', 'newest', 'oldest'] as const).map((opt) => {
                    const isSelected = seasonSort === opt;
                    return (
                      <TouchableOpacity
                        key={opt}
                        style={[styles.seasonDropdownItem, isSelected && styles.seasonDropdownItemActive]}
                        onPress={() => {
                          setSeasonSort(opt);
                          setIsSeasonSortDropdownOpen(false);
                        }}
                      >
                        <Text style={[styles.seasonDropdownItemText, isSelected && styles.seasonDropdownItemTextActive]}>
                          {sortLabels[opt]}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              )}
            </View>
          </View>

          {/* Left/Right Smooth Carousel Scroll Chevrons */}
          <View style={styles.chevronPair}>
            <TouchableOpacity
              onPress={() => scrollSeason('left')}
              disabled={seasonScrollX <= 5}
              style={{ opacity: seasonScrollX <= 5 ? 0.3 : 1 }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="chevron-back" size={18} color="#FFFFFF" />
            </TouchableOpacity>
            <TouchableOpacity
              onPress={() => scrollSeason('right')}
              disabled={seasonMaxScroll > 0 && seasonScrollX >= seasonMaxScroll - 10}
              style={{ opacity: seasonMaxScroll > 0 && seasonScrollX >= seasonMaxScroll - 10 ? 0.3 : 1 }}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="chevron-forward" size={18} color="#FFFFFF" />
            </TouchableOpacity>
          </View>
        </View>

        <ScrollView
          ref={seasonScrollRef}
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.seasonsListContent}
          onScroll={(e) => setSeasonScrollX(e.nativeEvent.contentOffset.x)}
          onContentSizeChange={(w) => setSeasonMaxScroll(Math.max(0, w - detailMaxWidth))}
          scrollEventThrottle={16}
        >
          {sortedSeasons.map((season) => {
            const isSelected = selectedSeasonNumber === season.seasonNumber;
            const seasonPoster = getTmdbImageUrl(season.posterPath, 'w342') || posterUri;

            const summary = seasonsSummary[season.seasonNumber];
            const revCount = summary?.reviewCount || 0;
            const dominantSentiment = summary?.dominantSentiment;

            let sentimentBg = 'rgba(139, 92, 246, 0.15)';
            let sentimentColor = '#A855F7';
            if (dominantSentiment === 'Go For It' || dominantSentiment === 'go_for_it') {
              sentimentBg = 'rgba(16, 185, 129, 0.15)';
              sentimentColor = '#10B981';
            } else if (dominantSentiment === 'Timepass' || dominantSentiment === 'timepass') {
              sentimentBg = 'rgba(251, 191, 36, 0.15)';
              sentimentColor = '#FBBF24';
            } else if (dominantSentiment === 'Skip' || dominantSentiment === 'skip') {
              sentimentBg = 'rgba(255, 77, 109, 0.15)';
              sentimentColor = '#FF4D6D';
            }

            return (
              <TouchableOpacity
                key={season.id || season.seasonNumber}
                style={[styles.seasonCard, isSelected && styles.seasonCardSelected]}
                onPress={() => handleSelectSeason(season.seasonNumber)}
                activeOpacity={0.85}
              >
                {/* Poster with checkmark when selected */}
                <View style={styles.seasonPosterWrapper}>
                  {seasonPoster ? (
                    <Image
                      source={{ uri: seasonPoster }}
                      style={styles.seasonPosterImg}
                      contentFit="cover"
                      cachePolicy="memory-disk"
                      transition={150}
                      recyclingKey={`season-${season.id || season.seasonNumber}`}
                    />
                  ) : (
                    <View style={[styles.seasonPosterImg, styles.seasonPosterPlaceholder]}>
                      <Ionicons name="film-outline" size={28} color="#6B7280" />
                    </View>
                  )}
                  {isSelected && (
                    <View style={styles.seasonSelectedBadge}>
                      <Ionicons name="checkmark" size={13} color="#FFFFFF" />
                    </View>
                  )}
                </View>

                {/* Season Metadata Body */}
                <View style={styles.seasonCardBody}>
                  <Text style={styles.seasonCardTitle} numberOfLines={1}>
                    {season.name || `Season ${season.seasonNumber}`}
                  </Text>
                  <Text style={styles.seasonCardMeta} numberOfLines={1}>
                    {`${season.airYear || 'TBA'} • ${season.episodeCount} ${season.episodeCount === 1 ? 'Episode' : 'Episodes'}`}
                  </Text>
                  <Text style={styles.seasonCardReviews} numberOfLines={1}>
                    {`${revCount} ${revCount === 1 ? 'Review' : 'Reviews'}`}
                  </Text>

                  {dominantSentiment ? (
                    <View style={[styles.seasonSentimentBadge, { backgroundColor: sentimentBg }]}>
                      <Text style={[styles.seasonSentimentBadgeText, { color: sentimentColor }]}>
                        {dominantSentiment}
                      </Text>
                    </View>
                  ) : (
                    <View style={styles.seasonSentimentBadgeEmpty}>
                      <Text style={styles.seasonSentimentBadgeEmptyText}>No votes yet</Text>
                    </View>
                  )}
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>
    );
  };

  const renderWatchOnlineSection = () => {
    if (!movie?.watchProviders || movie.watchProviders.length === 0) return null;

    return (
      <View style={styles.sectionBlock}>
        <View style={styles.rowBetween}>
          <Text style={styles.sectionHeading}>Watch Online</Text>
          <View style={styles.watchRegionTag}>
            <Text style={styles.watchRegionTagText}>India</Text>
          </View>
        </View>

        <View style={styles.watchProvidersGrid}>
          {movie.watchProviders.map((provider, pIdx) => (
            <WatchProviderBadge
              key={`${provider.providerId || provider.providerName}:${pIdx}`}
              provider={provider}
              recyclingKey={`provider-${provider.providerId || pIdx}`}
            />
          ))}
        </View>
      </View>
    );
  };

  const renderProductionHousesSection = () => {
    if (!movie?.productionCompanies || movie.productionCompanies.length === 0) return null;

    return (
      <View style={styles.sectionBlock}>
        <Text style={styles.sectionHeading}>Production House</Text>
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={styles.prodHouseListContent}
        >
          {movie.productionCompanies.map((comp, idx) => {
            const compName = typeof comp === 'string' ? comp : comp.name;
            const logoPath = typeof comp === 'object' && comp.logoPath ? comp.logoPath : null;
            const logoUri = getTmdbImageUrl(logoPath, 'w185');

            return (
              <View key={idx} style={styles.prodHouseChip}>
                {logoUri ? (
                  <View style={styles.prodHouseLogoWrapper}>
                    <Image
                      source={{ uri: logoUri }}
                      style={styles.prodHouseLogo}
                      contentFit="contain"
                      cachePolicy="memory-disk"
                      transition={150}
                      recyclingKey={`prod-${idx}-${logoPath}`}
                    />
                  </View>
                ) : (
                  <Text style={styles.prodHouseName} numberOfLines={1}>
                    {compName}
                  </Text>
                )}
              </View>
            );
          })}
        </ScrollView>
      </View>
    );
  };

  const renderCollectionModal = () => (
    <Modal
      visible={isCollectionModalVisible}
      animationType="slide"
      transparent
      onRequestClose={() => setIsCollectionModalVisible(false)}
    >
      <View style={styles.modalBackdrop}>
        <View style={styles.modalSheet}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Add to Collection</Text>
            <TouchableOpacity
              onPress={() => setIsCollectionModalVisible(false)}
              hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
            >
              <Ionicons name="close" size={22} color="#FFFFFF" />
            </TouchableOpacity>
          </View>

          <ScrollView style={styles.modalList} showsVerticalScrollIndicator={false}>
            {myCollections.map((col) => {
              const hasItem = col.items?.some(
                (it) => it.tmdbId === movie?.tmdbId && it.mediaType === (movie?.mediaType || 'movie')
              );
              return (
                <TouchableOpacity
                  key={col._id}
                  style={styles.modalCollectionRow}
                  onPress={() => handleToggleItemInCollection(col._id)}
                  activeOpacity={0.7}
                >
                  <View style={styles.modalCollectionInfo}>
                    <Text style={styles.modalCollectionName}>{col.title}</Text>
                    <Text style={styles.modalCollectionSub}>{`${col.itemCount || 0} items`}</Text>
                  </View>
                  <View style={[styles.modalCheckCircle, hasItem && styles.modalCheckCircleActive]}>
                    {hasItem && <Ionicons name="checkmark" size={14} color="#FFFFFF" />}
                  </View>
                </TouchableOpacity>
              );
            })}

            {myCollections.length === 0 && (
              <Text style={styles.modalEmptyText}>You do not have any collections yet.</Text>
            )}

            <View style={styles.modalNewSection}>
              <Text style={styles.modalNewHeading}>Create New Collection</Text>
              <View style={styles.modalNewRow}>
                <TextInput
                  style={styles.modalNewInput}
                  placeholder="Collection name..."
                  placeholderTextColor="#6B7280"
                  value={newCollectionTitle}
                  onChangeText={setNewCollectionTitle}
                />
                <TouchableOpacity
                  style={[
                    styles.modalNewCreateBtn,
                    !newCollectionTitle.trim() && { opacity: 0.5 },
                  ]}
                  onPress={handleCreateCollection}
                  disabled={!newCollectionTitle.trim() || isCreatingCollection}
                >
                  {isCreatingCollection ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Text style={styles.modalNewCreateBtnText}>Create & Add</Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </ScrollView>
        </View>
      </View>
    </Modal>
  );

  const renderCommentsModal = () => {
    if (!selectedReviewForComments) return null;

    return (
      <Modal
        visible={!!selectedReviewForComments}
        animationType="slide"
        transparent
        onRequestClose={() => setSelectedReviewForComments(null)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : undefined}
          style={styles.commentsModalOverlay}
        >
          <View style={styles.commentsModalBackdrop}>
            <View style={styles.commentsModalSheet}>
              {/* Header */}
              <View style={styles.commentsModalHeader}>
                <View style={styles.commentsModalHeaderLeft}>
                  <Ionicons name="chatbubbles" size={18} color="#A855F7" style={{ marginRight: 8 }} />
                  <Text style={styles.commentsModalTitle}>Comments</Text>
                  <View style={styles.commentsCountBadge}>
                    <Text style={styles.commentsCountBadgeText}>{reviewComments.length}</Text>
                  </View>
                </View>
                <TouchableOpacity
                  onPress={() => setSelectedReviewForComments(null)}
                  hitSlop={{ top: 8, bottom: 8, left: 8, right: 8 }}
                >
                  <Ionicons name="close" size={22} color="#FFFFFF" />
                </TouchableOpacity>
              </View>

              {/* Original Review Preview Banner */}
              <View style={styles.originalReviewBanner}>
                <View style={styles.rowBetween}>
                  <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                    <UserAvatar
                      uri={selectedReviewForComments.user?.picture}
                      name={selectedReviewForComments.user?.fullName}
                      username={selectedReviewForComments.user?.username}
                      size={26}
                    />
                    <Text style={styles.originalReviewAuthor}>
                      {selectedReviewForComments.user?.username || 'User'}
                    </Text>
                  </View>
                  <Text style={styles.originalReviewVerdict}>
                    {selectedReviewForComments.verdict === 'perfection'
                      ? 'Perfection'
                      : selectedReviewForComments.verdict === 'go_for_it'
                      ? 'Go For It'
                      : selectedReviewForComments.verdict === 'timepass'
                      ? 'Timepass'
                      : 'Skip'}
                  </Text>
                </View>
                <Text style={styles.originalReviewText} numberOfLines={2}>
                  {selectedReviewForComments.content}
                </Text>
              </View>

              {/* Comments List */}
              {isLoadingComments ? (
                <View style={styles.commentsLoadingContainer}>
                  <ActivityIndicator size="small" color="#A855F7" />
                  <Text style={styles.commentsLoadingText}>Loading comments...</Text>
                </View>
              ) : reviewComments.length === 0 ? (
                <View style={styles.commentsEmptyContainer}>
                  <Ionicons name="chatbubble-ellipses-outline" size={36} color="#6B7280" style={{ marginBottom: 6 }} />
                  <Text style={styles.commentsEmptyTitle}>No comments yet</Text>
                  <Text style={styles.commentsEmptySubtitle}>Be the first to start the discussion!</Text>
                </View>
              ) : (
                <ScrollView
                  style={styles.commentsListScroll}
                  contentContainerStyle={{ paddingVertical: 10, gap: 12 }}
                  keyboardShouldPersistTaps="handled"
                >
                  {reviewComments.map((c: any, cIdx: number) => (
                    <View key={c._id || cIdx} style={styles.commentItemCard}>
                      <UserAvatar
                        uri={c.user?.picture}
                        name={c.user?.fullName}
                        username={c.user?.username}
                        size={32}
                      />
                      <View style={styles.commentContentCol}>
                        <View style={styles.commentMetaRow}>
                          <Text style={styles.commentUsername}>{c.user?.username || 'User'}</Text>
                          <Text style={styles.commentTimestamp}>{formatRelativeTime(c.createdAt)}</Text>
                        </View>
                        <Text style={styles.commentBodyText}>{c.content}</Text>
                        <TouchableOpacity
                          onPress={() => {
                            setReplyingToComment({ id: c._id, username: c.user?.username || 'user' });
                            setCommentInputText(`@${c.user?.username || 'user'} `);
                          }}
                          style={styles.commentReplyButton}
                          hitSlop={{ top: 6, bottom: 6, left: 6, right: 6 }}
                        >
                          <Text style={styles.commentReplyButtonText}>Reply</Text>
                        </TouchableOpacity>
                      </View>
                    </View>
                  ))}
                </ScrollView>
              )}

              {/* Replying Indicator */}
              {replyingToComment && (
                <View style={styles.replyingToBanner}>
                  <Text style={styles.replyingToText}>
                    Replying to <Text style={{ color: '#A855F7', fontWeight: '700' }}>@{replyingToComment.username}</Text>
                  </Text>
                  <TouchableOpacity onPress={() => setReplyingToComment(null)}>
                    <Ionicons name="close-circle" size={16} color="#888899" />
                  </TouchableOpacity>
                </View>
              )}

              {/* Bottom Input Row */}
              <View style={styles.commentInputRow}>
                <TextInput
                  style={styles.commentTextInput}
                  placeholder={replyingToComment ? `Reply to @${replyingToComment.username}...` : 'Write a comment...'}
                  placeholderTextColor="#6B7280"
                  value={commentInputText}
                  onChangeText={setCommentInputText}
                  multiline
                  maxLength={1000}
                />
                <TouchableOpacity
                  style={[
                    styles.commentSendBtn,
                    (!commentInputText.trim() || isPostingComment) && styles.commentSendBtnDisabled,
                  ]}
                  onPress={handlePostComment}
                  disabled={!commentInputText.trim() || isPostingComment}
                  activeOpacity={0.8}
                >
                  {isPostingComment ? (
                    <ActivityIndicator size="small" color="#FFFFFF" />
                  ) : (
                    <Ionicons name="send" size={15} color="#FFFFFF" />
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>
        </KeyboardAvoidingView>
      </Modal>
    );
  };

  const backdropUri = getTmdbImageUrl(movie?.backdropPath, DEVICE_PROFILE.backdropSize);
  const posterUri = getTmdbImageUrl(movie?.posterPath, DEVICE_PROFILE.detailPosterSize);

  const releaseYear = movie?.releaseDate ? movie.releaseDate.split('-')[0] : '';
  const runtimeFormatted = movie?.runtime
    ? `${Math.floor(movie.runtime / 60)}h ${movie.runtime % 60}m`
    : null;

  const mediaTypeLabel = movie?.mediaType === 'tv' ? 'Show' : 'Movie';

  return (
    <View style={styles.container}>
      {/* ── Fixed Floating Top Bar: Back & Share ── */}
      <View
        style={[
          styles.topFloatBar,
          { top: insets.top + 8, maxWidth: 1080, width: '100%', alignSelf: 'center', left: undefined, right: undefined, paddingHorizontal: isTablet ? 24 : 16 },
        ]}
      >
        <TouchableOpacity style={styles.iconCircleButton} onPress={() => router.back()} activeOpacity={0.8}>
          <Ionicons name="arrow-back" size={20} color="#FFFFFF" />
        </TouchableOpacity>

        <TouchableOpacity style={styles.iconCircleButton} onPress={handleShare} activeOpacity={0.8}>
          <Ionicons name="share-social-outline" size={20} color="#FFFFFF" />
        </TouchableOpacity>
      </View>

      {loading && !movie ? (
        <MediaDetailSkeleton />
      ) : error && !movie ? (
        <View style={styles.centerContainer}>
          <Ionicons name="alert-circle-outline" size={48} color="#EF4444" />
          <Text style={styles.errorTitle}>Details Offline</Text>
          <Text style={styles.errorSubtitle}>{error}</Text>
          <TouchableOpacity style={styles.retryButton} onPress={() => router.back()}>
            <Text style={styles.retryText}>Go Back</Text>
          </TouchableOpacity>
        </View>
      ) : movie ? (
        <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={styles.detailContentWrap}>
          {/* ── 1. Hero Backdrop with Lower-Right Dark Transparent Trailer Button (Non-overlapping) ── */}
          <View
            style={[
              styles.backdropContainer,
              { height: backdropHeight },
              isDesktop && styles.backdropContainerDesktop,
            ]}
          >
            {backdropUri ? (
              <Image
                source={{ uri: backdropUri }}
                style={styles.backdropImage}
                contentFit="cover"
                contentPosition={{ top: '25%', left: '50%' }}
                cachePolicy="memory-disk"
                transition={150}
              />
            ) : (
              <View style={[styles.backdropImage, styles.backdropPlaceholder]} />
            )}

            <LinearGradient
              colors={['transparent', 'rgba(7, 5, 14, 0.7)', '#07050E']}
              style={styles.backdropGradient}
              locations={[0, 0.65, 1]}
            />

            {/* Official Trailer Button - Visually in backdrop, non-overlapping with poster/info */}
            {movie ? (
              <TouchableOpacity style={styles.trailerButtonPill} onPress={openTrailer} activeOpacity={0.85}>
                <Ionicons name="play" size={13} color="#FFFFFF" style={{ marginRight: 6 }} />
                <Text style={styles.trailerButtonText}>Trailer</Text>
              </TouchableOpacity>
            ) : null}
          </View>

          {/* ── 2 & 3. Poster Card & Header Info ── */}
          <View
            style={[
              styles.headerInfoSection,
              isTablet && styles.headerInfoSectionTablet,
            ]}
          >
            {posterUri ? (
              <Image
                source={{ uri: posterUri }}
                style={[styles.posterCard, isTablet && styles.posterCardTablet]}
                contentFit="cover"
                cachePolicy="memory-disk"
                transition={150}
              />
            ) : (
              <View style={[styles.posterCard, isTablet && styles.posterCardTablet, styles.backdropPlaceholder]}>
                <Ionicons name="film-outline" size={32} color="#666" />
              </View>
            )}

            <View style={styles.titleColumn}>
              {/* Content detail line: Movie • 2026 • 2h 39m OR Show • 2021 • 18m • 2 Seasons */}
              <Text style={styles.metaTopLine}>
                {isTvSeries
                  ? `Show • ${releaseYear || '2026'}${runtimeFormatted ? ` • ${runtimeFormatted}` : ''} • ${movie.numberOfSeasons || (movie.seasons?.length || 1)} ${(movie.numberOfSeasons || (movie.seasons?.length || 1)) === 1 ? 'Season' : 'Seasons'}`
                  : `Movie • ${releaseYear || '2026'}${runtimeFormatted ? ` • ${runtimeFormatted}` : ''}`}
              </Text>

              {/* Title */}
              <Text style={[styles.movieTitle, isTablet && styles.movieTitleTablet]}>{movie.title}</Text>

              {/* 2x2 Details Grid: Directed By / Showrunner, Country, Language, Age Rating */}
              <View style={styles.gridDetails2x2}>
                <View style={styles.detailItem}>
                  <Text style={styles.detailLabel}>{isTvSeries ? 'Showrunner' : 'Directed By'}</Text>
                  {(() => {
                    const personId = isTvSeries
                      ? (movie.createdBy?.[0]?.id || movie.director?.id || movie.crew?.find((c) => c.job === 'Director')?.id)
                      : (movie.director?.id || movie.crew?.find((c) => c.job === 'Director')?.id);
                    const personName = isTvSeries
                      ? (movie.createdBy?.[0]?.name || movie.director?.name || 'Various')
                      : (movie.director?.name || 'N/A');
                    if (personId) {
                      return (
                        <TouchableOpacity onPress={() => router.push(`/person/${personId}` as any)} activeOpacity={0.7}>
                          <Text style={[styles.detailValue, { color: '#C4B5FD' }]} numberOfLines={1}>
                            {personName}
                          </Text>
                        </TouchableOpacity>
                      );
                    }
                    return (
                      <Text style={styles.detailValue} numberOfLines={1}>
                        {personName}
                      </Text>
                    );
                  })()}
                </View>

                <View style={styles.detailItem}>
                  <Text style={styles.detailLabel}>Country</Text>
                  <Text style={styles.detailValue} numberOfLines={1}>
                    {movie.country || 'India'}
                  </Text>
                </View>

                <View style={styles.detailItem}>
                  <Text style={styles.detailLabel}>Language</Text>
                  <Text style={styles.detailValue} numberOfLines={1}>
                    {movie.language || 'Hindi'}
                  </Text>
                </View>

                <View style={styles.detailItem}>
                  <Text style={styles.detailLabel}>Age Rating</Text>
                  <Text style={styles.detailValue} numberOfLines={1}>
                    {movie.ageRating || '16+'}
                  </Text>
                </View>
              </View>
            </View>
          </View>

          {isUpcomingContent ? (
            <>
              {/* ── 5. Interested Button (Prominent Full-Width Gradient Button) ── */}
              <TouchableOpacity
                style={styles.interestedButtonWrapper}
                onPress={handleToggleInterest}
                activeOpacity={0.85}
              >
                <LinearGradient
                  colors={isInterested ? ['#10B981', '#059669'] : ['#FF6B2C', '#EA580C']}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={styles.interestedGradient}
                >
                  <Ionicons
                    name={isInterested ? 'checkmark-circle' : 'heart-outline'}
                    size={19}
                    color="#FFFFFF"
                    style={{ marginRight: 8 }}
                  />
                  <Text style={styles.interestedButtonText}>
                    {isInterested ? 'Interested!' : "I'm Interested"}
                  </Text>
                </LinearGradient>
              </TouchableOpacity>

              {/* ── 6. Add to Collection Button (Separate Outlined Button) ── */}
              <TouchableOpacity
                style={[
                  styles.outlinedCollectionButton,
                  isItemInAnyCollection && { borderColor: '#A855F7', backgroundColor: '#1A1230' },
                ]}
                onPress={openCollectionModal}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={isItemInAnyCollection ? 'bookmark' : 'bookmark-outline'}
                  size={17}
                  color={isItemInAnyCollection ? '#A855F7' : '#FFFFFF'}
                  style={{ marginRight: 8 }}
                />
                <Text style={styles.outlinedCollectionButtonText}>
                  {isItemInAnyCollection ? 'In Collection' : 'Add to Collection'}
                </Text>
              </TouchableOpacity>

              {/* ── 7. Release Information Card (Compact Bordered Card) ── */}
              <View style={styles.releaseCard}>
                <View style={styles.releaseCardTopRow}>
                  <Text style={styles.releaseCardBadge}>
                    {movie.mediaType === 'tv' ? 'Coming Soon' : 'Coming to Theaters'}
                  </Text>
                  {countdownText ? (
                    <View style={styles.countdownBadge}>
                      <Text style={styles.countdownBadgeText}>{countdownText}</Text>
                    </View>
                  ) : null}
                </View>

                <Text style={styles.releaseCardDate}>
                  {movie.releaseDate ? formatReleaseDate(movie.releaseDate) : 'Release Date TBA'}
                </Text>

                <View style={styles.releaseCardBottomRow}>
                  <View style={styles.flameInterestedRow}>
                    <Ionicons name="flame" size={18} color="#FF6B2C" />
                    <Text style={styles.flameInterestedText}>
                      {`${formatInterestedCount(interestedCount)} Interested`}
                    </Text>
                  </View>

                  <TouchableOpacity
                    style={styles.cardShareButton}
                    onPress={handleShare}
                    activeOpacity={0.8}
                  >
                    <Ionicons name="share-outline" size={15} color="#8E8A9F" />
                    <Text style={styles.cardShareText}>Share</Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.circularCheckButton, isInterested && styles.circularCheckButtonActive]}
                    onPress={handleToggleInterest}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name="checkmark"
                      size={18}
                      color={isInterested ? '#FFFFFF' : '#8E8A9F'}
                    />
                  </TouchableOpacity>
                </View>
              </View>

              {/* ── 8. Overview (With Read More / Read Less) ── */}
              <View style={styles.sectionBlock}>
                <Text style={styles.sectionHeading}>Overview</Text>
                <Text
                  style={styles.overviewBodyText}
                  numberOfLines={isOverviewExpanded ? undefined : 6}
                >
                  {movie.overview || 'No synopsis available for this title.'}
                </Text>
                {movie.overview && movie.overview.length > 200 ? (
                  <TouchableOpacity
                    onPress={() => setIsOverviewExpanded(!isOverviewExpanded)}
                    style={{ marginTop: 6 }}
                    activeOpacity={0.7}
                  >
                    <Text style={styles.readMoreText}>
                      {isOverviewExpanded ? 'Show less' : 'Read more'}
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>

              {/* ── 9. Genres (Rounded Dark Chips) ── */}
              {movie.genres && movie.genres.length > 0 ? (
                <View style={styles.sectionBlock}>
                  <View style={styles.tagsContainer}>
                    {movie.genres.map((genre, idx) => (
                      <View key={idx} style={styles.tagChip}>
                        <Text style={styles.tagChipText}>{genre}</Text>
                      </View>
                    ))}
                  </View>
                </View>
              ) : null}

              {/* ── Watch Online (OTT Streaming Providers for TV & Movies) ── */}
              {renderWatchOnlineSection()}

              {/* ── Seasons Section (TV Series Only) ── */}
              {renderSeasonsSection()}

              {/* ── 10. Cast ── */}
              {renderCastSection()}

              {/* ── 11. Crew ── */}
              {renderCrewSection()}

              {/* ── 12. Production Houses ── */}
              {renderProductionHousesSection()}

              {/* ── 13. Users' Collections (Actual Public Collections / Honest Empty State) ── */}
              <View style={styles.sectionBlock}>
                <Text style={styles.sectionHeading}>Users' Collections</Text>

                {publicCollections.length > 0 ? (
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    contentContainerStyle={styles.collectionScrollContent}
                  >
                    {publicCollections.map((col) => {
                      const coverUri = getTmdbImageUrl(col.coverImageUrl, 'w342');

                      return (
                        <TouchableOpacity
                          key={col._id}
                          style={styles.collectionCard}
                          onPress={() => router.push(`/collection/${col._id}` as any)}
                          activeOpacity={0.85}
                        >
                          {coverUri ? (
                            <Image
                              source={{ uri: coverUri }}
                              style={styles.collectionCover}
                              contentFit="cover"
                              cachePolicy="memory-disk"
                              transition={150}
                              recyclingKey={`col-${col._id}`}
                            />
                          ) : (
                            <View style={[styles.collectionCover, styles.collectionCoverPlaceholder]}>
                              <Ionicons name="albums-outline" size={36} color="#8E8A9F" />
                            </View>
                          )}
                          <Text style={styles.collectionCardTitle} numberOfLines={2}>
                            {col.title}
                          </Text>
                          <View style={styles.collectionMetaRow}>
                            <Text style={styles.collectionItemCountText}>{`${col.itemCount || 0} Items`}</Text>
                            <Text style={styles.collectionLikesText}>{`${col.likesCount || 0} Likes`}</Text>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </ScrollView>
                ) : (
                  <View style={styles.collectionEmptyCard}>
                    <Ionicons name="albums-outline" size={32} color="#8E8A9F" style={{ marginBottom: 8 }} />
                    <Text style={styles.collectionEmptyTitle}>No public collections yet.</Text>
                    <Text style={styles.collectionEmptySub}>Be the first to create one.</Text>
                    <TouchableOpacity
                      style={styles.createCollectionSmallBtn}
                      onPress={openCollectionModal}
                      activeOpacity={0.8}
                    >
                      <Ionicons name="add" size={16} color="#FFFFFF" style={{ marginRight: 6 }} />
                      <Text style={styles.createCollectionSmallBtnText}>Create Collection</Text>
                    </TouchableOpacity>
                  </View>
                )}
              </View>

              {/* ── 14. Ticket Information (Only when genuinely available) ── */}
              {movie.inTheaters && movie.bookingProviders && movie.bookingProviders.length > 0 ? (
                <View style={styles.sectionBlock}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.sectionHeading}>Tickets On</Text>
                    <TouchableOpacity onPress={() => Linking.openURL('https://in.bookmyshow.com')}>
                      <Text style={styles.reportText}>Report?</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.ticketProvidersGrid}>
                    {movie.bookingProviders.map((provider, pIdx) => {
                      const isBms = provider.name.toLowerCase().includes('bookmyshow');
                      return (
                        <TouchableOpacity
                          key={pIdx}
                          style={styles.ticketCard}
                          onPress={() => Linking.openURL(provider.url).catch(() => {})}
                          activeOpacity={0.85}
                        >
                          <View style={styles.ticketLogoContainer}>
                            <Image
                              source={
                                isBms
                                  ? require('../../assets/bookmyshow.png')
                                  : require('../../assets/district.png')
                              }
                              style={styles.ticketPlatformLogo}
                              contentFit="contain"
                            />
                          </View>
                          <View style={styles.ticketInfoCol}>
                            <Text style={styles.ticketPlatformName}>{provider.name}</Text>
                            <Text style={styles.ticketStatusSub}>Advance Booking Open</Text>
                          </View>
                          <Ionicons
                            name="arrow-forward-outline"
                            size={16}
                            color="#A8A2BF"
                            style={{ transform: [{ rotate: '-45deg' }] }}
                          />
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ) : null}
            </>
          ) : (
            <>
              {/* ── RELEASED SCREEN CONTENT ── */}
              {/* ── 4. Action Buttons: Full Purple Mark as Watched, then 50-50 Collections & Watch Later ── */}
              <View style={styles.actionButtonsContainer}>
                <TouchableOpacity
                  style={[styles.primaryPurpleButton, isWatched && styles.primaryPurpleButtonActive]}
                  onPress={handleToggleWatched}
                  activeOpacity={0.85}
                >
                  <Ionicons
                    name={isWatched ? 'checkmark-circle' : 'eye-outline'}
                    size={18}
                    color="#FFFFFF"
                    style={{ marginRight: 8 }}
                  />
                  <Text style={styles.primaryPurpleButtonText}>
                    {isWatched ? 'Marked as Watched' : 'Mark as Watched'}
                  </Text>
                </TouchableOpacity>

                <View style={styles.subButtonsRow}>
                  <TouchableOpacity
                    style={[styles.halfButton, isItemInAnyCollection && styles.halfButtonActive]}
                    onPress={openCollectionModal}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={isItemInAnyCollection ? 'bookmark' : 'bookmark-outline'}
                      size={16}
                      color={isItemInAnyCollection ? '#A855F7' : '#FFFFFF'}
                      style={{ marginRight: 8 }}
                    />
                    <Text style={styles.halfButtonText}>
                      {isItemInAnyCollection ? 'In Collection' : 'Collections'}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={[styles.halfButton, isWatchlist && styles.halfButtonActive]}
                    onPress={handleToggleWatchlist}
                    activeOpacity={0.8}
                  >
                    <Ionicons
                      name={isWatchlist ? 'time' : 'time-outline'}
                      size={16}
                      color={isWatchlist ? '#A855F7' : '#FFFFFF'}
                      style={{ marginRight: 8 }}
                    />
                    <Text style={styles.halfButtonText}>
                      {isWatchlist ? 'Saved' : 'Watch Later'}
                    </Text>
                  </TouchableOpacity>
                </View>
              </View>

              {/* ── 5. Overview & Keyword Tags ── */}
              <View style={styles.sectionBlock}>
                <Text style={styles.sectionHeading}>Overview</Text>
                <Text style={styles.overviewBodyText}>{movie.overview || 'No synopsis available for this title.'}</Text>

                {movie.tags && movie.tags.length > 0 ? (
                  <View style={styles.tagsContainer}>
                    {movie.tags.map((tag, idx) => (
                      <View key={idx} style={styles.tagChip}>
                        <Text style={styles.tagChipText}>{tag}</Text>
                      </View>
                    ))}
                  </View>
                ) : null}
              </View>

              {/* ── 6. "Tickets On" Section (Verified Theater Availability Only) ── */}
              {movie.inTheaters && movie.bookingProviders && movie.bookingProviders.length > 0 ? (
                <View style={styles.sectionBlock}>
                  <View style={styles.rowBetween}>
                    <Text style={styles.sectionHeading}>Tickets On</Text>
                    <TouchableOpacity onPress={() => Linking.openURL('https://in.bookmyshow.com')}>
                      <Text style={styles.reportText}>Report?</Text>
                    </TouchableOpacity>
                  </View>

                  <View style={styles.ticketProvidersGrid}>
                    {movie.bookingProviders.map((provider, pIdx) => {
                      const isBms = provider.name.toLowerCase().includes('bookmyshow');
                      return (
                        <TouchableOpacity
                          key={pIdx}
                          style={styles.ticketCard}
                          onPress={() => Linking.openURL(provider.url).catch(() => {})}
                          activeOpacity={0.85}
                        >
                          <View style={styles.ticketLogoContainer}>
                            <Image
                              source={
                                isBms
                                  ? require('../../assets/bookmyshow.png')
                                  : require('../../assets/district.png')
                              }
                              style={styles.ticketPlatformLogo}
                              contentFit="contain"
                            />
                          </View>
                          <View style={styles.ticketInfoCol}>
                            <Text style={styles.ticketPlatformName}>{provider.name}</Text>
                            <Text style={styles.ticketStatusSub}>In Theatres Now</Text>
                          </View>
                          <Ionicons
                            name="arrow-forward-outline"
                            size={16}
                            color="#A8A2BF"
                            style={{ transform: [{ rotate: '-45deg' }] }}
                          />
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ) : null}

              {/* ── Watch Online (OTT Streaming Providers for TV & Movies) ── */}
              {renderWatchOnlineSection()}

              {/* ── Seasons Section (TV Series Only) ── */}
              {renderSeasonsSection()}

              {/* ── 7. Cast Details ── */}
              {renderCastSection()}

              {/* ── 8. Crew Details ── */}
              {renderCrewSection()}

              {/* ── Production House ── */}
              {renderProductionHousesSection()}

          {/* ── 9. Cineverse Meter (Mathematical SVG Gauge & Real Sentiment Distribution) ── */}
          <View style={styles.sectionBlock}>
            <View style={styles.rowBetween}>
              <Text style={styles.sectionHeading}>
                {isTvSeries && selectedSeasonNumber != null
                  ? `Cineverse Meter – Season ${selectedSeasonNumber}`
                  : 'Cineverse Meter'}
              </Text>
              <TouchableOpacity onPress={handleShare}>
                <Ionicons name="share-social-outline" size={18} color="#FFFFFF" />
              </TouchableOpacity>
            </View>

            {meter.totalVotes === 0 ? (
              <View style={styles.emptyMeterBox}>
                <Ionicons name="speedometer-outline" size={36} color="#6B7280" style={{ marginBottom: 8 }} />
                <Text style={styles.emptyMeterTitle}>
                  {isTvSeries && selectedSeasonNumber != null
                    ? `No audience ratings yet for Season ${selectedSeasonNumber}.`
                    : 'No audience ratings yet.'}
                </Text>
                <Text style={styles.emptyMeterSubtitle}>Be the first to share your opinion.</Text>
              </View>
            ) : (
              <View style={styles.meterContainer}>
                {/* Mathematical Semicircular SVG Gauge Arch */}
                <View style={styles.gaugeWrapper}>
                  {(() => {
                    const R = 88;
                    const C = Math.PI * R; // ~276.46
                    const arcD = 'M 32 115 A 88 88 0 0 1 208 115';

                    const pSkip = meter.breakdown.skip.percentage;
                    const pTimepass = meter.breakdown.timepass.percentage;
                    const pGoForIt = meter.breakdown.go_for_it.percentage;
                    const pPerfection = meter.breakdown.perfection.percentage;

                    const lenSkip = (pSkip / 100) * C;
                    const lenTimepass = (pTimepass / 100) * C;
                    const lenGoForIt = (pGoForIt / 100) * C;
                    const lenPerfection = (pPerfection / 100) * C;

                    const offSkip = 0;
                    const offTimepass = lenSkip;
                    const offGoForIt = lenSkip + lenTimepass;
                    const offPerfection = lenSkip + lenTimepass + lenGoForIt;

                    let dominantColor = '#10B981';
                    if (meter.dominantCategory === 'perfection') dominantColor = '#A855F7';
                    else if (meter.dominantCategory === 'timepass') dominantColor = '#FBBF24';
                    else if (meter.dominantCategory === 'skip') dominantColor = '#FF4D6D';

                    return (
                      <>
                        <Svg width={240} height={125} viewBox="0 0 240 125">
                          {/* Base Track */}
                          <Path d={arcD} fill="none" stroke="#221E36" strokeWidth={15} strokeLinecap="round" />

                          {/* Skip (Pink/Red) */}
                          {lenSkip > 0 && (
                            <Path
                              d={arcD}
                              fill="none"
                              stroke="#FF4D6D"
                              strokeWidth={15}
                              strokeDasharray={`${lenSkip} ${C}`}
                              strokeDashoffset={-offSkip}
                            />
                          )}

                          {/* Timepass (Yellow) */}
                          {lenTimepass > 0 && (
                            <Path
                              d={arcD}
                              fill="none"
                              stroke="#FBBF24"
                              strokeWidth={15}
                              strokeDasharray={`${lenTimepass} ${C}`}
                              strokeDashoffset={-offTimepass}
                            />
                          )}

                          {/* Go For It (Green) */}
                          {lenGoForIt > 0 && (
                            <Path
                              d={arcD}
                              fill="none"
                              stroke="#10B981"
                              strokeWidth={15}
                              strokeDasharray={`${lenGoForIt} ${C}`}
                              strokeDashoffset={-offGoForIt}
                            />
                          )}

                          {/* Perfection (Purple) */}
                          {lenPerfection > 0 && (
                            <Path
                              d={arcD}
                              fill="none"
                              stroke="#A855F7"
                              strokeWidth={15}
                              strokeDasharray={`${lenPerfection} ${C}`}
                              strokeDashoffset={-offPerfection}
                            />
                          )}
                        </Svg>

                        {/* Center score readout */}
                        <View style={styles.gaugeCenterCutout}>
                          <Text style={[styles.gaugeScoreBig, { color: dominantColor }]}>{`${meter.score}%`}</Text>
                          <Text style={styles.gaugeVotesText}>{`${meter.positiveVotes}/${meter.totalVotes} Votes`}</Text>
                        </View>
                      </>
                    );
                  })()}
                </View>

                {/* Legend with exact real database percentages */}
                <View style={styles.legendContainer}>
                  <View style={styles.legendRow}>
                    <View style={styles.legendLeft}>
                      <View style={[styles.legendDot, { backgroundColor: '#A855F7' }]} />
                      <Text style={styles.legendLabel}>Perfection</Text>
                    </View>
                    <Text style={styles.legendValue}>{`${meter.breakdown.perfection.percentage}%`}</Text>
                  </View>

                  <View style={styles.legendRow}>
                    <View style={styles.legendLeft}>
                      <View style={[styles.legendDot, { backgroundColor: '#10B981' }]} />
                      <Text style={styles.legendLabel}>Go for it</Text>
                    </View>
                    <Text style={styles.legendValue}>{`${meter.breakdown.go_for_it.percentage}%`}</Text>
                  </View>

                  <View style={styles.legendRow}>
                    <View style={styles.legendLeft}>
                      <View style={[styles.legendDot, { backgroundColor: '#FBBF24' }]} />
                      <Text style={styles.legendLabel}>Timepass</Text>
                    </View>
                    <Text style={styles.legendValue}>{`${meter.breakdown.timepass.percentage}%`}</Text>
                  </View>

                  <View style={styles.legendRow}>
                    <View style={styles.legendLeft}>
                      <View style={[styles.legendDot, { backgroundColor: '#FF4D6D' }]} />
                      <Text style={styles.legendLabel}>Skip</Text>
                    </View>
                    <Text style={styles.legendValue}>{`${meter.breakdown.skip.percentage}%`}</Text>
                  </View>
                </View>
              </View>
            )}
          </View>

          {/* ── 10. Write a Review Section (Genuine Logged-in User & Edit Support) ── */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionHeading}>Write a Review</Text>
            {isTvSeries && selectedSeasonNumber != null && (
              <Text style={styles.writeReviewContextSubtitle}>
                {`${movie.title} – Season ${selectedSeasonNumber}`}
              </Text>
            )}

            <View style={styles.writeReviewCard}>
              {/* User Avatar & Username */}
              <View style={styles.writeUserRow}>
                {currentUser?.picture ? (
                  <Image
                    source={{ uri: currentUser.picture }}
                    style={styles.writeUserAvatar}
                    contentFit="cover"
                    cachePolicy="memory-disk"
                    transition={150}
                  />
                ) : (
                  <View style={styles.userInitialsCircle}>
                    <Text style={styles.userInitialsText}>
                      {(currentUser?.username || 'U').slice(0, 2).toUpperCase()}
                    </Text>
                  </View>
                )}
                <Text style={styles.writeUsername}>{`@${currentUser?.username || 'user'}`}</Text>
              </View>

              {/* 4 Verdict Selector Pills */}
              <View style={styles.verdictPillsRow}>
                <TouchableOpacity
                  style={[styles.verdictPill, selectedVerdict === 'skip' && styles.verdictPillSkipActive]}
                  onPress={() => setSelectedVerdict('skip')}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.verdictPillText, selectedVerdict === 'skip' && styles.verdictPillTextActive]}>Skip</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.verdictPill, selectedVerdict === 'timepass' && styles.verdictPillTimepassActive]}
                  onPress={() => setSelectedVerdict('timepass')}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.verdictPillText, selectedVerdict === 'timepass' && styles.verdictPillTextDarkActive]}>Timepass</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.verdictPill, selectedVerdict === 'go_for_it' && styles.verdictPillGoForItActive]}
                  onPress={() => setSelectedVerdict('go_for_it')}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.verdictPillText, selectedVerdict === 'go_for_it' && styles.verdictPillTextDarkActive]}>Go for it</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[styles.verdictPill, selectedVerdict === 'perfection' && styles.verdictPillPerfectionActive]}
                  onPress={() => setSelectedVerdict('perfection')}
                  activeOpacity={0.8}
                >
                  <Text style={[styles.verdictPillText, selectedVerdict === 'perfection' && styles.verdictPillTextActive]}>Perfection</Text>
                </TouchableOpacity>
              </View>

              {/* Multiline Review Text Area with 1000 Character Counter */}
              <TextInput
                style={styles.reviewTextInput}
                placeholder="Write your review here..."
                placeholderTextColor="#6B7280"
                multiline
                numberOfLines={4}
                maxLength={1000}
                value={reviewInput}
                onChangeText={setReviewInput}
              />
              <Text style={styles.charCountText}>{`${reviewInput.length}/1000`}</Text>

              {/* Post Button */}
              <View style={styles.postButtonRow}>
                <TouchableOpacity
                  style={styles.postPillButton}
                  onPress={handlePostReview}
                  disabled={isSubmittingReview || !reviewInput.trim()}
                  activeOpacity={0.85}
                >
                  {isSubmittingReview ? (
                    <ActivityIndicator size="small" color="#000000" />
                  ) : (
                    <Text style={styles.postPillButtonText}>
                      {existingReviewId ? 'Update' : 'Post'}
                    </Text>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          </View>

          {/* ── 11 & 12. User Reviews Section (Genuine Database Reviews Only) ── */}
          <View style={styles.sectionBlock}>
            <Text style={styles.sectionHeading}>
              {isTvSeries && selectedSeasonNumber != null
                ? `User Reviews – Season ${selectedSeasonNumber}`
                : 'User Reviews'}
            </Text>

            {/* Filter Pills Row */}
            <View style={styles.reviewFilterRow}>
              <TouchableOpacity
                style={styles.filterChip}
                onPress={() => {
                  setSortBy(sortBy === 'liked' ? 'recent' : 'liked');
                  setVisibleReviewCount(INITIAL_REVIEWS_CAP);
                }}
                activeOpacity={0.8}
              >
                <Ionicons name="swap-vertical" size={13} color="#FFFFFF" style={{ marginRight: 4 }} />
                <Text style={styles.filterChipText}>{sortBy === 'liked' ? 'Most Liked' : 'Recent'}</Text>
                <Ionicons name="chevron-down" size={12} color="#FFFFFF" style={{ marginLeft: 4 }} />
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.filterChip, showSpoilersGlobal && styles.filterChipActive]}
                onPress={() => setShowSpoilersGlobal(!showSpoilersGlobal)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={showSpoilersGlobal ? 'checkbox' : 'square-outline'}
                  size={14}
                  color={showSpoilersGlobal ? '#A855F7' : '#9CA3AF'}
                  style={{ marginRight: 5 }}
                />
                <Text style={styles.filterChipText}>Show Spoilers</Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[styles.filterChip, followingOnly && styles.filterChipActive]}
                onPress={() => setFollowingOnly(!followingOnly)}
                activeOpacity={0.8}
              >
                <Ionicons
                  name={followingOnly ? 'checkbox' : 'square-outline'}
                  size={14}
                  color={followingOnly ? '#A855F7' : '#9CA3AF'}
                  style={{ marginRight: 5 }}
                />
                <Text style={styles.filterChipText}>Following Only</Text>
              </TouchableOpacity>
            </View>

            {/* Reviews List */}
            <View style={styles.reviewsListContainer}>
              {filteredReviews.length === 0 ? (
                <View style={styles.emptyReviewsContainer}>
                  <Ionicons name="chatbubbles-outline" size={32} color="#6B7280" style={{ marginBottom: 8 }} />
                  <Text style={styles.emptyReviewsTitle}>
                    {isTvSeries && selectedSeasonNumber != null
                      ? `No reviews yet for Season ${selectedSeasonNumber}.`
                      : 'No reviews yet.'}
                  </Text>
                  <Text style={styles.emptyReviewsSubtitle}>Be the first to share your opinion!</Text>
                </View>
              ) : (
                <>
                  {visibleReviews.map((rev) => {
                    const isExpanded = !!expandedReviews[rev._id];
                    const isSpoilerVisible = Boolean(showSpoilersGlobal || unmaskedSpoilers[rev._id]);

                    const wasInitiallyLiked = currentUser?._id && Array.isArray(rev.likes)
                      ? rev.likes.some((u: any) => (u._id || u).toString() === currentUser._id.toString())
                      : false;
                    const isLiked = likedReviews[rev._id] !== undefined ? !!likedReviews[rev._id] : wasInitiallyLiked;
                    const rawCount = rev.likes?.length || 0;
                    const likeCount = Math.max(0, rawCount + (isLiked ? (wasInitiallyLiked ? 0 : 1) : (wasInitiallyLiked ? -1 : 0)));

                    return (
                      <ReviewCardItem
                        key={rev._id}
                        rev={rev}
                        isExpanded={isExpanded}
                        isSpoilerVisible={isSpoilerVisible}
                        isLiked={isLiked}
                        likeCount={likeCount}
                        onUnmaskSpoiler={handleUnmaskSpoiler}
                        onExpandReview={handleExpandReview}
                        onLikeReview={handleLikeReview}
                        onOpenComments={openCommentsModal}
                      />
                    );
                  })}
                  {filteredReviews.length > visibleReviewCount && (
                    <TouchableOpacity
                      style={styles.showMoreReviewsButton}
                      onPress={() => setVisibleReviewCount((c) => c + INITIAL_REVIEWS_CAP)}
                      activeOpacity={0.8}
                    >
                      <Text style={styles.showMoreReviewsText}>Show more reviews</Text>
                      <Ionicons name="chevron-down" size={15} color="#C4B5FD" style={{ marginLeft: 6 }} />
                    </TouchableOpacity>
                  )}
                </>
              )}
            </View>
          </View>
        </>
      )}

          <View style={{ height: 40 }} />
          </View>
        </ScrollView>
      ) : null}

      {renderCollectionModal()}
      {renderCommentsModal()}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#07050E',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 24,
  },
  loadingText: {
    marginTop: 12,
    color: '#8E8A9F',
    fontSize: 14,
    fontWeight: '500',
  },
  errorTitle: {
    fontSize: 18,
    fontWeight: '700',
    color: '#FFFFFF',
    marginTop: 12,
  },
  errorSubtitle: {
    fontSize: 13,
    color: '#8E8A9F',
    marginTop: 6,
    textAlign: 'center',
  },
  retryButton: {
    marginTop: 20,
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 20,
    paddingVertical: 10,
    borderRadius: 8,
  },
  retryText: {
    color: '#FFFFFF',
    fontWeight: '600',
  },

  // ── Floating Top Bar ──
  topFloatBar: {
    position: 'absolute',
    left: 16,
    right: 16,
    zIndex: 99,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  iconCircleButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: 'rgba(10, 8, 20, 0.65)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.15)',
    justifyContent: 'center',
    alignItems: 'center',
  },

  scrollView: {
    flex: 1,
  },
  scrollContent: {
    paddingBottom: 40,
  },
  detailContentWrap: {
    width: '100%',
    maxWidth: 1080,
    alignSelf: 'center',
  },

  // ── 1. Hero Backdrop & Trailer Pill ──
  backdropContainer: {
    width: '100%',
    height: 280,
    position: 'relative',
  },
  backdropContainerDesktop: {
    borderBottomLeftRadius: 18,
    borderBottomRightRadius: 18,
    overflow: 'hidden',
  },
  backdropImage: {
    width: '100%',
    height: '100%',
  },
  backdropPlaceholder: {
    backgroundColor: '#12101E',
    justifyContent: 'center',
    alignItems: 'center',
  },
  backdropGradient: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 160,
  },
  trailerButtonPill: {
    position: 'absolute',
    bottom: 20,
    right: 16,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: 'rgba(18, 16, 28, 0.8)',
    borderWidth: 1,
    borderColor: 'rgba(255, 255, 255, 0.25)',
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    zIndex: 10,
  },
  trailerButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },

  // ── 2 & 3. Poster & 2x2 Header Info ──
  headerInfoSection: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginTop: 12,
    gap: 14,
    alignItems: 'flex-start',
  },
  headerInfoSectionTablet: {
    paddingHorizontal: 24,
    marginTop: -44,
    gap: 20,
    zIndex: 12,
  },
  posterCard: {
    width: 105,
    height: 155,
    borderRadius: 12,
    backgroundColor: '#161423',
    borderWidth: 1.5,
    borderColor: '#2D2845',
  },
  posterCardTablet: {
    width: 140,
    height: 210,
    borderRadius: 14,
  },
  titleColumn: {
    flex: 1,
    gap: 4,
  },
  metaTopLine: {
    fontSize: 12,
    fontWeight: '600',
    color: '#8E8A9F',
    marginBottom: 2,
  },
  movieTitle: {
    fontSize: 19,
    fontWeight: '800',
    color: '#FFFFFF',
    lineHeight: 25,
    marginBottom: 8,
  },
  movieTitleTablet: {
    fontSize: 24,
    lineHeight: 30,
  },
  gridDetails2x2: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    rowGap: 8,
  },
  detailItem: {
    width: '50%',
    paddingRight: 6,
  },
  detailLabel: {
    fontSize: 10.5,
    color: '#8E8A9F',
    fontWeight: '500',
    marginBottom: 2,
  },
  detailValue: {
    fontSize: 12.5,
    color: '#FFFFFF',
    fontWeight: '700',
  },

  // ── 4. Action Buttons ──
  actionButtonsContainer: {
    paddingHorizontal: 16,
    marginTop: 22,
    gap: 10,
  },
  primaryPurpleButton: {
    backgroundColor: '#8B5CF6',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 24,
  },
  primaryPurpleButtonActive: {
    backgroundColor: '#10B981',
  },
  primaryPurpleButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  subButtonsRow: {
    flexDirection: 'row',
    gap: 10,
  },
  halfButton: {
    flex: 1,
    backgroundColor: '#161423',
    borderWidth: 1,
    borderColor: '#2D2845',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 12,
    borderRadius: 20,
  },
  halfButtonActive: {
    borderColor: '#8B5CF6',
    backgroundColor: '#1F1B36',
  },
  halfButtonText: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '600',
  },

  // ── Generic Section Block ──
  sectionBlock: {
    paddingHorizontal: 16,
    marginTop: 26,
  },
  sectionHeading: {
    fontSize: 17,
    fontWeight: '800',
    color: '#FFFFFF',
    letterSpacing: -0.2,
  },
  rowBetween: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 12,
  },

  // ── 5. Overview ──
  overviewBodyText: {
    fontSize: 13.5,
    lineHeight: 21,
    color: '#A8A2BF',
    fontWeight: '400',
  },
  tagsContainer: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 12,
  },
  tagChip: {
    backgroundColor: '#161423',
    borderWidth: 1,
    borderColor: '#2D2845',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
  },
  tagChipText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '600',
  },

  // ── 6. "Tickets On" ──
  reportText: {
    fontSize: 12,
    color: '#8E8A9F',
    fontWeight: '500',
  },
  ticketProvidersGrid: {
    gap: 10,
  },
  ticketCard: {
    backgroundColor: '#12101E',
    borderWidth: 1,
    borderColor: '#241F38',
    borderRadius: 14,
    flexDirection: 'row',
    alignItems: 'center',
    padding: 12,
  },
  ticketLogoContainer: {
    width: 40,
    height: 40,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
    padding: 3,
  },
  ticketPlatformLogo: {
    width: '100%',
    height: '100%',
  },
  ticketInfoCol: {
    flex: 1,
  },
  ticketPlatformName: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  ticketStatusSub: {
    color: '#10B981',
    fontSize: 11,
    fontWeight: '600',
    marginTop: 2,
  },

  // ── 7 & 8. Cast & Crew Horizontal Scroll ──
  chevronPair: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  avatarListContent: {
    gap: 16,
    paddingVertical: 6,
  },
  personCard: {
    width: 92,
    alignItems: 'center',
    gap: 6,
  },
  circleAvatar: {
    width: 84,
    height: 84,
    borderRadius: 42,
    backgroundColor: '#1C192E',
  },
  avatarPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  personName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
    textAlign: 'center',
    width: 92,
  },
  personRole: {
    fontSize: 11.5,
    color: '#8E8A9F',
    textAlign: 'center',
    width: 92,
  },
  crewRoleText: {
    fontSize: 11.5,
    color: '#38BDF8',
    fontWeight: '600',
    textAlign: 'center',
    width: 92,
  },

  // Production House
  productionHouseCard: {
    backgroundColor: '#12101E',
    borderWidth: 1,
    borderColor: '#241F38',
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 10,
  },
  productionHouseText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },

  // ── 9. Cineverse Meter ──
  meterContainer: {
    backgroundColor: '#0F0D1B',
    borderWidth: 1,
    borderColor: '#241F38',
    borderRadius: 16,
    padding: 18,
    alignItems: 'center',
    marginTop: 10,
  },
  emptyMeterBox: {
    backgroundColor: '#0F0D1B',
    borderWidth: 1,
    borderColor: '#241F38',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 10,
  },
  emptyMeterTitle: {
    fontSize: 15,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emptyMeterSubtitle: {
    fontSize: 12.5,
    color: '#8E8A9F',
    marginTop: 4,
  },
  gaugeWrapper: {
    width: 240,
    height: 125,
    alignItems: 'center',
    justifyContent: 'flex-start',
    position: 'relative',
    marginTop: 4,
  },
  gaugeCenterCutout: {
    position: 'absolute',
    bottom: 4,
    alignItems: 'center',
  },
  gaugeScoreBig: {
    fontSize: 34,
    fontWeight: '800',
  },
  gaugeVotesText: {
    fontSize: 12,
    color: '#8E8A9F',
    fontWeight: '600',
    marginTop: 2,
  },
  legendContainer: {
    width: '100%',
    marginTop: 20,
    gap: 10,
    borderTopWidth: 1,
    borderTopColor: '#1E1A2E',
    paddingTop: 16,
  },
  legendRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  legendLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  legendDot: {
    width: 8,
    height: 8,
    borderRadius: 4,
  },
  legendLabel: {
    fontSize: 12.5,
    fontWeight: '600',
    color: '#FFFFFF',
  },
  legendValue: {
    fontSize: 12.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },

  // ── 10. Write a Review ──
  writeReviewCard: {
    backgroundColor: '#0F0D1B',
    borderWidth: 1,
    borderColor: '#241F38',
    borderRadius: 16,
    padding: 16,
    marginTop: 10,
  },
  writeUserRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginBottom: 14,
  },
  writeUserAvatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  userInitialsCircle: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: '#374151',
    justifyContent: 'center',
    alignItems: 'center',
  },
  userInitialsText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 12,
  },
  writeUsername: {
    fontSize: 13.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  verdictPillsRow: {
    flexDirection: 'row',
    backgroundColor: '#181528',
    borderRadius: 24,
    padding: 3,
    marginBottom: 14,
  },
  verdictPill: {
    flex: 1,
    paddingVertical: 7,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  verdictPillSkipActive: {
    backgroundColor: '#FF4D6D',
  },
  verdictPillTimepassActive: {
    backgroundColor: '#FBBF24',
  },
  verdictPillGoForItActive: {
    backgroundColor: '#10B981',
  },
  verdictPillPerfectionActive: {
    backgroundColor: '#8B5CF6',
  },
  verdictPillText: {
    fontSize: 11,
    fontWeight: '600',
    color: '#8E8A9F',
  },
  verdictPillTextActive: {
    color: '#FFFFFF',
    fontWeight: '700',
  },
  verdictPillTextDarkActive: {
    color: '#07050E',
    fontWeight: '700',
  },
  reviewTextInput: {
    color: '#FFFFFF',
    fontSize: 13.5,
    minHeight: 70,
    textAlignVertical: 'top',
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: '#241F38',
  },
  charCountText: {
    fontSize: 10,
    color: '#6B7280',
    textAlign: 'right',
    marginTop: 6,
  },
  postButtonRow: {
    alignItems: 'flex-end',
    marginTop: 10,
  },
  postPillButton: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 22,
    paddingVertical: 8,
    borderRadius: 20,
    minWidth: 70,
    alignItems: 'center',
  },
  postPillButtonText: {
    color: '#07050E',
    fontWeight: '700',
    fontSize: 12.5,
  },

  // ── 11 & 12. User Reviews Feed ──
  reviewFilterRow: {
    flexDirection: 'row',
    gap: 8,
    marginVertical: 12,
  },
  filterChip: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12101E',
    borderWidth: 1,
    borderColor: '#241F38',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 16,
  },
  filterChipActive: {
    borderColor: '#8B5CF6',
  },
  filterChipText: {
    color: '#FFFFFF',
    fontSize: 11.5,
    fontWeight: '600',
  },
  reviewsListContainer: {
    gap: 14,
    marginTop: 4,
  },
  emptyReviewsContainer: {
    backgroundColor: '#0F0D1B',
    borderWidth: 1,
    borderColor: '#241F38',
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  emptyReviewsTitle: {
    fontSize: 14.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  emptyReviewsSubtitle: {
    fontSize: 12,
    color: '#8E8A9F',
    marginTop: 4,
  },
  userReviewItem: {
    backgroundColor: '#0F0D1B',
    borderWidth: 1,
    borderColor: '#241F38',
    borderRadius: 14,
    padding: 14,
  },
  reviewUserLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  reviewUserAvatar: {
    width: 36,
    height: 36,
    borderRadius: 18,
    backgroundColor: '#1F1B36',
  },
  reviewAvatarText: {
    color: '#FFFFFF',
    fontWeight: '700',
    fontSize: 13,
  },
  reviewAuthorName: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  reviewTimeAgo: {
    fontSize: 10.5,
    color: '#8E8A9F',
    marginTop: 2,
  },
  verdictBadgeSmall: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  verdictBadgeSmallText: {
    fontSize: 11,
    fontWeight: '700',
  },
  reviewBodyContainer: {
    marginTop: 10,
  },
  reviewBodyText: {
    fontSize: 13,
    lineHeight: 19,
    color: '#D1D5DB',
  },
  moreExpanderText: {
    fontSize: 12,
    color: '#8E8A9F',
    fontWeight: '600',
    marginTop: 4,
  },
  spoilerBox: {
    backgroundColor: '#1C192E',
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
    marginTop: 10,
    gap: 8,
  },
  spoilerHiddenText: {
    fontSize: 12,
    color: '#8E8A9F',
  },
  showSpoilerPill: {
    backgroundColor: 'rgba(255, 255, 255, 0.1)',
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  showSpoilerPillText: {
    fontSize: 11,
    color: '#FFFFFF',
    fontWeight: '600',
  },
  reviewActionFooter: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 20,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: '#1A1728',
  },
  actionCountItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  actionCountText: {
    fontSize: 12,
    color: '#D1D5DB',
    fontWeight: '500',
  },

  // ── Upcoming Screen Styles ──
  interestedButtonWrapper: {
    marginHorizontal: 16,
    marginTop: 18,
    borderRadius: 24,
    overflow: 'hidden',
  },
  interestedGradient: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: 24,
  },
  interestedButtonText: {
    color: '#FFFFFF',
    fontSize: 15,
    fontWeight: '700',
  },
  outlinedCollectionButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#110F1F',
    borderWidth: 1,
    borderColor: '#26213D',
    borderRadius: 24,
    paddingVertical: 13,
    marginHorizontal: 16,
    marginTop: 10,
  },
  outlinedCollectionButtonText: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  releaseCard: {
    backgroundColor: '#110F1F',
    borderWidth: 1,
    borderColor: '#242038',
    borderRadius: 16,
    padding: 16,
    marginHorizontal: 16,
    marginTop: 18,
  },
  releaseCardTopRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 6,
  },
  releaseCardBadge: {
    fontSize: 13,
    fontWeight: '600',
    color: '#9CA3AF',
  },
  countdownBadge: {
    backgroundColor: '#1E1933',
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 8,
  },
  countdownBadgeText: {
    fontSize: 11,
    fontWeight: '700',
    color: '#FF6B2C',
  },
  releaseCardDate: {
    fontSize: 18,
    fontWeight: '800',
    color: '#FFFFFF',
    marginBottom: 14,
  },
  releaseCardBottomRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  flameInterestedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
  flameInterestedText: {
    fontSize: 13,
    fontWeight: '700',
    color: '#FF6B2C',
  },
  cardShareButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 8,
    backgroundColor: '#1B172E',
  },
  cardShareText: {
    fontSize: 12,
    fontWeight: '600',
    color: '#9CA3AF',
  },
  circularCheckButton: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: '#1B172E',
    alignItems: 'center',
    justifyContent: 'center',
  },
  circularCheckButtonActive: {
    backgroundColor: '#10B981',
  },
  readMoreText: {
    color: '#8B5CF6',
    fontSize: 12.5,
    fontWeight: '600',
    marginTop: 4,
  },
  prodHouseListContent: {
    gap: 10,
    paddingVertical: 4,
  },
  prodHouseChip: {
    backgroundColor: '#161326',
    borderWidth: 1,
    borderColor: '#2F294A',
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 12,
    justifyContent: 'center',
    alignItems: 'center',
    minHeight: 46,
  },
  prodHouseLogoWrapper: {
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
    justifyContent: 'center',
    alignItems: 'center',
  },
  prodHouseLogo: {
    width: 84,
    height: 28,
  },
  prodHouseName: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
    paddingHorizontal: 4,
  },
  collectionScrollContent: {
    gap: 12,
    paddingVertical: 4,
  },
  collectionCard: {
    width: 140,
    backgroundColor: '#110F1F',
    borderWidth: 1,
    borderColor: '#242038',
    borderRadius: 14,
    overflow: 'hidden',
    paddingBottom: 10,
  },
  collectionCover: {
    width: '100%',
    height: 125,
    backgroundColor: '#18152B',
  },
  collectionCoverPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  collectionCardTitle: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
    paddingHorizontal: 8,
    marginTop: 8,
  },
  collectionMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    marginTop: 4,
  },
  collectionItemCountText: {
    fontSize: 11,
    color: '#8E8A9F',
  },
  collectionLikesText: {
    fontSize: 11,
    color: '#8E8A9F',
  },
  collectionEmptyCard: {
    backgroundColor: '#110F1F',
    borderWidth: 1,
    borderColor: '#242038',
    borderRadius: 14,
    padding: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  collectionEmptyTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  collectionEmptySub: {
    color: '#8E8A9F',
    fontSize: 12,
    marginTop: 3,
    marginBottom: 14,
  },
  createCollectionSmallBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#8B5CF6',
    paddingHorizontal: 16,
    paddingVertical: 9,
    borderRadius: 20,
  },
  createCollectionSmallBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },

  // ── Collection Modal Styles ──
  modalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
  },
  modalSheet: {
    backgroundColor: '#0F0D1B',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    borderWidth: 1,
    borderColor: '#292442',
    padding: 20,
    maxHeight: '75%',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 16,
  },
  modalTitle: {
    color: '#FFFFFF',
    fontSize: 17,
    fontWeight: '700',
  },
  modalList: {
    maxHeight: 320,
  },
  modalCollectionRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderBottomColor: '#1F1A30',
  },
  modalCollectionInfo: {
    flex: 1,
  },
  modalCollectionName: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '600',
  },
  modalCollectionSub: {
    color: '#8E8A9F',
    fontSize: 11,
    marginTop: 2,
  },
  modalCheckCircle: {
    width: 24,
    height: 24,
    borderRadius: 12,
    borderWidth: 1.5,
    borderColor: '#4B5563',
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalCheckCircleActive: {
    backgroundColor: '#8B5CF6',
    borderColor: '#8B5CF6',
  },
  modalEmptyText: {
    color: '#8E8A9F',
    fontSize: 13,
    textAlign: 'center',
    marginVertical: 16,
  },
  modalNewSection: {
    marginTop: 18,
    paddingTop: 14,
    borderTopWidth: 1,
    borderTopColor: '#241F38',
  },
  modalNewHeading: {
    color: '#9CA3AF',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 8,
  },
  modalNewRow: {
    flexDirection: 'row',
    gap: 8,
  },
  modalNewInput: {
    flex: 1,
    backgroundColor: '#181528',
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 8,
    color: '#FFFFFF',
    fontSize: 13,
    borderWidth: 1,
    borderColor: '#292442',
  },
  modalNewCreateBtn: {
    backgroundColor: '#8B5CF6',
    borderRadius: 10,
    paddingHorizontal: 14,
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalNewCreateBtnText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },

  // ── TV Series & Seasons Carousel Styles ──
  seasonHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  seasonSortAnchor: {
    position: 'relative',
    zIndex: 99,
  },
  seasonSortPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    backgroundColor: '#161324',
    borderWidth: 1,
    borderColor: '#2D2845',
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 14,
  },
  seasonSortPillText: {
    color: '#C4B5FD',
    fontSize: 11.5,
    fontWeight: '600',
  },
  seasonDropdownMenu: {
    position: 'absolute',
    top: 32,
    right: 0,
    backgroundColor: '#19152B',
    borderWidth: 1,
    borderColor: '#362F52',
    borderRadius: 10,
    paddingVertical: 4,
    minWidth: 130,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.4,
    shadowRadius: 8,
    elevation: 8,
    zIndex: 100,
  },
  seasonDropdownItem: {
    paddingHorizontal: 12,
    paddingVertical: 8,
  },
  seasonDropdownItemActive: {
    backgroundColor: 'rgba(139, 92, 246, 0.15)',
  },
  seasonDropdownItemText: {
    color: '#D1D5DB',
    fontSize: 12,
    fontWeight: '500',
  },
  seasonDropdownItemTextActive: {
    color: '#A855F7',
    fontWeight: '700',
  },
  seasonsListContent: {
    gap: 12,
    paddingVertical: 4,
  },
  seasonCard: {
    width: 148,
    backgroundColor: '#12101E',
    borderWidth: 1,
    borderColor: '#241F38',
    borderRadius: 14,
    overflow: 'hidden',
    paddingBottom: 10,
  },
  seasonCardSelected: {
    borderColor: '#8B5CF6',
    borderWidth: 2,
    backgroundColor: '#171329',
  },
  seasonPosterWrapper: {
    width: '100%',
    height: 190,
    position: 'relative',
    backgroundColor: '#1A1629',
  },
  seasonPosterImg: {
    width: '100%',
    height: '100%',
  },
  seasonPosterPlaceholder: {
    width: '100%',
    height: '100%',
    alignItems: 'center',
    justifyContent: 'center',
  },
  seasonSelectedBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    backgroundColor: '#8B5CF6',
    borderRadius: 12,
    padding: 3,
  },
  seasonCardBody: {
    paddingHorizontal: 8,
    marginTop: 8,
  },
  seasonCardTitle: {
    color: '#FFFFFF',
    fontSize: 13,
    fontWeight: '700',
  },
  seasonCardMeta: {
    color: '#8E8A9F',
    fontSize: 11,
    marginTop: 2,
    fontWeight: '500',
  },
  seasonCardReviews: {
    color: '#A855F7',
    fontSize: 10.5,
    marginTop: 3,
    fontWeight: '600',
  },
  seasonSentimentBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 6,
  },
  seasonSentimentBadgeText: {
    fontSize: 9.5,
    fontWeight: '700',
    color: '#FFFFFF',
  },
  seasonSentimentBadgeEmpty: {
    alignSelf: 'flex-start',
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
    marginTop: 6,
    backgroundColor: '#201C33',
  },
  seasonSentimentBadgeEmptyText: {
    fontSize: 9.5,
    fontWeight: '500',
    color: '#8E8A9F',
  },

  // ── Watch Online (OTT) Styles ──
  watchRegionTag: {
    backgroundColor: '#261F47',
    borderWidth: 1,
    borderColor: '#8B5CF6',
    borderRadius: 8,
    paddingHorizontal: 9,
    paddingVertical: 3,
  },
  watchRegionTagText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontWeight: '700',
    letterSpacing: 0.5,
  },
  watchProvidersGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    marginTop: 10,
  },
  watchProviderCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#12101E',
    borderWidth: 1,
    borderColor: '#241F38',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    minWidth: 140,
    gap: 8,
  },
  providerLogoImg: {
    width: 28,
    height: 28,
    borderRadius: 6,
  },
  providerLogoPlaceholder: {
    width: 28,
    height: 28,
    borderRadius: 6,
    backgroundColor: '#26213D',
    alignItems: 'center',
    justifyContent: 'center',
  },
  providerInfoCol: {
    flex: 1,
  },
  providerNameText: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  providerTypeSub: {
    color: '#10B981',
    fontSize: 10,
    fontWeight: '600',
    marginTop: 1,
  },

  // ── Write Review TV Context ──
  writeReviewContextSubtitle: {
    color: '#A855F7',
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 10,
  },

  // ── Comments Modal Styles ──
  commentsModalOverlay: {
    flex: 1,
  },
  commentsModalBackdrop: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.75)',
    justifyContent: 'flex-end',
  },
  commentsModalSheet: {
    backgroundColor: '#0E0B19',
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '82%',
    minHeight: '48%',
    borderWidth: 1,
    borderColor: '#241F38',
    paddingBottom: 24,
  },
  commentsModalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderBottomWidth: 1,
    borderBottomColor: '#1A1629',
  },
  commentsModalHeaderLeft: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  commentsModalTitle: {
    color: '#FFFFFF',
    fontSize: 16,
    fontWeight: '800',
  },
  commentsCountBadge: {
    backgroundColor: '#261F47',
    paddingHorizontal: 7,
    paddingVertical: 2,
    borderRadius: 10,
    marginLeft: 8,
  },
  commentsCountBadgeText: {
    color: '#C4B5FD',
    fontSize: 11,
    fontWeight: '700',
  },
  originalReviewBanner: {
    backgroundColor: '#141024',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: '#1F1B36',
  },
  originalReviewAuthor: {
    color: '#FFFFFF',
    fontSize: 12.5,
    fontWeight: '700',
  },
  originalReviewVerdict: {
    color: '#A855F7',
    fontSize: 11,
    fontWeight: '700',
  },
  originalReviewText: {
    color: '#9CA3AF',
    fontSize: 12,
    marginTop: 4,
    lineHeight: 16,
  },
  commentsLoadingContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
  },
  commentsLoadingText: {
    color: '#8E8A9F',
    fontSize: 12.5,
    fontWeight: '500',
  },
  commentsEmptyContainer: {
    paddingVertical: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  commentsEmptyTitle: {
    color: '#FFFFFF',
    fontSize: 14,
    fontWeight: '700',
  },
  commentsEmptySubtitle: {
    color: '#8E8A9F',
    fontSize: 12,
    marginTop: 4,
    textAlign: 'center',
    paddingHorizontal: 30,
  },
  commentsListScroll: {
    paddingHorizontal: 16,
    flexGrow: 1,
  },
  commentItemCard: {
    flexDirection: 'row',
    gap: 10,
  },
  commentContentCol: {
    flex: 1,
    backgroundColor: '#141126',
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderWidth: 1,
    borderColor: '#241F38',
  },
  commentMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: 4,
  },
  commentUsername: {
    color: '#FFFFFF',
    fontSize: 12,
    fontWeight: '700',
  },
  commentTimestamp: {
    color: '#6B7280',
    fontSize: 10.5,
  },
  commentBodyText: {
    color: '#E5E7EB',
    fontSize: 12.5,
    lineHeight: 17,
  },
  commentReplyButton: {
    alignSelf: 'flex-start',
    marginTop: 6,
  },
  commentReplyButtonText: {
    color: '#A855F7',
    fontSize: 11,
    fontWeight: '600',
  },
  replyingToBanner: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: '#1A1430',
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderTopWidth: 1,
    borderTopColor: '#2D224E',
  },
  replyingToText: {
    color: '#C4B5FD',
    fontSize: 11.5,
  },
  commentInputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 14,
    paddingTop: 8,
    gap: 10,
  },
  commentTextInput: {
    flex: 1,
    backgroundColor: '#161324',
    borderWidth: 1,
    borderColor: '#2B2642',
    borderRadius: 20,
    paddingHorizontal: 14,
    paddingVertical: 8,
    color: '#FFFFFF',
    fontSize: 13,
    maxHeight: 80,
  },
  commentSendBtn: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: '#8B5CF6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  commentSendBtnDisabled: {
    opacity: 0.4,
  },
  showMoreReviewsButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: '#14141C',
    borderWidth: 1,
    borderColor: '#2B2642',
    borderRadius: 12,
    paddingVertical: 12,
    marginTop: 6,
  },
  showMoreReviewsText: {
    color: '#C4B5FD',
    fontSize: 13,
    fontWeight: '600',
  },
});
