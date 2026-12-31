import { useEffect, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { useRestTimer } from '@/lib/rest-timer-context';

const PRESETS = [60, 90, 120, 180];

// The countdown ticks inside this component only, so the screen around it
// (and its text fields) doesn't redraw every second.
export function RestTimer() {
  const timer = useRestTimer();
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (timer.endsAt === null) return;
    setNow(Date.now());
    const interval = setInterval(() => setNow(Date.now()), 250);
    return () => clearInterval(interval);
  }, [timer.endsAt]);

  if (timer.endsAt !== null) {
    const remaining = Math.max(0, Math.ceil((timer.endsAt - now) / 1000));
    return (
      <View style={[styles.box, styles.boxActive]}>
        <Text style={styles.label}>Rest</Text>
        <Text
          style={styles.time}
          accessibilityLabel={`${remaining} seconds of rest left`}
          accessibilityLiveRegion="polite">
          {formatTime(remaining)}
        </Text>
        <Pressable
          onPress={() => timer.addTime(30)}
          hitSlop={8}
          style={styles.action}
          accessibilityRole="button"
          accessibilityLabel="Add 30 seconds">
          <Text style={styles.actionText}>+30s</Text>
        </Pressable>
        <Pressable
          onPress={timer.stop}
          hitSlop={8}
          style={styles.action}
          accessibilityRole="button"
          accessibilityLabel="Skip rest">
          <Text style={styles.actionText}>Skip</Text>
        </Pressable>
      </View>
    );
  }

  return (
    <View style={[styles.box, timer.done && styles.boxDone]}>
      <Text style={[styles.label, timer.done && styles.labelDone]}>
        {timer.done ? 'Rest over' : 'Rest'}
      </Text>
      <View style={styles.presets}>
        {PRESETS.map((seconds) => {
          const selected = timer.length === seconds;
          return (
            <Pressable
              key={seconds}
              onPress={() => timer.start(seconds)}
              hitSlop={{ top: 8, bottom: 8 }}
              style={[styles.chip, selected && styles.chipSelected]}
              accessibilityRole="button"
              accessibilityLabel={`Start ${formatTime(seconds)} rest`}>
              <Text style={[styles.chipText, selected && styles.chipTextSelected]}>
                {formatTime(seconds)}
              </Text>
            </Pressable>
          );
        })}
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
    minHeight: 56,
  },
  boxActive: { borderColor: Colors.text },
  boxDone: { borderColor: Colors.success },
  label: { color: Colors.textMuted, fontSize: FontSize.sm, fontWeight: '700', width: 72 },
  labelDone: { color: Colors.success },
  time: {
    flex: 1,
    color: Colors.text,
    fontSize: FontSize.xl,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
  },
  action: {
    minHeight: 44,
    minWidth: 44,
    paddingHorizontal: Spacing.sm,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actionText: { color: Colors.text, fontSize: FontSize.sm, fontWeight: '700' },
  presets: { flex: 1, flexDirection: 'row', justifyContent: 'space-between' },
  chip: {
    minHeight: 36,
    justifyContent: 'center',
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.pill,
    paddingHorizontal: 10,
  },
  chipSelected: { borderColor: Colors.textSecondary },
  chipText: { color: Colors.textSecondary, fontSize: FontSize.xs, fontWeight: '600' },
  chipTextSelected: { color: Colors.text },
});
