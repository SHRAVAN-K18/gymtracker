import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Screen } from '@/components/ui';
import { Colors, FontSize, Spacing } from '@/constants/theme';

export default function LandingScreen() {
  const insets = useSafeAreaInsets();

  return (
    <Screen style={[styles.container, { paddingTop: insets.top + Spacing.xxl }]}>
      <View style={styles.hero}>
        <Text style={styles.title}>GYMTRACKER</Text>
        <Text style={styles.subtitle}>Track your workouts. Track your progress.</Text>
      </View>

      <View style={[styles.actions, { paddingBottom: insets.bottom + Spacing.lg }]}>
        <Button label="LOG IN" onPress={() => router.push('/login')} />
        <Button
          label="CREATE ACCOUNT"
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
  title: {
    fontSize: FontSize.display,
    fontWeight: '800',
    color: Colors.text,
    letterSpacing: 1,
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
