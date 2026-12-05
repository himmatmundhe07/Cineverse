export type DiscoveryCategorySlug =
  | 'following-activity'
  | 'monthly-ranking'
  | 'top-100'
  | 'explore'
  | 'category'
  | 'genre'
  | 'country'
  | 'language'
  | 'family'
  | 'awards'
  | 'select'
  | 'anime'
  | 'franchise';

export type DiscoveryMediaFilter = 'all' | 'movie' | 'tv';
export type DiscoverySortOption = 'popularity' | 'rating' | 'newest' | 'most_reviewed';
export type AnimeFilterMode = 'all' | 'hide' | 'only';

export interface ExploreFilterState {
  sortBy: DiscoverySortOption;
  minReviews: number;
  mediaType: DiscoveryMediaFilter;
  animeMode: AnimeFilterMode;
  genres: string[];
  country: string;
  language: string;
  duration: string;
  decade: string;
  ageMax: string;
  ott: string[];
  selectFlag: boolean;
  familyFlag: boolean;
  awardsFlag: boolean;
  categoryTag: string;
  franchiseId: string;
  titleOverride?: string;
}

export const DEFAULT_EXPLORE_FILTERS: ExploreFilterState = {
  sortBy: 'popularity',
  minReviews: 0,
  mediaType: 'all',
  animeMode: 'all',
  genres: [],
  country: '',
  language: '',
  duration: '',
  decade: '',
  ageMax: '18',
  ott: [],
  selectFlag: false,
  familyFlag: false,
  awardsFlag: false,
  categoryTag: '',
  franchiseId: '',
};

export interface DiscoveryChipOption {
  value: string;
  label: string;
}

export interface DiscoveryCategoryMeta {
  slug: DiscoveryCategorySlug;
  title: string;
  subtitle: string;
  kind: 'activity' | 'ranking' | 'directory' | 'explore';
  supportsMediaFilter: boolean;
  supportsSort: boolean;
  defaultValue?: string;
}

export const DISCOVERY_CATEGORY_META: Record<DiscoveryCategorySlug, DiscoveryCategoryMeta> = {
  'following-activity': {
    slug: 'following-activity',
    title: 'Following Activity',
    subtitle: 'Recent reviews & public collections from people you follow',
    kind: 'activity',
    supportsMediaFilter: true,
    supportsSort: false,
  },
  'monthly-ranking': {
    slug: 'monthly-ranking',
    title: 'Monthly Ranking',
    subtitle: 'Top rated on Cineverse by month',
    kind: 'ranking',
    supportsMediaFilter: true,
    supportsSort: false,
  },
  'top-100': {
    slug: 'top-100',
    title: 'Top 100',
    subtitle: 'Highest rated titles across Cineverse',
    kind: 'ranking',
    supportsMediaFilter: true,
    supportsSort: false,
  },
  explore: {
    slug: 'explore',
    title: 'Explore',
    subtitle: 'Browse curated & filtered titles',
    kind: 'explore',
    supportsMediaFilter: true,
    supportsSort: true,
  },
  category: {
    slug: 'category',
    title: 'Categories',
    subtitle: 'Browse by theme & storytelling style',
    kind: 'directory',
    supportsMediaFilter: false,
    supportsSort: false,
  },
  genre: {
    slug: 'genre',
    title: 'Genres',
    subtitle: 'Explore movies and shows by genre',
    kind: 'directory',
    supportsMediaFilter: false,
    supportsSort: false,
  },
  country: {
    slug: 'country',
    title: 'Countries',
    subtitle: 'Cinema & television from around the world',
    kind: 'directory',
    supportsMediaFilter: false,
    supportsSort: false,
  },
  language: {
    slug: 'language',
    title: 'Languages',
    subtitle: 'Discover titles by original language',
    kind: 'directory',
    supportsMediaFilter: false,
    supportsSort: false,
  },
  family: {
    slug: 'family',
    title: 'Family Friendly',
    subtitle: 'Enjoyable picks for all ages',
    kind: 'explore',
    supportsMediaFilter: true,
    supportsSort: true,
  },
  awards: {
    slug: 'awards',
    title: 'Award Winners',
    subtitle: 'Critically acclaimed & festival standouts',
    kind: 'explore',
    supportsMediaFilter: true,
    supportsSort: false,
  },
  select: {
    slug: 'select',
    title: 'Cineverse Select',
    subtitle: 'Curated high-rated standout titles',
    kind: 'explore',
    supportsMediaFilter: true,
    supportsSort: true,
  },
  anime: {
    slug: 'anime',
    title: 'Anime',
    subtitle: 'Japanese animated series & films',
    kind: 'explore',
    supportsMediaFilter: true,
    supportsSort: true,
  },
  franchise: {
    slug: 'franchise',
    title: 'Franchise',
    subtitle: 'Popular film series & cinematic universes',
    kind: 'directory',
    supportsMediaFilter: false,
    supportsSort: false,
  },
};

