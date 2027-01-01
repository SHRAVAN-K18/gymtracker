import { useLocalSearchParams } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Header, Screen } from '@/components/ui';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { LEGAL_TITLES, legalIsDraft, legalText, type LegalDoc } from '@/content/legal';

// Terms, privacy policy and refund policy. Open without signing in, so people
// can read them before creating an account. /legal?doc=terms|privacy|refunds
export default function LegalScreen() {
  const insets = useSafeAreaInsets();
  const { doc: param } = useLocalSearchParams<{ doc?: string }>();
  const doc: LegalDoc = param === 'privacy' || param === 'refunds' ? param : 'terms';

  return (
    <Screen style={{ paddingTop: insets.top + Spacing.md, paddingHorizontal: Spacing.lg }}>
      <Header title={LEGAL_TITLES[doc]} />
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.xl }}>
        {legalIsDraft && (
          <View style={styles.draft}>
            <Text style={styles.draftText}>Draft. Details are still being finalised.</Text>
          </View>
        )}
        {legalText(doc)
          .split('\n')
          .map((line, i) => {
            if (line.startsWith('## ')) {
              return (
                <Text key={i} style={styles.heading}>
                  {line.slice(3)}
                </Text>
              );
            }
            if (line.startsWith('- ')) {
              return (
                <View key={i} style={styles.bulletRow}>
                  <Text style={styles.bullet}>•</Text>
                  <Text style={[styles.body, styles.bulletText]}>{line.slice(2)}</Text>
                </View>
              );
            }
            if (line.trim() === '') return <View key={i} style={styles.gap} />;
            return (
              <Text key={i} style={styles.body}>
                {line}
              </Text>
            );
          })}
      </ScrollView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  draft: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    padding: Spacing.sm,
    marginBottom: Spacing.md,
  },
  draftText: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    textAlign: 'center',
  },
  heading: {
    color: Colors.text,
    fontSize: FontSize.md,
    fontWeight: '700',
    marginTop: Spacing.sm,
    marginBottom: Spacing.xs,
  },
  body: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 21,
  },
  bulletRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: 4,
  },
  bullet: {
    color: Colors.textMuted,
    fontSize: FontSize.sm,
    lineHeight: 21,
  },
  bulletText: {
    flex: 1,
  },
  gap: {
    height: Spacing.sm,
  },
});
