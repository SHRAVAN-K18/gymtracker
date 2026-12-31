/**
 * StarLift design tokens.
 * The app is dark-only by design (see app.json -> userInterfaceStyle).
 */

export const Colors = {
  background: '#0B0B0B',
  surface: '#161616',
  surfaceElevated: '#1E1E1E',
  border: '#2A2A2A',
  text: '#FFFFFF',
  // Both pass 4.5:1 for small text on background and surface.
  textSecondary: '#ADADAD',
  textMuted: '#8A8A8A',
  accent: '#FFFFFF',
  accentText: '#000000',
  danger: '#FF453A',
  success: '#30D158',
} as const;

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const Radius = {
  sm: 8,
  md: 12,
  lg: 16,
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
