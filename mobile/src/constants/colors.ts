// Design System — Moctale Dark Cinema UI
// All color tokens derived from the PRD design spec

export const Colors = {
  // ── Backgrounds ──────────────────────────────────────────────
  bg: {
    primary: '#0B0B0F',      // OLED canvas — main app background
    elevated: '#16161E',     // Cards, modals, bottom sheets
    cardHover: '#1F1F2B',    // Active / pressed card states
    input: '#1F1F2B',        // Text input backgrounds
  },

  // ── Text ─────────────────────────────────────────────────────
  text: {
    primary: '#FFFFFF',
    secondary: '#9CA3AF',
    muted: '#6B7280',
    mutedRank: '#4B5563',    // Oversized rank numerals in Most Interested
    disabled: '#374151',
  },

  // ── Accent ───────────────────────────────────────────────────
  accent: {
    hype: '#FF6B2C',         // Flame icon, Interested counters
    primary: '#8B5CF6',      // Primary purple CTA
    primaryLight: '#A78BFA',
  },

  // ── Verdict Badges ───────────────────────────────────────────
  verdict: {
    perfect: '#10B981',
    goForIt: '#3B82F6',
    timepass: '#F59E0B',
    skipIt: '#EF4444',
  },

  // ── Borders ──────────────────────────────────────────────────
  border: {
    subtle: '#1F1F29',
    default: '#2D2D3A',
  },

  // ── Gradients (for LinearGradient component) ──────────────────
  gradient: {
    // Ambient purple glow behind home header
    ambientGlow: ['#2A1942', '#0B0B0F'] as const,
    // Backdrop fade on movie detail page
    backdropFade: ['transparent', '#0B0B0F'] as const,
    // Card bottom fade
    cardFade: ['transparent', 'rgba(11,11,15,0.95)'] as const,
  },

  // ── Utility ──────────────────────────────────────────────────
  transparent: 'transparent',
  white: '#FFFFFF',
  black: '#000000',
  overlay: 'rgba(0,0,0,0.6)',
} as const;

export type ColorToken = typeof Colors;

