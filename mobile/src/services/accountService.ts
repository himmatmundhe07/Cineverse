import { apiClient } from '../api/client';

export interface UserProfileStats {
  _id: string;
  fullName: string;
  username: string;
  email: string;
  picture?: string;
  bio?: string;
  age?: number;
  phone?: string;
  favoriteGenres?: string[];
  createdAt: string;
  followersCount: number;
  followingCount: number;
  reviewsCount: number;
  publicCollectionsCount: number;
  isFollowing?: boolean;
}

export interface UserReviewItem {
  _id: string;
  tmdbId: number;
  mediaType: 'movie' | 'tv';
  seasonNumber?: number | null;
  movieTitle: string;
  moviePoster?: string | null;
  rating: number;
  verdict: 'perfection' | 'go_for_it' | 'timepass' | 'skip';
  content: string;
  isSpoiler?: boolean;
  createdAt: string;
}

export interface InterestedMediaItem {
  tmdbId: number;
  mediaType: 'movie' | 'tv';
  title: string;
  posterPath?: string | null;
  backdropPath?: string | null;
  releaseDate?: string | null;
  releaseType: string;
  voteAverage?: number;
  interestedAt: string;
}

export interface ContributionItem {
  _id: string;
  type: 'metadata_correction' | 'missing_info' | 'media_suggestion';
  mediaTitle: string;
  tmdbId?: number | null;
  mediaType?: 'movie' | 'tv';
  description: string;
  status: 'pending' | 'approved' | 'rejected';
  adminNotes?: string | null;
  createdAt: string;
}

export interface FollowUserItem {
  _id: string;
  fullName: string;
  username: string;
  picture?: string;
  bio?: string;
}

export interface PersonCreditItem {
  tmdbId: number;
  mediaType: 'movie' | 'tv';
  title: string;
  posterPath?: string | null;
  releaseDate?: string;
  voteAverage?: number;
  voteCount?: number;
  popularity?: number;
  character?: string;
  job?: string;
  department?: string;
  episodeCount?: number;
}

export interface PersonDetails {
  tmdbId: number;
  name: string;
  biography: string;
  birthday?: string | null;
  deathday?: string | null;
  placeOfBirth?: string | null;
  knownForDepartment: string;
  alsoKnownAs: string[];
  gender: number;
  profilePath?: string | null;
  popularity: number;
  homepage?: string | null;
  imdbId?: string | null;
  externalIds?: {
    imdbId?: string | null;
    instagramId?: string | null;
    twitterId?: string | null;
    facebookId?: string | null;
    wikidataId?: string | null;
  };
  knownFor: PersonCreditItem[];
  credits: {
    cast: PersonCreditItem[];
    crew: PersonCreditItem[];
  };
}

export interface GlobalSearchResponse {
  success: boolean;
  category: 'content' | 'collections' | 'people' | 'users';
  page: number;
  totalPages: number;
  totalResults: number;
  results: any[];
}

export interface FollowingActivityItem {
  _id: string;
  activityType: 'review' | 'collection';
  createdAt: string;
  actor: {
    _id: string;
    fullName: string;
    username: string;
    picture?: string;
  };
  tmdbId?: number;
  mediaType?: 'movie' | 'tv';
  seasonNumber?: number | null;
  collectionId?: string;
  title: string;
  posterPath: string | null;
  verdict?: 'perfection' | 'go_for_it' | 'timepass' | 'skip';
  rating?: number;
  isSpoiler?: boolean;
  snippet?: string;
  itemCount?: number;
  likesCount?: number;
}

export interface RankedDiscoveryItem {
  rank: number;
  tmdbId: number;
  mediaType: 'movie' | 'tv';
  seasonNumber?: number | null;
  title: string;
  posterPath: string | null;
  releaseDate: string;
  isAnime?: boolean;
  totalVotes: number;
  positiveVotes: number;
  meterScore: number;
  positivePercentage: number;
  weightedScore: number;
  averageRating: number;
  dominantVerdict: 'perfection' | 'go_for_it' | 'timepass' | 'skip' | null;
  isProvisional: boolean;
}

