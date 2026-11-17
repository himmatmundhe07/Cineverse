// Layout constants — spacing, radii, sizes

export const Layout = {
  // ── Spacing ──────────────────────────────────────────────────
  spacing: {
    xs: 4,
    sm: 8,
    md: 12,
    lg: 16,
    xl: 20,
    xxl: 24,
    xxxl: 32,
  },

  // ── Border Radius ────────────────────────────────────────────
  radius: {
    sm: 6,
    md: 10,
    lg: 12,
    xl: 14,
    xxl: 20,
    full: 999,
  },

  // ── Card Sizes ───────────────────────────────────────────────
  posterSmall: { width: 56, height: 84 },      // Most Interested rail thumbnail
  posterCard: { width: 120, height: 180 },      // Horizontal scroll cards
  posterGrid: { width: undefined, height: undefined }, // 2-col grid fills width

  // ── Navigation ───────────────────────────────────────────────
  tabBarHeight: 60,
  headerHeight: 56,

  // ── Poster Aspect Ratio ──────────────────────────────────────
  posterAspectRatio: 2 / 3,

  // ── Screen Padding ───────────────────────────────────────────
  screenPaddingH: 16,
} as const;

