export * from './colors';
export * from './typography';
export * from './layout';

// ── Industries ──────────────────────────────────────────────────
export const INDUSTRIES = [
  'All',
  'Bollywood',
  'Tollywood',
  'Kollywood',
  'Mollywood',
  'Sandalwood',
  'Marathi',
  'Bengali',
  'Hollywood',
  'Korean',
  'Japanese',
  'International',
] as const;

export type Industry = (typeof INDUSTRIES)[number];

// ── OTT Platforms ───────────────────────────────────────────────
export const OTT_PLATFORMS = [
  { id: 'netflix', name: 'Netflix', color: '#E50914' },
  { id: 'prime', name: 'Prime Video', color: '#00A8E0' },
  { id: 'jiohotstar', name: 'JioHotstar', color: '#1F80E0' },
  { id: 'sonyliv', name: 'SonyLIV', color: '#FF5733' },
  { id: 'zee5', name: 'ZEE5', color: '#7B2FBE' },
  { id: 'aha', name: 'Aha', color: '#F5A623' },
  { id: 'mxplayer', name: 'MX Player', color: '#FF6600' },
] as const;

// ── Verdict System ───────────────────────────────────────────────
export const VERDICTS = [
  { id: 'perfect', label: 'Perfect', icon: 'sparkles', colorKey: 'perfect' as const },
  { id: 'go_for_it', label: 'Go For It', icon: 'thumbs-up', colorKey: 'goForIt' as const },
  { id: 'timepass', label: 'Timepass', icon: 'remove-circle', colorKey: 'timepass' as const },
  { id: 'skip_it', label: 'Skip It', icon: 'thumbs-down', colorKey: 'skipIt' as const },
] as const;

export type VerdictId = 'perfect' | 'go_for_it' | 'timepass' | 'skip_it';

// ── TMDB Image Base URLs ─────────────────────────────────────────
export const TMDB_IMAGE_BASE = {
  poster: {
    sm: 'https://image.tmdb.org/t/p/w185',
    md: 'https://image.tmdb.org/t/p/w342',
    lg: 'https://image.tmdb.org/t/p/w500',
    xl: 'https://image.tmdb.org/t/p/w780',
  },
  backdrop: {
    md: 'https://image.tmdb.org/t/p/w780',
    lg: 'https://image.tmdb.org/t/p/w1280',
    original: 'https://image.tmdb.org/t/p/original',
  },
  profile: {
    sm: 'https://image.tmdb.org/t/p/w185',
    md: 'https://image.tmdb.org/t/p/w342',
  },
} as const;