export interface FranchiseItem {
  id: number;
  name: string;
  overview?: string;
  backdropPath: string | null;
  posterPath: string | null;
  partCount?: number;
}

export interface DiscoveryResponse {
  success: boolean;
  category: string;
  value?: string;
  franchiseName?: string;
  mediaType?: 'all' | 'movie' | 'tv';
  sortBy?: string;
  year?: number;
  month?: number;
  followingCount?: number;
  requiresAuth?: boolean;
  page: number;
  totalPages: number;
  totalResults: number;
  results: any[];
}

export const accountService = {
  // ── 1. Profile & Stats ──────────────────────────────────────────
  async getProfileStats(userId?: string): Promise<{ success: boolean; user: UserProfileStats }> {
    const endpoint = userId ? `/auth/stats/${userId}` : '/auth/stats';
    return await apiClient.get(endpoint);
  },

  async updateProfile(data: {
    fullName?: string;
    bio?: string;
    picture?: string | null;
    age?: number | null;
    phone?: string;
    favoriteGenres?: string[];
  }): Promise<{ success: boolean; message: string; user: any }> {
    return await apiClient.put('/auth/profile', data);
  },

  async changeUsername(username: string): Promise<{ success: boolean; message: string; username: string }> {
    return await apiClient.put('/auth/change-username', { username });
  },

  async deleteAccount(): Promise<{ success: boolean; message: string }> {
    return await apiClient.delete('/auth/delete-account');
  },

  async getFollowers(userId?: string): Promise<{ success: boolean; followers: FollowUserItem[] }> {
    const endpoint = userId ? `/auth/followers/${userId}` : '/auth/followers';
    return await apiClient.get(endpoint);
  },

  async getFollowing(userId?: string): Promise<{ success: boolean; following: FollowUserItem[] }> {
    const endpoint = userId ? `/auth/following/${userId}` : '/auth/following';
    return await apiClient.get(endpoint);
  },

  async toggleFollow(targetUserId: string): Promise<{ success: boolean; isFollowing: boolean; followersCount: number }> {
    return await apiClient.post(`/social/follow/${targetUserId}`);
  },

  // ── 2. Reviews ──────────────────────────────────────────────────
  async getUserReviews(params?: {
    userId?: string;
    verdict?: string;
    type?: string;
    q?: string;
    month?: number;
    year?: number;
  }): Promise<{ success: boolean; count: number; reviews: UserReviewItem[] }> {
    const endpoint = params?.userId
      ? `/social/reviews/user/${params.userId}`
      : '/social/reviews/user';

    const queryParams: Record<string, string> = {};
    if (params?.verdict && params.verdict !== 'all') queryParams.verdict = params.verdict;
    if (params?.type && params.type !== 'all') queryParams.type = params.type;
    if (params?.q) queryParams.q = params.q;
    if (params?.month) queryParams.month = String(params.month);
    if (params?.year) queryParams.year = String(params.year);

    return await apiClient.get(endpoint, { params: queryParams });
  },

  async deleteReview(reviewId: string): Promise<{ success: boolean; message: string; deletedId: string }> {
    return await apiClient.delete(`/social/reviews/${reviewId}`);
  },

  async updateReview(
    reviewId: string,
    data: { rating?: number; verdict?: string; content?: string; isSpoiler?: boolean }
  ): Promise<{ success: boolean; message: string; review: UserReviewItem }> {
    return await apiClient.put(`/social/reviews/${reviewId}`, data);
  },

  // ── 3. Interested In ────────────────────────────────────────────
  async getInterestedMedia(): Promise<{ success: boolean; count: number; items: InterestedMediaItem[] }> {
    return await apiClient.get('/social/interest/mine');
  },

  // ── 4. Contributions ────────────────────────────────────────────
  async getContributions(): Promise<{ success: boolean; count: number; contributions: ContributionItem[] }> {
    return await apiClient.get('/social/contributions/mine');
  },

  async createContribution(data: {
    type: 'metadata_correction' | 'missing_info' | 'media_suggestion';
    mediaTitle: string;
    tmdbId?: number;
    mediaType?: 'movie' | 'tv';
    description: string;
  }): Promise<{ success: boolean; message: string; contribution: ContributionItem }> {
    return await apiClient.post('/social/contributions', data);
  },

  // ── 5. Global Multi-Category Search ─────────────────────────────
  async globalSearch(
    query: string,
    category: 'content' | 'collections' | 'people' | 'users' = 'content',
    page: number = 1,
    signal?: AbortSignal
  ): Promise<GlobalSearchResponse> {
    return await apiClient.get('/movies/search/global', {
      params: {
        q: query,
        category,
        page: String(page),
      },
      signal,
    });
  },

  // ── 6. Person Details & Combined Filmography ────────────────────
  async getPersonDetails(
    personId: number | string,
    signal?: AbortSignal
  ): Promise<{ success: boolean; person: PersonDetails }> {
    return await apiClient.get(`/movies/person/${personId}`, { signal });
  },

  // ── 7. Collection Details ───────────────────────────────────────
  async getCollectionDetails(collectionId: string): Promise<{ success: boolean; collection: any }> {
    return await apiClient.get(`/social/collections/${collectionId}`);
  },

  // ── 8. Discovery & Browse By ────────────────────────────────────
  async getDiscovery(
    params: {
      category: string;
      value?: string;
      mediaType?: 'all' | 'movie' | 'tv';
      sortBy?: 'popularity' | 'rating' | 'newest' | 'most_reviewed';
      minReviews?: number;
      animeMode?: 'all' | 'hide' | 'only';
      genres?: string[];
      country?: string;
      language?: string;
      duration?: string;
      decade?: string;
      ageMax?: string;
      ott?: string[];
      selectFlag?: boolean;
      familyFlag?: boolean;
      awardsFlag?: boolean;
      categoryTag?: string;
      franchiseId?: string;
      month?: number;
      year?: number;
      page?: number;
    },
    signal?: AbortSignal
  ): Promise<DiscoveryResponse> {
    const query: Record<string, string> = {
      category: params.category,
      page: String(params.page ?? 1),
    };
    if (params.value) query.value = params.value;
    if (params.mediaType) query.mediaType = params.mediaType;
    if (params.sortBy) query.sortBy = params.sortBy;
    if (params.minReviews && params.minReviews > 0) query.minReviews = String(params.minReviews);
    if (params.animeMode && params.animeMode !== 'all') query.animeMode = params.animeMode;
    if (params.genres && params.genres.length > 0) query.genres = params.genres.join(',');
    if (params.country) query.country = params.country;
    if (params.language) query.language = params.language;
    if (params.duration) query.duration = params.duration;
    if (params.decade) query.decade = params.decade;
    if (params.ageMax && params.ageMax !== '18') query.ageMax = params.ageMax;
    if (params.ott && params.ott.length > 0) query.ott = params.ott.join(',');
    if (params.selectFlag) query.selectFlag = 'true';
    if (params.familyFlag) query.familyFlag = 'true';
    if (params.awardsFlag) query.awardsFlag = 'true';
    if (params.categoryTag) query.categoryTag = params.categoryTag;
    if (params.franchiseId) query.franchiseId = params.franchiseId;
    if (params.month) query.month = String(params.month);
    if (params.year) query.year = String(params.year);

    return await apiClient.get('/movies/discovery', {
      params: query,
      signal,
    });
  },

  async getFranchiseDirectory(
    q: string = '',
    page: number = 1,
    signal?: AbortSignal
  ): Promise<{
    success: boolean;
    page: number;
    totalPages: number;
    totalResults: number;
    results: FranchiseItem[];
  }> {
    return await apiClient.get('/movies/discovery/franchises', {
      params: { q, page: String(page) },
      signal,
    });
  },
};
