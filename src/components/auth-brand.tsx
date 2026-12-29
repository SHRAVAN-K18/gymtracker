import { Image, StyleSheet, Text, View } from 'react-native';

import { Colors, FontSize, Spacing } from '@/constants/theme';

// Logo, app name and tagline shown at the top of the login and sign-up screens.
export function AuthBrand() {
  return (
    <View style={styles.brand}>
      <Image source={require('../../assets/images/logo-mark.png')} style={styles.logo} accessible={false} />
      <Text style={styles.appName} accessibilityRole="header">
        STARLIFT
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
    width: 96,
    height: 96,
    marginBottom: Spacing.md,
  },
  appName: {
    color: Colors.text,
    fontSize: FontSize.xxl,
    fontWeight: '800',
    letterSpacing: 6,
  },
  tagline: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    marginTop: Spacing.xs,
  },
});
