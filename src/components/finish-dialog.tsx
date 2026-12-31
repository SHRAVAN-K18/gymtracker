import { useEffect } from 'react';
import { Modal, StyleSheet, Text, Vibration, View } from 'react-native';

import { Button } from '@/components/ui';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';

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

export function FinishDialog({ summary, onClose }: Props) {
  const prCount = summary?.prs.length ?? 0;

  // One celebratory buzz when a record is set: the moment worth feeling.
  useEffect(() => {
    if (prCount > 0) Vibration.vibrate(PR_PATTERN);
  }, [prCount]);

  if (!summary) return null;

  const [top, ...others] = summary.prs;
  const totals = `${summary.exercises} ${summary.exercises === 1 ? 'exercise' : 'exercises'} · ${
    summary.sets
  } ${summary.sets === 1 ? 'set' : 'sets'} · ${formatVolume(summary.volume)} kg lifted`;

  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card} accessibilityViewIsModal>
          {top ? (
            <>
              <Text style={styles.prHeading} accessibilityRole="header">
                {prCount === 1 ? 'New personal record' : `${prCount} new personal records`}
              </Text>
              <Text style={styles.prName} numberOfLines={2}>
                {top.exercise_name}
              </Text>
              <Text style={styles.prSet}>
                {top.best_weight} kg × {top.best_reps}
              </Text>
              {top.previous_best > 0 && (
                <Text style={styles.prDetail}>
                  Est. 1RM {formatNumber(top.previous_best)} → {formatNumber(top.est_1rm)} kg
                </Text>
              )}
              {others.slice(0, 2).map((pr) => (
                <Text key={pr.exercise_id} style={styles.prOther} numberOfLines={1}>
                  {pr.exercise_name} · {pr.best_weight} kg × {pr.best_reps}
                </Text>
              ))}
              {others.length > 2 && <Text style={styles.prOther}>+{others.length - 2} more</Text>}
              <Text style={styles.totals}>{totals}</Text>
            </>
          ) : (
            <>
              <Text style={styles.title} accessibilityRole="header">
                Workout saved
              </Text>
              <Text style={styles.totalsPlain}>{totals}</Text>
            </>
          )}

          <Button label="Done" onPress={onClose} style={styles.button} />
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
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.85)',
    justifyContent: 'center',
    padding: Spacing.lg,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    alignSelf: 'center',
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
  },
  title: {
    color: Colors.text,
    fontSize: FontSize.xl,
    fontWeight: '800',
    textAlign: 'center',
  },
  totalsPlain: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
  prHeading: { color: Colors.success, fontSize: FontSize.sm, fontWeight: '700' },
  prName: {
    color: Colors.text,
    fontSize: FontSize.xxl,
    fontWeight: '800',
    marginTop: Spacing.sm,
  },
  prSet: {
    color: Colors.text,
    fontSize: FontSize.display,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    marginTop: Spacing.xs,
  },
  prDetail: { color: Colors.textSecondary, fontSize: FontSize.sm, marginTop: Spacing.xs },
  prOther: { color: Colors.textSecondary, fontSize: FontSize.sm, marginTop: Spacing.sm },
  totals: {
    color: Colors.textMuted,
    fontSize: FontSize.sm,
    marginTop: Spacing.lg,
    paddingTop: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
  },
  button: { marginTop: Spacing.lg },
});
