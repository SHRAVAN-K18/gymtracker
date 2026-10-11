import { useEffect, useState } from 'react';
import { Animated, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { Confetti } from '@/components/confetti';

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
  const [scale] = useState(() => new Animated.Value(0.9));
  const [fade] = useState(() => new Animated.Value(0));

  useEffect(() => {
    if (!summary) return;
    scale.setValue(0.9);
    fade.setValue(0);
    Animated.parallel([
      Animated.spring(scale, { toValue: 1, friction: 7, tension: 80, useNativeDriver: true }),
      Animated.timing(fade, { toValue: 1, duration: 220, useNativeDriver: true }),
    ]).start();
  }, [summary, scale, fade]);

  if (!summary) return null;

  const prCount = summary.prs.length;
  const hasPr = prCount > 0;

  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Animated.View style={[styles.card, { opacity: fade, transform: [{ scale }] }]}>
          <Text style={styles.eyebrow}>
            {hasPr ? '★  PERSONAL RECORD  ★' : 'WORKOUT COMPLETE'}
          </Text>
          <Text style={styles.title}>
            {hasPr ? (prCount === 1 ? 'NEW PR!' : `${prCount} NEW PRs!`) : 'NICE WORK'}
          </Text>
          <Text style={styles.subtitle}>
            {hasPr
              ? 'You beat your previous best. Strength is going up.'
              : 'Your workout is saved to your history.'}
          </Text>

          <View style={styles.stats}>
            <Stat value={summary.exercises} label="EXERCISES" />
            <View style={styles.divider} />
            <Stat value={summary.sets} label="SETS" />
            <View style={styles.divider} />
            <Stat value={formatVolume(summary.volume)} label="VOLUME KG" />
          </View>

          {hasPr && (
            <View style={styles.prList}>
              {summary.prs.slice(0, 3).map((pr) => (
                <View key={pr.exercise_id} style={styles.prRow}>
                  <Text style={styles.prName} numberOfLines={1}>
                    {pr.exercise_name}
                  </Text>
                  <Text style={styles.prDetail}>
                    {pr.best_weight} kg × {pr.best_reps} · est. 1RM {pr.previous_best} →{' '}
                    {pr.est_1rm} kg
                  </Text>
                </View>
              ))}
              {prCount > 3 && <Text style={styles.more}>+{prCount - 3} more</Text>}
            </View>
          )}

          <Pressable style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]} onPress={onClose}>
            <Text style={styles.buttonText}>DONE</Text>
          </Pressable>
        </Animated.View>

        {/* Rendered last so the poppers fly over the card. Touches pass through. */}
        <Confetti />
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

// Strict black and white on purpose.
const WHITE = '#FFFFFF';
const BLACK = '#000000';
const WHITE_FAINT = 'rgba(255,255,255,0.25)';

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.88)',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    alignSelf: 'center',
    backgroundColor: BLACK,
    borderWidth: 1,
    borderColor: WHITE,
    borderRadius: 20,
    padding: 24,
  },
  eyebrow: {
    color: WHITE,
    opacity: 0.7,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 2,
    textAlign: 'center',
  },
  title: {
    color: WHITE,
    fontSize: 36,
    fontWeight: '900',
    letterSpacing: 2,
    textAlign: 'center',
    marginTop: 10,
  },
  subtitle: {
    color: WHITE,
    opacity: 0.7,
    fontSize: 14,
    textAlign: 'center',
    marginTop: 8,
  },
  stats: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: 22,
    paddingVertical: 14,
    borderTopWidth: 1,
    borderBottomWidth: 1,
    borderColor: WHITE_FAINT,
  },
  stat: { flex: 1, alignItems: 'center' },
  statValue: { color: WHITE, fontSize: 24, fontWeight: '800' },
  statLabel: { color: WHITE, opacity: 0.6, fontSize: 10, letterSpacing: 1, marginTop: 4 },
  divider: { width: 1, height: 32, backgroundColor: WHITE_FAINT },
  prList: { marginTop: 18, gap: 12 },
  prRow: {},
  prName: { color: WHITE, fontSize: 16, fontWeight: '700' },
  prDetail: { color: WHITE, opacity: 0.65, fontSize: 12, marginTop: 2 },
  more: { color: WHITE, opacity: 0.6, fontSize: 12 },
  button: {
    marginTop: 24,
    backgroundColor: WHITE,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  buttonPressed: { opacity: 0.85 },
  buttonText: { color: BLACK, fontSize: 16, fontWeight: '800', letterSpacing: 1 },
});