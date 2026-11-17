// Typography Scale — Moctale Cinema UI
import { TextStyle } from 'react-native';

export const FontFamily = {
  regular: 'Inter_400Regular',
  medium: 'Inter_500Medium',
  semiBold: 'Inter_600SemiBold',
  bold: 'Inter_700Bold',
  extraBold: 'Inter_800ExtraBold',
} as const;

export const Typography = {
  // ── Display ──────────────────────────────────────────────────
  rankNumeral: {
    fontSize: 44,
    fontFamily: FontFamily.extraBold,
    lineHeight: 48,
  } as TextStyle,

  // ── Headings ─────────────────────────────────────────────────
  sectionHeader: {
    fontSize: 18,
    fontFamily: FontFamily.bold,
    lineHeight: 24,
  } as TextStyle,

  movieTitle: {
    fontSize: 20,
    fontFamily: FontFamily.bold,
    lineHeight: 26,
  } as TextStyle,

  // ── Body ─────────────────────────────────────────────────────
  cardTitle: {
    fontSize: 14,
    fontFamily: FontFamily.semiBold,
    lineHeight: 18,
  } as TextStyle,

  cardSubtitle: {
    fontSize: 12,
    fontFamily: FontFamily.regular,
    lineHeight: 16,
  } as TextStyle,

  body: {
    fontSize: 14,
    fontFamily: FontFamily.regular,
    lineHeight: 20,
  } as TextStyle,

  bodyMedium: {
    fontSize: 14,
    fontFamily: FontFamily.medium,
    lineHeight: 20,
  } as TextStyle,

  caption: {
    fontSize: 11,
    fontFamily: FontFamily.regular,
    lineHeight: 14,
  } as TextStyle,

  // ── Metadata ─────────────────────────────────────────────────
  hypeCounter: {
    fontSize: 13,
    fontFamily: FontFamily.semiBold,
    lineHeight: 16,
  } as TextStyle,

  verdictBadge: {
    fontSize: 11,
    fontFamily: FontFamily.bold,
    lineHeight: 14,
    letterSpacing: 0.5,
  } as TextStyle,
} as const;

