import { StyleSheet, Text as RNText, TextProps, TextStyle } from 'react-native';

import { Fonts } from '@/constants/theme';

const BODY_BY_WEIGHT: Record<string, string> = {
  normal: Fonts.body,
  '100': Fonts.body,
  '200': Fonts.body,
  '300': Fonts.body,
  '400': Fonts.body,
  '500': Fonts.bodyMedium,
  '600': Fonts.bodySemi,
  bold: Fonts.bodyBold,
  '700': Fonts.bodyBold,
  '800': Fonts.bodyBold,
  '900': Fonts.bodyBold,
};

// The app's Text: body copy in Familjen Grotesk at the weight the style asks for.
// A style that names its own fontFamily (headlines, numbers) is left alone.
export function Text({ style, ...props }: TextProps) {
  const flat = (StyleSheet.flatten(style) ?? {}) as TextStyle;
  if (flat.fontFamily) return <RNText style={style} {...props} />;
  const family = BODY_BY_WEIGHT[String(flat.fontWeight ?? '400')] ?? Fonts.body;
  return <RNText style={[style, { fontFamily: family, fontWeight: 'normal' }]} {...props} />;
}
