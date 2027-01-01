import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Modal, ScrollView, StyleSheet, Vibration, View } from 'react-native';
import { Text } from '@/components/text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button } from '@/components/ui';
import { Colors, Fonts, FontSize, Spacing } from '@/constants/theme';

export type PrResult = {
  exercise_id: number;
  exercise_name: string;
  best_weight: number;
  best_reps: number;
  est_1rm: number;
  previous_best: number;
};

export type FinishSummary = {
  exercises: number;
  sets: number;
  volume: number;
  prs: PrResult[];
};

type Props = {
  summary: FinishSummary | null;
  onClose: () => void;
};

// Full-screen summary after a workout. The screen turns white, and one giant
// number leads: the best record, or the weight lifted when there is none.
export function FinishDialog({ summary, onClose }: Props) {
  const insets = useSafeAreaInsets();
  const prCount = summary?.prs.length ?? 0;

  // One celebratory buzz when a record is set: the moment worth feeling.
  useEffect(() => {
    if (prCount > 0) Vibration.vibrate(PR_PATTERN);
  }, [prCount]);

  if (!summary) return null;

  const [top, ...others] = summary.prs;

  return (
    <Modal visible animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <StatusBar style="dark" />
      <View
        style={[styles.screen, { paddingTop: insets.top + Spacing.xl }]}
        accessibilityViewIsModal>
        <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          <Text style={styles.title} maxFontSizeMultiplier={1.15} accessibilityRole="header">
            {top ? (prCount === 1 ? 'New personal record' : `${prCount} new records`) : 'Workout complete'}
          </Text>

          <Text
            style={styles.giant}
            numberOfLines={1}
            adjustsFontSizeToFit
            allowFontScaling={false}>
            {top ? top.best_weight : formatVolume(summary.volume)}
          </Text>
          <View style={styles.giantRow}>
            <Text style={styles.giantLabel}>{top ? `${top.exercise_name}, kg` : 'kg lifted'}</Text>
            {top && <Text style={styles.giantLabel}>× {top.best_reps}</Text>}
          </View>
          {top && top.previous_best > 0 && (
            <Text style={styles.detail}>
              Estimated 1RM up from {formatNumber(top.previous_best)} to {formatNumber(top.est_1rm)} kg
            </Text>
          )}

          <Text style={styles.totals}>
            {summary.exercises} {summary.exercises === 1 ? 'exercise' : 'exercises'}, {summary.sets}{' '}
            {summary.sets === 1 ? 'set' : 'sets'}
            {top ? `, ${formatVolume(summary.volume)} kg lifted` : ''}
          </Text>

          {others.length > 0 && (
            <View style={styles.otherCard}>
              {others.slice(0, 4).map((pr, i) => (
                <View key={pr.exercise_id} style={[styles.otherRow, i > 0 && styles.otherDivider]}>
                  <Text style={styles.otherName} numberOfLines={1}>
                    {pr.exercise_name}
                  </Text>
                  <Text style={styles.otherSet}>
                    {pr.best_weight} kg × {pr.best_reps}
                  </Text>
                </View>
              ))}
              {others.length > 4 && (
                <Text style={styles.more}>+{others.length - 4} more records</Text>
              )}
            </View>
          )}
        </ScrollView>

        <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.md }]}>
          <Button label="Done" variant="inverse" onPress={onClose} />
        </View>
      </View>
    </Modal>
  );
}

const PR_PATTERN = [0, 120, 80, 120, 80, 260];

function formatNumber(n: number) {
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function formatVolume(volume: number) {
  if (volume >= 1000) return `${(volume / 1000).toFixed(1)}k`;
  return String(Math.round(volume));
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.primary,
  },
  content: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  title: {
    color: Colors.primaryText,
    fontFamily: Fonts.display,
    fontSize: 48,
    lineHeight: 50,
    letterSpacing: -1.4,
  },
  giant: {
    color: Colors.primaryText,
    fontFamily: Fonts.display,
    fontSize: 200,
    lineHeight: 210,
    letterSpacing: -8,
    marginTop: Spacing.lg,
  },
  giantRow: { flexDirection: 'row', justifyContent: 'space-between', gap: Spacing.md },
  giantLabel: { flexShrink: 1, color: Colors.primaryText, fontSize: FontSize.lg, fontWeight: '600' },
  detail: { color: Colors.inkMuted, fontSize: FontSize.md, marginTop: Spacing.xs },
  totals: { color: Colors.primaryText, fontSize: FontSize.md, fontWeight: '500', marginTop: Spacing.lg },
  otherCard: {
    marginTop: Spacing.lg,
    borderTopWidth: 1,
    borderTopColor: '#D6D6D6',
  },
  otherRow: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 56,
    gap: Spacing.md,
  },
  otherDivider: {
    borderTopWidth: 1,
    borderTopColor: '#D6D6D6',
  },
  otherName: { flex: 1, color: Colors.primaryText, fontSize: FontSize.md, fontWeight: '600' },
  otherSet: { color: Colors.primaryText, fontFamily: Fonts.number, fontSize: 20 },
  more: { color: Colors.inkMuted, fontSize: FontSize.sm, paddingBottom: Spacing.md },
  footer: {
    paddingHorizontal: Spacing.lg,
    paddingTop: Spacing.sm,
  },
});