const CATEGORY_ALIAS_MAP: Record<string, DiscoveryCategorySlug> = {
  'following-activity': 'following-activity',
  'following activity': 'following-activity',
  'monthly-ranking': 'monthly-ranking',
  'monthly ranking': 'monthly-ranking',
  'top-100': 'top-100',
  'top 100': 'top-100',
  explore: 'explore',
  category: 'category',
  categories: 'category',
  genre: 'genre',
  genres: 'genre',
  country: 'country',
  countries: 'country',
  language: 'language',
  languages: 'language',
  family: 'family',
  'family friendly': 'family',
  awards: 'awards',
  'award winners': 'awards',
  select: 'select',
  'moctale select': 'select',
  'cineverse select': 'select',
  anime: 'anime',
  franchise: 'franchise',
  franchises: 'franchise',
};

export function normalizeDiscoveryCategory(raw?: string | string[]): DiscoveryCategorySlug | null {
  const val = Array.isArray(raw) ? raw[0] : raw;
  if (!val || typeof val !== 'string') return null;
  return CATEGORY_ALIAS_MAP[val.trim().toLowerCase()] ?? null;
}

// ── Alphabetical Categories Directory (Screenshot 1) ──────────────────────
export interface AlphabeticalCategoryItem {
  tag: string;
  label: string;
}

export const ALL_CATEGORY_ITEMS: AlphabeticalCategoryItem[] = [
  { tag: 'action', label: 'Action' },
  { tag: 'adaptation', label: 'Adaptation' },
  { tag: 'adult_comedy', label: 'Adult Comedy' },
  { tag: 'adventure', label: 'Adventure' },
  { tag: 'animated', label: 'Animated' },
  { tag: 'anthology', label: 'Anthology' },
  { tag: 'art_house', label: 'Art House' },
  { tag: 'biopic', label: 'Biopic' },
  { tag: 'comedy', label: 'Comedy' },
  { tag: 'coming_of_age', label: 'Coming of Age' },
  { tag: 'crime', label: 'Crime' },
  { tag: 'cyberpunk', label: 'Cyberpunk' },
  { tag: 'dark_comedy', label: 'Dark Comedy' },
  { tag: 'documentary', label: 'Documentary' },
  { tag: 'drama', label: 'Drama' },
  { tag: 'dystopian', label: 'Dystopian' },
  { tag: 'epic', label: 'Epic' },
  { tag: 'family', label: 'Family' },
  { tag: 'fantasy', label: 'Fantasy' },
  { tag: 'film_noir', label: 'Film Noir' },
  { tag: 'heist', label: 'Heist' },
  { tag: 'historical', label: 'Historical' },
  { tag: 'horror', label: 'Horror' },
  { tag: 'indie', label: 'Indie' },
  { tag: 'martial_arts', label: 'Martial Arts' },
  { tag: 'musical', label: 'Musical' },
  { tag: 'mystery', label: 'Mystery' },
  { tag: 'psychological', label: 'Psychological' },
  { tag: 'romance', label: 'Romance' },
  { tag: 'sci_fi', label: 'Sci-Fi' },
  { tag: 'sports', label: 'Sports' },
  { tag: 'superhero', label: 'Superhero' },
  { tag: 'survival', label: 'Survival' },
  { tag: 'thriller', label: 'Thriller' },
  { tag: 'time_travel', label: 'Time Travel' },
  { tag: 'true_crime', label: 'True Crime' },
  { tag: 'war', label: 'War' },
  { tag: 'western', label: 'Western' },
];

