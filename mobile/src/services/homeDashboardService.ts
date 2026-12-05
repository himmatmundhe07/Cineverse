import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../api/client';
import { Industry, MediaCard } from '../types';
import { MostInterestedItem } from './mostInterestedService';
import { HomeOttSpotlights } from './homeSpotlightService';

export const HOME_SNAPSHOT_STORAGE_KEY = 'cineverse:home:snapshot:v1';

export interface HomeDashboardData {
  mostInterested: MostInterestedItem[];
  totalEligibleInterest: number;
  talkOfTheTown: MediaCard[];
  editorsPick: MediaCard[];
  ottWeekly: HomeOttSpotlights;
  unreadNotificationCount: number;
}

export interface HomeDashboardSnapshot {
  data: HomeDashboardData;
  versionHash: string;
  cachedAt: number;
}

export const EMPTY_HOME_DASHBOARD_DATA: HomeDashboardData = {
  mostInterested: [],
  totalEligibleInterest: 0,
  talkOfTheTown: [],
  editorsPick: [],
  ottWeekly: {
    netflix: [],
    jioHotstar: [],
    prime: [],
    crunchyroll: [],
    sonyLiv: [],
  },
  unreadNotificationCount: 0,
};

function mapLanguageToIndustry(lang?: string, bucket?: string): Industry {
  switch ((lang || 'en').toLowerCase()) {
    case 'hi':
      return 'Bollywood';
    case 'te':
      return 'Tollywood';
    case 'ta':
      return 'Kollywood';
    case 'ml':
      return 'Mollywood';
    case 'kn':
      return 'Sandalwood';
    case 'mr':
      return 'Marathi';
    case 'bn':
      return 'Bengali';
    case 'ja':
      return 'Japanese';
    case 'ko':
      return 'Korean';
    case 'en':
      return 'Hollywood';
    default:
      if (bucket === 'bollywood') return 'Bollywood';
      if (bucket === 'hollywood' || bucket === 'hollywood_western') return 'Hollywood';
      return 'International';
  }
}

function mapSlimCard(item: any, prefix: string, isEditorsPick = false): MediaCard {
  const mediaType = item.mediaType === 'tv' ? 'tv' : 'movie';
  const lang = item.originalLanguage || 'en';
  const releaseYear =
    item.releaseYear ||
    (item.releaseDate && item.releaseDate.length >= 4
      ? parseInt(item.releaseDate.slice(0, 4), 10) || undefined
      : undefined);

  return {
    _id: `${prefix}_${mediaType}_${item.tmdbId}`,
    tmdbId: item.tmdbId,
    mediaType,
    title: item.title || 'Untitled',
    posterPath: item.posterPath || undefined,
    releaseDate: item.releaseDate || undefined,
    releaseYear,
    industry: mapLanguageToIndustry(lang, item.industryBucket),
    originalLanguage: lang,
    genres: [],
    customTag: item.tag || undefined,
    communityStats: item.communityStats || {
      interestedCount: 0,
      averageStars: item.voteAverage ? Number((item.voteAverage / 2).toFixed(1)) : 0,
      totalRatings: 0,
    },
    editorialFlags: {
      isEditorsPick,
      talkOfTheTownOverride: !isEditorsPick && prefix === 'talk',
    },
  };
}

export async function getCachedHomeSnapshot(): Promise<HomeDashboardSnapshot | null> {
  try {
    const raw = await AsyncStorage.getItem(HOME_SNAPSHOT_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.data && typeof parsed.versionHash === 'string') {
      return parsed as HomeDashboardSnapshot;
    }
  } catch (err) {
    console.warn('[HOME SNAPSHOT] Failed to read snapshot cache:', err);
  }
  return null;
}

export async function saveHomeSnapshot(snapshot: HomeDashboardSnapshot): Promise<void> {
  try {
    await AsyncStorage.setItem(HOME_SNAPSHOT_STORAGE_KEY, JSON.stringify(snapshot));
  } catch (err) {
    console.warn('[HOME SNAPSHOT] Failed to persist snapshot:', err);
  }
}

export async function fetchHomeDashboard(
  cachedVersionHash?: string | null,
  forceRefresh: boolean = false
): Promise<
  | { notModified: true }
  | { notModified: false; snapshot: HomeDashboardSnapshot }
> {
  const res = await api.getConditional<{
    success: boolean;
    versionHash: string;
    data: {
      mostInterested: MostInterestedItem[];
      totalEligibleInterest: number;
      talkOfTheTown: any[];
      editorsPick: any[];
      ottWeekly: {
        weekKey: string;
        platforms: Array<{
          providerId: number;
          titles: any[];
        }>;
      };
      unreadNotificationCount: number;
    };
  }>('/discover/home', {
    etag: forceRefresh ? null : cachedVersionHash,
    params: forceRefresh ? { refresh: 'true' } : undefined,
  });

  if (res.notModified) {
    return { notModified: true };
  }

  const payload = res.data?.data;
  if (!res.data?.success || !payload) {
    throw new Error('Failed to load Home Dashboard');
  }

  const platforms = payload.ottWeekly?.platforms || [];
  const getOttCards = (providerId: number, prefix: string) => {
    const match = platforms.find((p) => p.providerId === providerId);
    return Array.isArray(match?.titles)
      ? match.titles.map((t) => mapSlimCard(t, prefix, false))
      : [];
  };

  const data: HomeDashboardData = {
    mostInterested: Array.isArray(payload.mostInterested) ? payload.mostInterested : [],
    totalEligibleInterest: payload.totalEligibleInterest || 0,
    talkOfTheTown: Array.isArray(payload.talkOfTheTown)
      ? payload.talkOfTheTown.map((t) => mapSlimCard(t, 'talk', false))
      : [],
    editorsPick: Array.isArray(payload.editorsPick)
      ? payload.editorsPick.map((t) => mapSlimCard(t, 'editors_pick', true))
      : [],
    ottWeekly: {
      netflix: getOttCards(8, 'ott_netflix'),
      jioHotstar: getOttCards(2336, 'ott_hotstar'),
      prime: getOttCards(119, 'ott_prime'),
      crunchyroll: getOttCards(283, 'ott_crunchyroll'),
      sonyLiv: getOttCards(237, 'ott_sonyliv'),
    },
    unreadNotificationCount: payload.unreadNotificationCount || 0,
  };

  const snapshot: HomeDashboardSnapshot = {
    data,
    versionHash: res.data.versionHash || res.etag || '',
    cachedAt: Date.now(),
  };

  await saveHomeSnapshot(snapshot);
  return { notModified: false, snapshot };
}
