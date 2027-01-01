/**
 * StarLift design tokens: the "One at a time" look in black and white.
 * One thing fills the screen at a time, on pure black or pure white. Grey is
 * only for quiet text and inputs, gold only marks a personal record, and red
 * is only for errors and deletes.
 */

export const Colors = {
  background: '#000000',
  surface: '#161616',
  surfaceElevated: '#262626',
  border: '#2E2E2E',
  text: '#FFFFFF',
  // Both pass 4.5:1 for small text on background, surface and surfaceElevated.
  textSecondary: '#BDBDBD',
  textMuted: '#A3A3A3',
  // Selection and markers.
  accent: '#FFFFFF',
  accentText: '#000000',
  accentSoft: 'rgba(255, 255, 255, 0.16)',
  link: '#FFFFFF',
  // White sheets and buttons, with their text and quiet text.
  primary: '#FFFFFF',
  primaryText: '#000000',
  inkMuted: '#595959',
  // Input fields on a white sheet.
  sheetField: '#EDEDED',
  // Personal records.
  record: '#FFC21A',
  danger: '#FF7570',
  success: '#FFFFFF',
} as const;

// Loaded in app/_layout.tsx. Custom faces carry their own weight, so styles
// using them should not also set fontWeight.
export const Fonts = {
  // Titles and giant numbers.
  display: 'FamiljenGrotesk_700Bold',
  heading: 'FamiljenGrotesk_700Bold',
  number: 'FamiljenGrotesk_700Bold',
  numberSemi: 'FamiljenGrotesk_600SemiBold',
  body: 'FamiljenGrotesk_400Regular',
  bodyMedium: 'FamiljenGrotesk_500Medium',
  bodySemi: 'FamiljenGrotesk_600SemiBold',
  bodyBold: 'FamiljenGrotesk_700Bold',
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
  sm: 12,
  md: 16,
  lg: 24,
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
