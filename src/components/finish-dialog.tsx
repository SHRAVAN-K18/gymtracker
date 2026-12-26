import { Modal, StyleSheet, Text, View } from 'react-native';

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
  if (!summary) return null;

  const prCount = summary.prs.length;

  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.title}>WORKOUT SAVED</Text>

          <View style={styles.stats}>
            <Stat value={summary.exercises} label="Exercises" />
            <View style={styles.divider} />
            <Stat value={summary.sets} label="Sets" />
            <View style={styles.divider} />
            <Stat value={formatVolume(summary.volume)} label="Volume (kg)" />
          </View>

          {prCount > 0 && (
            <View style={styles.prList}>
              <Text style={styles.prHeading}>
                {prCount === 1 ? 'New personal record' : `${prCount} new personal records`}
              </Text>
              {summary.prs.slice(0, 3).map((pr) => (
                <View key={pr.exercise_id}>
                  <Text style={styles.prName} numberOfLines={1}>
                    {pr.exercise_name}
                  </Text>
                  <Text style={styles.prDetail}>
                    {pr.best_weight} kg × {pr.best_reps} · est. 1RM {pr.previous_best} → {pr.est_1rm}{' '}
                    kg
                  </Text>
                </View>
              ))}
              {prCount > 3 && <Text style={styles.prDetail}>+{prCount - 3} more</Text>}
            </View>
          )}

          <Button label="DONE" onPress={onClose} style={styles.button} />
        </View>
      </View>
    </Modal>
  );
}

function Stat({ value, label }: { value: string | number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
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
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.lg,
    paddingVertical: Spacing.md,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: Colors.border,
  },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { color: Colors.text, fontSize: FontSize.xl, fontWeight: '800' },
  statLabel: { color: Colors.textSecondary, fontSize: FontSize.xs, marginTop: Spacing.xs },
  divider: { width: 1, height: 32, backgroundColor: Colors.border },
  prList: { marginTop: Spacing.md, gap: Spacing.sm },
  prHeading: { color: Colors.success, fontSize: FontSize.sm, fontWeight: '700' },
  prName: { color: Colors.text, fontSize: FontSize.md, fontWeight: '600' },
  prDetail: { color: Colors.textSecondary, fontSize: FontSize.xs, marginTop: 2 },
  button: { marginTop: Spacing.lg },
});
