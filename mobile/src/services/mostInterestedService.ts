import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../api/client';

export type MostInterestedPeriod =
  | 'this_week'
  | 'this_month'
  | 'this_quarter'
  | 'this_year'
  | 'all_time';

export interface MostInterestedItem {
  rank: number;
  tmdbId: number;
  mediaType: 'movie' | 'tv';
  isAnime?: boolean;
  title: string;
  posterPath?: string | null;
  backdropPath?: string | null;
  releaseDate: string;
  releaseType: string;
  interestedCount: number;
  periodCount?: number;
  isInterested?: boolean;
}

export interface MostInterestedResponse {
  period: MostInterestedPeriod;
  totalEligible: number;
  items: MostInterestedItem[];
}

const STORAGE_KEY_PREFIX = 'cineverse:most_interested:v1:';

export async function getCachedMostInterested(
  period: MostInterestedPeriod = 'all_time'
): Promise<MostInterestedResponse | null> {
  try {
    const raw = await AsyncStorage.getItem(`${STORAGE_KEY_PREFIX}${period}`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && Array.isArray(parsed.items)) {
        return parsed;
      }
    }
  } catch {}
  return null;
}

export async function fetchMostInterested(
  period: MostInterestedPeriod = 'all_time',
  limit: number = 20
): Promise<MostInterestedResponse> {
  const res = await api.get<{
    success: boolean;
    period: MostInterestedPeriod;
    totalEligible: number;
    items: MostInterestedItem[];
  }>('/social/interest/most-interested', {
    params: {
      period,
      limit: String(limit),
    },
  });

  if (!res || !res.success) {
    throw new Error('Failed to load Most Interested titles');
  }

  const payload: MostInterestedResponse = {
    period: res.period || period,
    totalEligible: res.totalEligible || 0,
    items: Array.isArray(res.items) ? res.items : [],
  };

  AsyncStorage.setItem(`${STORAGE_KEY_PREFIX}${period}`, JSON.stringify(payload)).catch(() => {});
  return payload;
}
