import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';

const PRESETS = [60, 90, 120, 180];

export type RestTimerState = ReturnType<typeof useRestTimer>;

// Counts down from an end timestamp, so it stays correct even if renders are delayed.
export function useRestTimer() {
  const [length, setLength] = useState(90);
  const [endsAt, setEndsAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (endsAt === null) return;
    const timer = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(timer);
  }, [endsAt]);

  const remaining = endsAt === null ? 0 : Math.max(0, Math.ceil((endsAt - now) / 1000));
  const running = endsAt !== null && remaining > 0;
  const finished = endsAt !== null && remaining === 0;

  return {
    length,
    remaining,
    running,
    finished,
    start(seconds = length) {
      setLength(seconds);
      setNow(Date.now());
      setEndsAt(Date.now() + seconds * 1000);
    },
    addTime(seconds: number) {
      setEndsAt((current) => (current === null ? current : current + seconds * 1000));
    },
    stop() {
      setEndsAt(null);
    },
  };
}

export function RestTimer({ timer }: { timer: RestTimerState }) {
  if (timer.running) {
    return (
      <View style={[styles.box, styles.boxActive]}>
        <Text style={styles.label}>REST</Text>
        <Text style={styles.time}>{formatTime(timer.remaining)}</Text>
        <Pressable onPress={() => timer.addTime(30)} hitSlop={8} style={styles.action}>
          <Text style={styles.actionText}>+30s</Text>
        </Pressable>
        <Pressable onPress={timer.stop} hitSlop={8} style={styles.action}>
          <Text style={styles.actionText}>Skip</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={styles.box}>
      <Text style={[styles.label, timer.finished && styles.labelDone]}>
        {timer.finished ? 'REST DONE' : 'REST'}
      </Text>
      <View style={styles.presets}>
        {PRESETS.map((seconds) => (
          <Pressable
            key={seconds}
            onPress={() => timer.start(seconds)}
            style={[styles.chip, timer.length === seconds && styles.chipSelected]}
            accessibilityRole="button"
            accessibilityLabel={`Start ${formatTime(seconds)} rest`}>
            <Text style={[styles.chipText, timer.length === seconds && styles.chipTextSelected]}>
              {formatTime(seconds)}
            </Text>
          </Pressable>
        ))}
      </View>
    </View>
  );
}

function formatTime(total: number) {
  const minutes = Math.floor(total / 60);
  const seconds = total % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

const styles = StyleSheet.create({
  box: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm,
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
    paddingVertical: Spacing.sm,
    minHeight: 52,
  },
  boxActive: { borderColor: Colors.text },
  label: { color: Colors.textMuted, fontSize: FontSize.xs, fontWeight: '700', width: 72 },
  labelDone: { color: Colors.success },
  time: {
    flex: 1,
    color: Colors.text,
    fontSize: FontSize.xl,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  action: { paddingHorizontal: Spacing.sm },
  actionText: { color: Colors.text, fontSize: FontSize.sm, fontWeight: '700' },
  presets: { flex: 1, flexDirection: 'row', justifyContent: 'space-between' },
  chip: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  chipSelected: { borderColor: Colors.textSecondary },
  chipText: { color: Colors.textSecondary, fontSize: FontSize.xs, fontWeight: '600' },
  chipTextSelected: { color: Colors.text },
});
