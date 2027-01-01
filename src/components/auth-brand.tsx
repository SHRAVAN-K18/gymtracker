import { Image, StyleSheet, View } from 'react-native';
import { Text } from '@/components/text';

import { Colors, Fonts, FontSize, Spacing } from '@/constants/theme';

// Logo, app name and tagline shown at the top of the login and sign-up screens.
export function AuthBrand() {
  return (
    <View style={styles.brand}>
      <Image source={require('../../assets/images/logo-mark.png')} style={styles.logo} accessible={false} />
      <Text style={styles.appName} accessibilityRole="header">
        StarLift
      </Text>
      <Text style={styles.tagline}>Log your lifts. Watch your progress.</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  brand: {
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  logo: {
    width: 80,
    height: 80,
    marginBottom: Spacing.md,
  },
  appName: { color: Colors.text, fontFamily: Fonts.display, fontSize: 40 },
  tagline: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    marginTop: Spacing.xs,
  },
});
