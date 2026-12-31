import { router } from 'expo-router';
import { Image, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Screen } from '@/components/ui';
import { Colors, FontSize, Spacing } from '@/constants/theme';

export default function LandingScreen() {
  const insets = useSafeAreaInsets();

  return (
    <Screen style={[styles.container, { paddingTop: insets.top + Spacing.xxl }]}>
      <View style={styles.hero}>
        <Image
          source={require('../../assets/images/logo-mark.png')}
          style={styles.logo}
          accessible={false}
        />
        <Text style={styles.title} accessibilityRole="header">
          STARLIFT
        </Text>
        <Text style={styles.subtitle}>Log your lifts. Watch your progress.</Text>
      </View>

      <View style={[styles.actions, { paddingBottom: insets.bottom + Spacing.lg }]}>
        <Button label="Log in" onPress={() => router.push('/login')} />
        <Button
          label="Create account"
          variant="secondary"
          onPress={() => router.push('/signup')}
        />
      </View>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    justifyContent: 'space-between',
    padding: Spacing.lg,
  },
  hero: {
    alignItems: 'center',
    marginTop: Spacing.xxl,
  },
  logo: {
    width: 150,
    height: 150,
    marginBottom: Spacing.lg,
  },
  title: {
    fontSize: FontSize.display,
    fontWeight: '800',
    color: Colors.text,
    letterSpacing: 6,
    marginBottom: Spacing.sm,
  },
  subtitle: {
    color: Colors.textSecondary,
    fontSize: FontSize.md,
    textAlign: 'center',
  },
  actions: {
    gap: Spacing.sm,
  },
});
