import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../api/client';
import { MediaCard, Industry } from '../types';

const ASYNC_STORAGE_KEY = 'cineverse:talk_of_the_town:cached_v2';

function mapBucketToIndustry(bucket: string, lang: string): Industry {
  switch (bucket) {
    case 'hollywood':
    case 'hollywood_western':
      return 'Hollywood';
    case 'bollywood':
      return 'Bollywood';
    case 'south_indian':
      if (lang === 'te') return 'Tollywood';
      if (lang === 'ta') return 'Kollywood';
      if (lang === 'kn') return 'Sandalwood';
      if (lang === 'ml') return 'Mollywood';
      return 'Tollywood';
    case 'regional_indian':
      if (lang === 'mr') return 'Marathi';
      if (lang === 'bn') return 'Bengali';
      return 'Indian Cinema';
    case 'global_other':
      if (lang === 'ja') return 'Japanese';
      if (lang === 'ko') return 'Korean';
      return 'International';
    default:
      return 'International';
  }
}

/**
 * Reads previously cached real Talk of the Town cards from AsyncStorage.
 * Allows the screen to instantly render genuine recent data on app boot without flashing mock data.
 */
export async function getCachedTalkOfTheTown(): Promise<MediaCard[]> {
  try {
    const raw = await AsyncStorage.getItem(ASYNC_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn('[TALK OF THE TOWN] Failed to read cached data from AsyncStorage:', err);
  }
  return [];
}

export async function fetchTalkOfTheTown(): Promise<MediaCard[]> {
  try {
    const res = await api.get<{
      success: boolean;
      titles: Array<{
        tmdbId: number;
        mediaType: 'movie' | 'tv';
        title: string;
        posterPath?: string;
        backdropPath?: string;
        releaseDate?: string;
        releaseYear?: number;
        industryBucket: string;
        originalLanguage: string;
        genres?: string[];
        buzzBadge: string;
        buzzScore: number;
        communityStats?: {
          interestedCount: number;
          averageStars: number;
          totalRatings: number;
        };
      }>;
    }>('/movies/talk-of-the-town');

    if (res && res.success && Array.isArray(res.titles) && res.titles.length > 0) {
      const cards: MediaCard[] = res.titles.map((t) => ({
        _id: `talk_${t.mediaType}_${t.tmdbId}`,
        tmdbId: t.tmdbId,
        mediaType: t.mediaType,
        title: t.title,
        posterPath: t.posterPath,
        backdropPath: t.backdropPath,
        releaseDate: t.releaseDate,
        releaseYear: t.releaseYear || (t.releaseDate ? parseInt(t.releaseDate.slice(0, 4), 10) : undefined),
        industry: mapBucketToIndustry(t.industryBucket, t.originalLanguage),
        originalLanguage: t.originalLanguage,
        genres: t.genres || [],
        customTag: t.buzzBadge
          ? `${t.buzzBadge} • ${t.mediaType === 'tv' ? 'Series' : 'Movie'}`
          : undefined,
        communityStats: t.communityStats || {
          interestedCount: Math.round(t.buzzScore * 750),
          averageStars: 4.7,
          totalRatings: 1000,
        },
        editorialFlags: {
          isEditorsPick: false,
          talkOfTheTownOverride: true,
        },
      }));

      // Cache real data in AsyncStorage for instantaneous subsequent boots
      AsyncStorage.setItem(ASYNC_STORAGE_KEY, JSON.stringify(cards)).catch(() => {});

      return cards;
    }

    return await getCachedTalkOfTheTown();
  } catch (err) {
    console.warn('[TALK OF THE TOWN] Fetch failed, returning cached data:', err);
    return await getCachedTalkOfTheTown();
  }
}
