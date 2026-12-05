import AsyncStorage from '@react-native-async-storage/async-storage';
import { api } from '../api/client';
import { Industry, MediaCard } from '../types';

const EDITORS_PICK_CACHE_KEY = 'cineverse:home:editors_pick:v1';
const OTT_WEEKLY_CACHE_KEY = 'cineverse:home:ott_weekly:v2';

export interface HomeOttSpotlights {
  netflix: MediaCard[];
  jioHotstar: MediaCard[];
  prime: MediaCard[];
  crunchyroll: MediaCard[];
  sonyLiv: MediaCard[];
}

const EMPTY_OTT_SPOTLIGHTS: HomeOttSpotlights = {
  netflix: [],
  jioHotstar: [],
  prime: [],
  crunchyroll: [],
  sonyLiv: [],
};

interface BackendSpotlightItem {
  tmdbId: number;
  title: string;
  overview?: string;
  posterPath?: string | null;
  backdropPath?: string | null;
  releaseDate?: string;
  voteAverage?: number;
  mediaType?: 'movie' | 'tv';
  originalLanguage?: string;
}

function mapLanguageToIndustry(lang?: string): Industry {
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
      return 'International';
  }
}

function toMediaCard(
  item: BackendSpotlightItem,
  prefix: string,
  isEditorsPick: boolean = false
): MediaCard {
  const mediaType = item.mediaType === 'tv' ? 'tv' : 'movie';
  const lang = item.originalLanguage || 'en';
  const releaseYear =
    item.releaseDate && item.releaseDate.length >= 4
      ? parseInt(item.releaseDate.slice(0, 4), 10) || undefined
      : undefined;

  return {
    _id: `${prefix}_${mediaType}_${item.tmdbId}`,
    tmdbId: item.tmdbId,
    mediaType,
    title: item.title || 'Untitled',
    posterPath: item.posterPath || undefined,
    backdropPath: item.backdropPath || undefined,
    releaseDate: item.releaseDate || undefined,
    releaseYear,
    industry: mapLanguageToIndustry(lang),
    originalLanguage: lang,
    genres: [],
    communityStats: {
      interestedCount: 0,
      averageStars: item.voteAverage ? Number((item.voteAverage / 2).toFixed(1)) : 0,
      totalRatings: 0,
    },
    editorialFlags: {
      isEditorsPick,
      talkOfTheTownOverride: false,
    },
  };
}

export async function getCachedEditorsPick(): Promise<MediaCard[]> {
  try {
    const raw = await AsyncStorage.getItem(EDITORS_PICK_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        return parsed;
      }
    }
  } catch (err) {
    console.warn("[HOME SPOTLIGHTS] Failed to read Editor's Pick cache:", err);
  }
  return [];
}

export async function fetchEditorsPick(forceRefresh: boolean = false): Promise<MediaCard[]> {
  try {
    const res = await api.get<{
      success: boolean;
      titles: BackendSpotlightItem[];
    }>('/movies/editors-pick', {
      params: forceRefresh ? { refresh: 'true' } : undefined,
    });

    if (res?.success && Array.isArray(res.titles)) {
      const cards = res.titles.map((it) => toMediaCard(it, 'editors_pick', true));
      if (cards.length > 0) {
        AsyncStorage.setItem(EDITORS_PICK_CACHE_KEY, JSON.stringify(cards)).catch(() => {});
      }
      return cards;
    }
  } catch (err) {
    console.warn("[HOME SPOTLIGHTS] Failed to fetch Editor's Pick:", err);
  }
  return [];
}

export async function getCachedOttSpotlights(): Promise<HomeOttSpotlights> {
  try {
    const raw = await AsyncStorage.getItem(OTT_WEEKLY_CACHE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          netflix: Array.isArray(parsed.netflix) ? parsed.netflix : [],
          jioHotstar: Array.isArray(parsed.jioHotstar) ? parsed.jioHotstar : [],
          prime: Array.isArray(parsed.prime) ? parsed.prime : [],
          crunchyroll: Array.isArray(parsed.crunchyroll) ? parsed.crunchyroll : [],
          sonyLiv: Array.isArray(parsed.sonyLiv) ? parsed.sonyLiv : [],
        };
      }
    }
  } catch (err) {
    console.warn('[HOME SPOTLIGHTS] Failed to read OTT cache:', err);
  }
  return EMPTY_OTT_SPOTLIGHTS;
}

export async function fetchOttSpotlights(
  forceRefresh: boolean = false
): Promise<HomeOttSpotlights | null> {
  try {
    const res = await api.get<{
      success: boolean;
      platforms: Array<{
        providerId: number;
        providerName: string;
        sectionTitle: string;
        titles: BackendSpotlightItem[];
      }>;
    }>('/movies/ott-weekly', {
      params: forceRefresh ? { refresh: 'true' } : undefined,
    });

    if (res?.success && Array.isArray(res.platforms)) {
      const findTitles = (providerId: number, prefix: string) => {
        const entry = res.platforms.find((p) => p.providerId === providerId);
        return Array.isArray(entry?.titles)
          ? entry.titles.map((it) => toMediaCard(it, prefix, false))
          : [];
      };

      const grouped: HomeOttSpotlights = {
        netflix: findTitles(8, 'ott_netflix'),
        jioHotstar: findTitles(2336, 'ott_hotstar'),
        prime: findTitles(119, 'ott_prime'),
        crunchyroll: findTitles(283, 'ott_crunchyroll'),
        sonyLiv: findTitles(237, 'ott_sonyliv'),
      };

      AsyncStorage.setItem(OTT_WEEKLY_CACHE_KEY, JSON.stringify(grouped)).catch(() => {});
      return grouped;
    }
  } catch (err) {
    console.warn('[HOME SPOTLIGHTS] Failed to fetch OTT weekly spotlights:', err);
  }
  return null;
}
