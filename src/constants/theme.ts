/**
 * StarLift design tokens.
 * Dark-only (see app.json -> userInterfaceStyle): a black ground, grouped
 * rounded cards, and one green that means go, done, progress or selected.
 */

export const Colors = {
  background: '#000000',
  surface: '#1C1C1E',
  surfaceElevated: '#2C2C2E',
  border: '#38383A',
  text: '#FFFFFF',
  // Both pass 4.5:1 for small text on background, surface and surfaceElevated.
  textSecondary: '#AEAEB2',
  textMuted: '#98989F',
  accent: '#30D158',
  accentText: '#000000',
  // Green wash behind selected chips and badges.
  accentSoft: 'rgba(48, 209, 88, 0.16)',
  danger: '#FF453A',
  success: '#30D158',
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 20,
  xl: 32,
  xxl: 48,
} as const;

export const Radius = {
  sm: 10,
  md: 16,
  lg: 20,
  pill: 999,
} as const;

export const FontSize = {
  xs: 12,
  sm: 14,
  md: 16,
  lg: 18,
  xl: 22,
  xxl: 28,
  display: 34,
} as const;