// ── Genre Directory Cards & Filter Pills (Screenshots 3 & 6) ─────────────
export interface GenreCardOption {
  id: string;
  label: string;
  dotColor: string;
  gradientColors: [string, string];
}

export const GENRE_CARD_OPTIONS: GenreCardOption[] = [
  { id: '28', label: 'Action', dotColor: '#EF4444', gradientColors: ['#340B0E', '#11090B'] },
  { id: '35', label: 'Comedy', dotColor: '#FACC15', gradientColors: ['#362F0A', '#121008'] },
  { id: '18', label: 'Drama', dotColor: '#92400E', gradientColors: ['#2C1C10', '#110D0A'] },
  { id: '27', label: 'Horror', dotColor: '#6B7280', gradientColors: ['#1F1F24', '#0F0F13'] },
  { id: '99', label: 'Informative', dotColor: '#F9FAFB', gradientColors: ['#22252A', '#101114'] },
  { id: '9648', label: 'Mystery', dotColor: '#7C3AED', gradientColors: ['#22113A', '#100B18'] },
  { id: '10749', label: 'Romance', dotColor: '#EC4899', gradientColors: ['#380E25', '#130910'] },
  { id: '878', label: 'Sci-Fi', dotColor: '#06B6D4', gradientColors: ['#092D36', '#091115'] },
  { id: '12', label: 'Adventure', dotColor: '#EA580C', gradientColors: ['#341908', '#120D09'] },
  { id: '53', label: 'Thriller', dotColor: '#2563EB', gradientColors: ['#0C1E3C', '#090D16'] },
  { id: '80', label: 'Crime', dotColor: '#DC2626', gradientColors: ['#2E1114', '#110B0C'] },
  { id: '14', label: 'Fantasy', dotColor: '#A855F7', gradientColors: ['#26123C', '#110B18'] },
  { id: '16', label: 'Animation', dotColor: '#F59E0B', gradientColors: ['#34230A', '#120E09'] },
  { id: '10751', label: 'Family', dotColor: '#22C55E', gradientColors: ['#0D2E1A', '#09120D'] },
  { id: '36', label: 'History', dotColor: '#D97706', gradientColors: ['#2E210C', '#120E09'] },
  { id: '10752', label: 'War', dotColor: '#78716C', gradientColors: ['#25221E', '#100F0E'] },
];

// Filter modal compact 10-chip genre list matching Screenshot 3
export const FILTER_MODAL_GENRES = GENRE_CARD_OPTIONS.slice(0, 10);

// ── Countries Directory (Screenshot 7) ───────────────────────────────────
export interface CountryCardOption {
  code: string;
  name: string;
  flag: string;
}

