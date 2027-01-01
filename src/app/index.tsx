import { router } from 'expo-router';
import { Image, StyleSheet, View } from 'react-native';
import { Text } from '@/components/text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Screen } from '@/components/ui';
import { Colors, Fonts, FontSize, Spacing } from '@/constants/theme';

export default function LandingScreen() {
  const insets = useSafeAreaInsets();

  return (
    <Screen style={[styles.container, { paddingTop: insets.top + Spacing.lg }]}>
      <View style={styles.brandRow}>
        <Image
          source={require('../../assets/images/logo-mark.png')}
          style={styles.mark}
          accessible={false}
        />
        <Text style={styles.brand}>StarLift</Text>
      </View>

      <View style={styles.hero}>
        <Image
          source={require('../../assets/images/logo-mark.png')}
          style={styles.logo}
          accessible={false}
        />
        <Text style={styles.headline} accessibilityRole="header">
          Log your lifts.
        </Text>
        <Text style={[styles.headline, styles.headlineAccent]}>Watch your progress.</Text>
        <Text style={styles.body}>
          Sets, reps and weight in seconds. Charts and personal records that show you getting
          stronger.
        </Text>
      </View>

      <View style={[styles.actions, { paddingBottom: insets.bottom + Spacing.lg }]}>
        <Button label="Create account" onPress={() => router.push('/signup')} />
        <Button label="Log in" variant="secondary" onPress={() => router.push('/login')} />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingHorizontal: Spacing.lg,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
  },
  mark: {
    width: 32,
    height: 32,
  },
  brand: { color: Colors.text, fontFamily: Fonts.heading, fontSize: FontSize.xl },
  hero: {
    flex: 1,
    justifyContent: 'center',
  },
  logo: {
    width: 120,
    height: 120,
    marginBottom: Spacing.xl,
  },
  headline: { color: Colors.text, fontFamily: Fonts.display, fontSize: 56, lineHeight: 58, letterSpacing: -1.7 },
  headlineAccent: {
    color: Colors.textMuted,
  },
  body: {
    color: Colors.textSecondary,
    fontSize: FontSize.lg - 1,
    lineHeight: 24,
    marginTop: Spacing.md,
    maxWidth: 340,
  },
  actions: {
    gap: Spacing.sm + 2,
  },
});
