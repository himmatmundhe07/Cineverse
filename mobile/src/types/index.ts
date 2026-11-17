// Core TypeScript types for the entire platform
// Shared between mobile app, server, and admin dashboard

// ── Media ─────────────────────────────────────────────────────────

export type MediaType = 'movie' | 'tv';
export type Industry =
  | 'Bollywood'
  | 'Tollywood'
  | 'Kollywood'
  | 'Mollywood'
  | 'Sandalwood'
  | 'Marathi'
  | 'Bengali'
  | 'Hollywood'
  | 'Korean'
  | 'Japanese'
  | 'International'
  | 'Indian Cinema';

export type VerdictId = 'perfect' | 'go_for_it' | 'timepass' | 'skip_it';

export interface Genre {
  tmdbId: number;
  name: string;
}

export interface MediaRelease {
  country: string;
  type: 'theatrical' | 'ott' | 'digital';
  date: string; // ISO date string
  certification?: string;
  providerId?: number;
  providerName?: string;
  providerLogoPath?: string;
  isVerified: boolean;
  source: 'tmdb' | 'admin' | 'official_announcement';
}

export interface CastMember {
  personId: number;
  name: string;
  character: string;
  profilePath?: string;
  order: number;
}

export interface CrewMember {
  personId: number;
  name: string;
  job: string;
  department: string;
  profilePath?: string;
}

export interface Trailer {
  key: string;        // YouTube video key
  name: string;
  type: 'Trailer' | 'Teaser' | 'Clip' | 'Featurette';
  site: 'YouTube';
  official: boolean;
}

export interface ExternalRatings {
  tmdbAverage?: number;
  tmdbVoteCount?: number;
  imdbRating?: number;
  imdbVoteCount?: number;
}

export interface VerdictCounts {
  perfect: number;
  goForIt: number;
  timepass: number;
  skipIt: number;
}

export interface CommunityStats {
  interestedCount: number;
  averageStars: number;
  totalRatings: number;
  totalReviews: number;
  verdictCounts: VerdictCounts;
  talkOfTheTownScore: number;
}

export interface OttProvider {
  providerId: number;
  providerName: string;
  providerLogoPath: string;
  displayPriority: number;
  link?: string;
}

export interface OttAvailability {
  country: string;
  flatrate?: OttProvider[];   // Subscription streaming
  rent?: OttProvider[];
  buy?: OttProvider[];
}

export interface MediaItem {
  _id: string;
  tmdbId: number;
  imdbId?: string;
  mediaType: MediaType;
  title: string;
  originalTitle: string;
  overview: string;
  tagline?: string;
  posterPath?: string;
  backdropPath?: string;
  runtime?: number;
  status?: string;
  originalLanguage: string;
  spokenLanguages: string[];
  genres: Genre[];
  industry: Industry;
  originCountries: string[];
  releases: MediaRelease[];
  cast: CastMember[];
  crew: CrewMember[];
  trailers: Trailer[];
  budget?: number;
  revenue?: number;
  externalRatings: ExternalRatings;
  communityStats: CommunityStats;
  editorialFlags: {
    isEditorsPick: boolean;
    editorsPickOrder?: number;
    talkOfTheTownOverride: boolean;
  };
  lockedFields: string[];
  lastSyncedAt: string;
  createdAt: string;
  updatedAt: string;
}

// ── Condensed card type for lists/rails (not full detail) ─────────
export interface MediaCard {
  _id: string;
  tmdbId: number;
  mediaType: MediaType;
  title: string;
  posterPath?: string;
  backdropPath?: string;
  releaseDate?: string;
  releaseYear?: number;
  industry: Industry;
  originalLanguage: string;
  genres: string[];
  communityStats: Pick<CommunityStats, 'interestedCount' | 'averageStars' | 'totalRatings'>;
  editorialFlags: {
    isEditorsPick: boolean;
    talkOfTheTownOverride: boolean;
  };
  customTag?: string;
  // Injected client-side from user interaction state
  userInteraction?: UserMediaInteraction;
}

// ── User ──────────────────────────────────────────────────────────

export interface TasteProfile {
  industryWeights: Record<string, number>;
  genreWeights: Record<string, number>;
  topDirectors: number[];
  topActors: number[];
  avgStarGiven: number;
  lastComputedAt: string;
}

export interface UserStats {
  watchedCount: number;
  reviewsCount: number;
  ratingsCount: number;
  followersCount: number;
  followingCount: number;
  collectionsCount: number;
}

export interface User {
  _id: string;
  clerkId: string;
  username: string;
  displayName: string;
  avatarUrl?: string;
  bio?: string;
  region: string;
  preferences: {
    favouriteGenres: string[];
    favouriteIndustries: string[];
    subscribedOtts: string[];
    contentLanguages: string[];
  };
  tasteProfile: TasteProfile;
  stats: UserStats;
  createdAt: string;
}

// ── Reviews & Ratings ─────────────────────────────────────────────

export interface ReviewRating {
  _id: string;
  userId: string;
  mediaId: string;
  author: Pick<User, '_id' | 'username' | 'displayName' | 'avatarUrl'>;
  starRating?: number;      // 0.5–5.0, nullable
  verdict?: VerdictId;
  reviewText?: string;
  hasSpoilers: boolean;
  watchedDate?: string;
  likesCount: number;
  commentsCount: number;
  helpfulScore: number;
  isLikedByMe?: boolean;
  isFlagged: boolean;
  isEdited: boolean;
  createdAt: string;
  updatedAt: string;
}

// ── User-Media Interaction (personal state) ───────────────────────

export interface UserMediaInteraction {
  mediaId: string;
  isInterested: boolean;
  isWatchlisted: boolean;
  isWatched: boolean;
  watchCount: number;
  notifyOnRelease: boolean;
  starRating?: number;
  verdict?: VerdictId;
}

// ── Collections ───────────────────────────────────────────────────

export interface Collection {
  _id: string;
  ownerId: string;
  owner: Pick<User, 'username' | 'displayName' | 'avatarUrl'>;
  title: string;
  description?: string;
  coverImageUrl?: string;
  visibility: 'public' | 'private';
  isRanked: boolean;
  itemCount: number;
  likesCount: number;
  createdAt: string;
  updatedAt: string;
}

// ── API Response Wrappers ─────────────────────────────────────────

export interface PaginatedResponse<T> {
  data: T[];
  page: number;
  totalPages: number;
  totalResults: number;
  hasNextPage: boolean;
}

export interface ApiResponse<T> {
  success: boolean;
  data: T;
  message?: string;
}

// ── Home Screen Data ──────────────────────────────────────────────

export interface DiscoverHomeData {
  mostInterested: MediaCard[];          // Most Interested rail (top 10)
  talkOfTheTown: MediaCard[];           // 2-col grid
  editorsPick: MediaCard[];             // 2-col grid
  netflixSpotlight?: MediaCard[];
  jioHotstarSpotlight?: MediaCard[];
  primeSpotlight?: MediaCard[];
  crunchyrollSpotlight?: MediaCard[];
  sonyLivSpotlight?: MediaCard[];
  trendingToday: MediaCard[];
  trendingThisWeek: MediaCard[];
  popularMovies: MediaCard[];
  popularTvShows: MediaCard[];
  upcomingMovies: MediaCard[];
  recentlyReleased: MediaCard[];
}