export const COUNTRY_CARD_OPTIONS: CountryCardOption[] = [
  { code: 'AR', name: 'Argentina', flag: '🇦🇷' },
  { code: 'AU', name: 'Australia', flag: '🇦🇺' },
  { code: 'AT', name: 'Austria', flag: '🇦🇹' },
  { code: 'BE', name: 'Belgium', flag: '🇧🇪' },
  { code: 'BR', name: 'Brazil', flag: '🇧🇷' },
  { code: 'CA', name: 'Canada', flag: '🇨🇦' },
  { code: 'CN', name: 'China', flag: '🇨🇳' },
  { code: 'DK', name: 'Denmark', flag: '🇩🇰' },
  { code: 'FR', name: 'France', flag: '🇫🇷' },
  { code: 'DE', name: 'Germany', flag: '🇩🇪' },
  { code: 'HK', name: 'Hong Kong', flag: '🇭🇰' },
  { code: 'IN', name: 'India', flag: '🇮🇳' },
  { code: 'ID', name: 'Indonesia', flag: '🇮🇩' },
  { code: 'IR', name: 'Iran', flag: '🇮🇷' },
  { code: 'IE', name: 'Ireland', flag: '🇮🇪' },
  { code: 'IT', name: 'Italy', flag: '🇮🇹' },
  { code: 'JP', name: 'Japan', flag: '🇯🇵' },
  { code: 'MX', name: 'Mexico', flag: '🇲🇽' },
  { code: 'NL', name: 'Netherlands', flag: '🇳🇱' },
  { code: 'NZ', name: 'New Zealand', flag: '🇳🇿' },
  { code: 'NO', name: 'Norway', flag: '🇳🇴' },
  { code: 'PL', name: 'Poland', flag: '🇵🇱' },
  { code: 'RU', name: 'Russia', flag: '🇷🇺' },
  { code: 'KR', name: 'South Korea', flag: '🇰🇷' },
  { code: 'ES', name: 'Spain', flag: '🇪🇸' },
  { code: 'SE', name: 'Sweden', flag: '🇸🇪' },
  { code: 'TW', name: 'Taiwan', flag: '🇹🇼' },
  { code: 'TH', name: 'Thailand', flag: '🇹🇭' },
  { code: 'TR', name: 'Turkey', flag: '🇹🇷' },
  { code: 'GB', name: 'United Kingdom', flag: '🇬🇧' },
  { code: 'US', name: 'United States', flag: '🇺🇸' },
];

// ── Languages Directory & Dropdown (Screenshots 3 & 8) ───────────────────
export interface LanguageOption {
  code: string;
  label: string;
}

export const ALL_LANGUAGE_OPTIONS: LanguageOption[] = [
  { code: 'sq', label: 'Albanian' },
  { code: 'ar', label: 'Arabic' },
  { code: 'as', label: 'Assamese' },
  { code: 'bn', label: 'Bengali' },
  { code: 'zh', label: 'Cantonese' },
  { code: 'da', label: 'Danish' },
  { code: 'nl', label: 'Dutch' },
  { code: 'en', label: 'English' },
  { code: 'fr', label: 'French' },
  { code: 'de', label: 'German' },
  { code: 'el', label: 'Greek' },
  { code: 'gu', label: 'Gujarati' },
  { code: 'hi', label: 'Hindi' },
  { code: 'id', label: 'Indonesian' },
  { code: 'it', label: 'Italian' },
  { code: 'ja', label: 'Japanese' },
  { code: 'kn', label: 'Kannada' },
  { code: 'ko', label: 'Korean' },
  { code: 'ml', label: 'Malayalam' },
  { code: 'mr', label: 'Marathi' },
  { code: 'no', label: 'Norwegian' },
  { code: 'fa', label: 'Persian' },
  { code: 'pl', label: 'Polish' },
  { code: 'pt', label: 'Portuguese' },
  { code: 'pa', label: 'Punjabi' },
  { code: 'ru', label: 'Russian' },
  { code: 'es', label: 'Spanish' },
  { code: 'sv', label: 'Swedish' },
  { code: 'ta', label: 'Tamil' },
  { code: 'te', label: 'Telugu' },
  { code: 'th', label: 'Thai' },
  { code: 'tr', label: 'Turkish' },
  { code: 'ur', label: 'Urdu' },
];

// ── Filter Bottom Sheet Constants (Screenshots 2, 3, 4) ──────────────────
export const SORT_OPTIONS: { value: DiscoverySortOption; label: string }[] = [
  { value: 'popularity', label: 'Most Popular' },
  { value: 'rating', label: 'Highest Rated' },
  { value: 'newest', label: 'Release Date (Newest)' },
  { value: 'most_reviewed', label: 'Most Reviewed' },
];

export const MIN_REVIEWS_STEPS: { value: number; label: string }[] = [
  { value: 0, label: 'Any Reviews' },
  { value: 10, label: '10+' },
  { value: 100, label: '100+' },
  { value: 1000, label: '1K+' },
  { value: 2500, label: '2.5K+' },
  { value: 5000, label: '5K+' },
];

