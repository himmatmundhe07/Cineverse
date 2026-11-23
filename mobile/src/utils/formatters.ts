// Shared utility formatters

/**
 * Format interested count: 62200 → "62.2K", 1200000 → "1.2M"
 */
export function formatInterestedCount(count: number): string {
  if (count >= 1_000_000) {
    return `${(count / 1_000_000).toFixed(1)}M`;
  }
  if (count >= 1_000) {
    return `${(count / 1_000).toFixed(1)}K`;
  }
  return count.toString();
}

/**
 * Format star rating: 4.5 → "4.5", 0 → "No ratings"
 */
export function formatStarRating(rating: number, count?: number): string {
  if (!rating) return 'No ratings';
  const stars = rating.toFixed(1);
  if (count !== undefined) {
    return `${stars} (${formatInterestedCount(count)})`;
  }
  return `${stars}`;
}

/**
 * Format runtime: 148 → "2h 28m"
 */
export function formatRuntime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

/**
 * Format release date to readable: "2026-05-01" → "1 May 2026"
 */
export function formatReleaseDate(dateStr: string): string {
  if (!dateStr) return 'TBA';
  return new Date(dateStr).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });
}

/**
 * Check if a date is in the future (upcoming)
 */
export function isUpcoming(dateStr?: string): boolean {
  if (!dateStr) return false;
  return new Date(dateStr) > new Date();
}

/**
 * Get short month-year label: "2026-05-01" → "May 2026"
 */
export function formatMonthYear(dateStr: string): string {
  return new Date(dateStr).toLocaleDateString('en-IN', {
    month: 'long',
    year: 'numeric',
  });
}

