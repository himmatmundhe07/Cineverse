import { apiClient } from '../api/client';

export interface UserProfileStats {
  _id: string;
  fullName: string;
  username: string;
  email: string;
  picture?: string;
  bio?: string;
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

export const accountService = {
  // ── 1. Profile & Stats ──────────────────────────────────────────
  async getProfileStats(userId?: string): Promise<{ success: boolean; user: UserProfileStats }> {
    const endpoint = userId ? `/auth/stats/${userId}` : '/auth/stats';
    return await apiClient.get(endpoint);
  },

  async updateProfile(data: {
    fullName?: string;
    bio?: string;
    picture?: string;
    age?: number;
    phone?: string;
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
    page: number = 1
  ): Promise<{ success: boolean; category: string; totalResults: number; results: any[] }> {
    return await apiClient.get('/movies/search/global', {
      params: {
        q: query,
        category,
        page: String(page),
      },
    });
  },
};