export const DURATION_OPTIONS: DiscoveryChipOption[] = [
  { value: 'under_30', label: 'Under 30mins' },
  { value: '30_60', label: '30-60mins' },
  { value: '1_2h', label: '1-2hrs' },
  { value: '2_3h', label: '2-3hrs' },
  { value: '3h_plus', label: '3hrs+' },
];

export const DECADE_OPTIONS: DiscoveryChipOption[] = [
  { value: 'pre_1980', label: 'Pre 1980' },
  { value: '1980s', label: '1980s' },
  { value: '1990s', label: '1990s' },
  { value: '2000s', label: '2000s' },
  { value: '2010s', label: '2010s' },
  { value: '2020s', label: '2020s' },
];

export const AGE_RATING_STEPS: { value: string; label: string }[] = [
  { value: '3', label: '3' },
  { value: '7', label: '7' },
  { value: '13', label: '13' },
  { value: '16', label: '16' },
  { value: '18', label: '18' },
];

export interface OttPlatformOption {
  id: string;
  name: string;
  asset?: any;
  iconName?: string;
  iconColor?: string;
}

export const OTT_PLATFORM_OPTIONS: OttPlatformOption[] = [
  { id: '8', name: 'Netflix', asset: require('../../assets/Netfix.png') },
  { id: '119', name: 'Prime Video', asset: require('../../assets/Prime video.png') },
  { id: '2336', name: 'JioHotstar', asset: require('../../assets/JioHotstar.png') },
  { id: '283', name: 'Crunchyroll', asset: require('../../assets/Crunchyroll.png') },
  { id: '237', name: 'SonyLIV', asset: require('../../assets/Sony Liv.png') },
  { id: '232', name: 'Zee5', iconName: 'play-circle', iconColor: '#A855F7' },
  { id: '350', name: 'Apple TV+', iconName: 'logo-apple', iconColor: '#FFFFFF' },
  { id: '192', name: 'YouTube', iconName: 'logo-youtube', iconColor: '#EF4444' },
];

export const MONTH_OPTIONS: { value: number; label: string }[] = [
  { value: 1, label: 'Jan' },
  { value: 2, label: 'Feb' },
  { value: 3, label: 'Mar' },
  { value: 4, label: 'Apr' },
  { value: 5, label: 'May' },
  { value: 6, label: 'Jun' },
  { value: 7, label: 'Jul' },
  { value: 8, label: 'Aug' },
  { value: 9, label: 'Sep' },
  { value: 10, label: 'Oct' },
  { value: 11, label: 'Nov' },
  { value: 12, label: 'Dec' },
];

export function groupAlphabetically<T>(
  items: T[],
  getLabel: (item: T) => string
): { letter: string; items: T[] }[] {
  const map = new Map<string, T[]>();
  const sorted = [...items].sort((a, b) => getLabel(a).localeCompare(getLabel(b)));
  for (const item of sorted) {
    const ch = getLabel(item).charAt(0).toUpperCase();
    const letter = /[A-Z]/.test(ch) ? ch : '#';
    const arr = map.get(letter) || [];
    arr.push(item);
    map.set(letter, arr);
  }
  return Array.from(map.entries()).map(([letter, list]) => ({
    letter,
    items: list,
  }));
}

export function countActiveExploreFilters(f: ExploreFilterState): number {
  let count = 0;
  if (f.sortBy !== 'popularity') count++;
  if (f.minReviews > 0) count++;
  if (f.mediaType !== 'all') count++;
  if (f.animeMode !== 'all') count++;
  if (f.genres.length > 0) count++;
  if (f.country) count++;
  if (f.language) count++;
  if (f.duration) count++;
  if (f.decade) count++;
  if (f.ageMax && f.ageMax !== '18') count++;
  if (f.ott.length > 0) count++;
  if (f.selectFlag) count++;
  if (f.familyFlag) count++;
  if (f.awardsFlag) count++;
  if (f.categoryTag) count++;
  if (f.franchiseId) count++;
  return count;
}
