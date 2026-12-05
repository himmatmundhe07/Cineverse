import { DEVICE_PROFILE } from './deviceTier';

export type TmdbPosterSize = 'w185' | 'w342' | 'w500' | 'w780';
export type TmdbProfileSize = 'w185' | 'w342' | 'h632';
export type TmdbBackdropSize = 'w500' | 'w780' | 'w1280';

export type TmdbImageSize = TmdbPosterSize | TmdbProfileSize | TmdbBackdropSize;

function resolveOptimalSize(size: TmdbImageSize): TmdbImageSize {
  if (!DEVICE_PROFILE.isLowEndDevice) {
    if (size === 'w342') return DEVICE_PROFILE.listPosterSize;
    return size;
  }

  switch (size) {
    case 'w342':
      return DEVICE_PROFILE.listPosterSize;
    case 'w500':
      return DEVICE_PROFILE.detailPosterSize;
    case 'w780':
    case 'w1280':
      return DEVICE_PROFILE.backdropSize;
    case 'h632':
      return 'w342';
    default:
      return size;
  }
}

export function getTmdbImageUrl(
  path?: string | null,
  size: TmdbImageSize = DEVICE_PROFILE.listPosterSize
): string | null {
  if (!path || typeof path !== 'string' || !path.trim()) return null;
  if (path.startsWith('http://') || path.startsWith('https://')) {
    return path;
  }
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const effectiveSize = resolveOptimalSize(size);
  return `https://image.tmdb.org/t/p/${effectiveSize}${normalizedPath}`;
}
