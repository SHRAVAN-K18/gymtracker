import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, TextInput, View } from 'react-native';
import { Text } from '@/components/text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RestTimer } from '@/components/rest-timer';
import { Button, Header, Screen } from '@/components/ui';
import { Colors, Fonts, FontSize, Radius, Spacing } from '@/constants/theme';
import { friendlyError } from '@/lib/errors';
import { useRestTimer } from '@/lib/rest-timer-context';
import { supabase } from '@/lib/supabase';

type SetRow = {
  key: string;
  weight: string;
  reps: string;
};

type LastTime = {
  date: string;
  sets: { weight: number; reps: number }[];
};

let nextKey = 0;
function makeSet(weight = '', reps = ''): SetRow {
  nextKey += 1;
  return { key: `set-${nextKey}`, weight, reps };
}

export default function LogExerciseScreen() {
  const insets = useSafeAreaInsets();
  const { sessionId, exerciseId, exerciseName, muscleGroup } = useLocalSearchParams<{
    sessionId: string;
    exerciseId: string;
    exerciseName: string;
    muscleGroup: string;
  }>();

  const [sets, setSets] = useState<SetRow[]>([makeSet()]);
  // The set shown large. The others sit above it as rows you can tap.
  const [activeKey, setActiveKey] = useState(sets[0].key);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastTime, setLastTime] = useState<LastTime | null>(null);
  const rest = useRestTimer();

  // The most recent earlier workout that included this exercise.
  useEffect(() => {
    if (!exerciseId) return;
    let active = true;

    supabase
      .from('workout_sessions')
      .select('workout_date, workout_sets!inner ( id, weight, reps, exercise_id )')
      .eq('workout_sets.exercise_id', Number(exerciseId))
      .neq('id', Number(sessionId))
      .order('workout_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(1)
      .maybeSingle()
      .then(({ data }) => {
        if (!active || !data) return;
        const rows = [...(data.workout_sets as { id: number; weight: number; reps: number }[])];
        rows.sort((a, b) => a.id - b.id);
        setLastTime({
          date: data.workout_date,
          sets: rows.map((r) => ({ weight: Number(r.weight), reps: Number(r.reps) })),
        });
      });

    return () => {
      active = false;
    };
  }, [exerciseId, sessionId]);

  const activeIndex = Math.max(0, sets.findIndex((set) => set.key === activeKey));
  const active = sets[activeIndex];
  const previous = lastTime?.sets[activeIndex];
  const isLastSet = activeIndex === sets.length - 1;

  function nextSet() {
    if (!isFilled(active)) {
      setError('Enter weight and reps for this set first.');
      return;
    }
    setError(null);
    // Finishing a set and moving to the next one is the natural moment to rest.
    rest.start();
    if (!isLastSet) {
      setActiveKey(sets[activeIndex + 1].key);
      return;
    }
    const added = makeSet(active.weight, '');
    setSets((current) => [...current, added]);
    setActiveKey(added.key);
  }

  function copyLastTime() {
    if (!lastTime) return;
    const copied = lastTime.sets.map((s) => makeSet(String(s.weight), String(s.reps)));
    setError(null);
    setSets(copied);
    setActiveKey(copied[0].key);
  }

  function step(field: 'weight' | 'reps', amount: number) {
    const typed = active[field].trim();
    // From an empty box, start from what was lifted last time.
    const base = typed === '' ? Number(previous?.[field] ?? 0) : Number(typed.replace(',', '.'));
    if (Number.isNaN(base)) return;
    const value = Math.max(0, Math.round((base + amount) * 100) / 100);
    updateSet(active.key, field, String(value));
  }

  function updateSet(key: string, field: 'weight' | 'reps', value: string) {
    setError(null);
    setSets((current) => current.map((set) => (set.key === key ? { ...set, [field]: value } : set)));
  }

  function removeSet(key: string) {
    if (sets.length === 1) {
      // Clear the only row instead of leaving a remove button that does nothing.
      const blank = makeSet();
      setSets([blank]);
      setActiveKey(blank.key);
      return;
    }
    const index = sets.findIndex((set) => set.key === key);
    const remaining = sets.filter((set) => set.key !== key);
    setSets(remaining);
    setActiveKey(remaining[Math.min(index, remaining.length - 1)].key);
  }

  async function saveExercise() {
    if (saving) return;

    if (!sessionId || !exerciseId) {
      setError('This workout was not found. Go back and start it again.');
      return;
    }

    const validSets = sets.filter((set) => set.weight.trim() !== '' && set.reps.trim() !== '');

    if (validSets.length === 0) {
      setError('Enter weight and reps for at least one set.');
      return;
    }

    setSaving(true);

    // Logging the same exercise again in this workout carries on the set count.
    const { count } = await supabase
      .from('workout_sets')
      .select('id', { count: 'exact', head: true })
      .eq('session_id', Number(sessionId))
      .eq('exercise_id', Number(exerciseId));
    const offset = count ?? 0;

    const setsToInsert = validSets.map((set, index) => ({
      session_id: Number(sessionId),
      exercise_id: Number(exerciseId),
      set_number: offset + index + 1,
      weight: Number(set.weight.replace(',', '.')),
      reps: Number(set.reps),
    }));

    const { error: insertError } = await supabase.from('workout_sets').insert(setsToInsert);

    setSaving(false);

    if (insertError) {
      Alert.alert('Could not save', friendlyError(insertError));
      return;
    }

    // You've just finished this exercise's last set: rest before the next one.
    if (rest.endsAt === null) rest.start();
    router.back();
  }

  return (
    <Screen style={{ paddingTop: insets.top + Spacing.sm }}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.content}>
        <Header title={exerciseName ?? ''} />
        {!!muscleGroup && <Text style={styles.muscle}>{muscleGroup}</Text>}

        <RestTimer />

        {lastTime && (
          <View style={styles.last}>
            <Text style={styles.lastText}>
              {formatDate(lastTime.date)}:{' '}
              {lastTime.sets.map((s) => `${s.weight} × ${s.reps}`).join(', ')}
            </Text>
            <Pressable
              onPress={copyLastTime}
              style={({ pressed }) => [styles.copyButton, pressed && styles.pressed]}
              accessibilityRole="button"
              accessibilityLabel="Copy last time's sets">
              <Text style={styles.copyText}>Use these</Text>
            </Pressable>
          </View>
        )}

        {sets.length > 1 && (
          <View style={styles.rows}>
            {sets.map((set, index) => {
              const selected = set.key === active.key;
              return (
                <Pressable
                  key={set.key}
                  onPress={() => setActiveKey(set.key)}
                  style={({ pressed }) => [styles.setRow, pressed && styles.pressed]}
                  accessibilityRole="button"
                  accessibilityState={{ selected }}
                  accessibilityLabel={`Set ${index + 1}, ${
                    isFilled(set) ? `${set.weight} kilograms for ${set.reps} reps` : 'not filled in'
                  }`}>
                  <Text style={[styles.rowLabel, selected && styles.rowLabelActive]}>Set {index + 1}</Text>
                  <Text style={[styles.rowValue, selected && styles.rowLabelActive]}>
                    {isFilled(set) ? `${set.weight} kg × ${set.reps}` : selected ? 'Now' : 'Empty'}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        )}

        <View style={styles.sheet}>
          <View style={styles.sheetHead}>
            <Text style={styles.sheetTitle} accessibilityRole="header">
              Set {activeIndex + 1}
            </Text>
            <Pressable
              onPress={() => removeSet(active.key)}
              style={styles.removeButton}
              accessibilityRole="button"
              accessibilityLabel={sets.length === 1 ? 'Clear set' : `Remove set ${activeIndex + 1}`}>
              <Text style={styles.removeText}>{sets.length === 1 ? 'Clear' : 'Remove'}</Text>
            </Pressable>
          </View>

          <BigField
            label="kg"
            value={active.weight}
            placeholder={previous ? String(previous.weight) : '0'}
            keyboardType="decimal-pad"
            onChangeText={(value) => updateSet(active.key, 'weight', value)}
            onLess={() => step('weight', -2.5)}
            onMore={() => step('weight', 2.5)}
            accessibilityLabel={`Set ${activeIndex + 1} weight in kilograms`}
            stepLabel="2.5 kilograms"
          />
          <BigField
            label="reps"
            value={active.reps}
            placeholder={previous ? String(previous.reps) : '0'}
            keyboardType="number-pad"
            onChangeText={(value) => updateSet(active.key, 'reps', value)}
            onLess={() => step('reps', -1)}
            onMore={() => step('reps', 1)}
            accessibilityLabel={`Set ${activeIndex + 1} reps`}
            stepLabel="1 rep"
          />

          <Button label={isLastSet ? 'Add another set' : 'Next set'} variant="inverse" onPress={nextSet} />
        </View>

        {error && (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {error}
          </Text>
        )}
      </ScrollView>

      <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.sm }]}>
        <Button label="Save exercise" loading={saving} onPress={saveExercise} />
      </View>
    </Screen>
  );
}

function isFilled(set: SetRow) {
  return set.weight.trim() !== '' && set.reps.trim() !== '';
}

// A giant number you can type into, with minus and plus buttons beside it.
function BigField({
  label,
  value,
  placeholder,
  keyboardType,
  onChangeText,
  onLess,
  onMore,
  accessibilityLabel,
  stepLabel,
}: {
  label: string;
  value: string;
  placeholder: string;
  keyboardType: 'decimal-pad' | 'number-pad';
  onChangeText: (value: string) => void;
  onLess: () => void;
  onMore: () => void;
  accessibilityLabel: string;
  stepLabel: string;
}) {
  return (
    <View style={styles.field}>
      <Pressable
        onPress={onLess}
        style={({ pressed }) => [styles.stepButton, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`Less, ${stepLabel}`}>
        <View style={styles.stepBar} />
      </Pressable>
      <View style={styles.fieldMiddle}>
        <TextInput
          style={styles.bigInput}
          value={value}
          placeholder={placeholder}
          placeholderTextColor="#767676"
          selectionColor={Colors.inkMuted}
          keyboardType={keyboardType}
          onChangeText={onChangeText}
          maxLength={6}
          selectTextOnFocus
          maxFontSizeMultiplier={1.1}
          accessibilityLabel={accessibilityLabel}
        />
        <Text style={styles.fieldLabel}>{label}</Text>
      </View>
      <Pressable
        onPress={onMore}
        style={({ pressed }) => [styles.stepButton, pressed && styles.pressed]}
        accessibilityRole="button"
        accessibilityLabel={`More, ${stepLabel}`}>
        <View style={styles.stepBar} />
        <View style={[styles.stepBar, styles.stepBarUp]} />
      </Pressable>
    </View>
  );
}

function formatDate(dateStr: string) {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.xl,
  },
  pressed: {
    opacity: 0.7,
  },
  muscle: {
    color: Colors.textMuted,
    fontSize: FontSize.md - 1,
    marginTop: -Spacing.md,
    marginBottom: Spacing.md,
  },
  last: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    marginTop: Spacing.md,
  },
  lastText: { flex: 1, color: Colors.textSecondary, fontSize: FontSize.md, lineHeight: 22 },
  copyButton: { minHeight: 48, justifyContent: 'center' },
  copyText: { color: Colors.text, fontSize: FontSize.md, fontWeight: '700', textDecorationLine: 'underline' },
  rows: { marginTop: Spacing.sm },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    minHeight: 48,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  rowLabel: { color: Colors.textMuted, fontSize: FontSize.md, fontWeight: '500' },
  rowValue: { color: Colors.textSecondary, fontFamily: Fonts.numberSemi, fontSize: FontSize.lg },
  rowLabelActive: { color: Colors.text },
  // The set being logged: a white sheet with giant numbers.
  sheet: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    marginTop: Spacing.md,
  },
  sheetHead: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  sheetTitle: { color: Colors.primaryText, fontFamily: Fonts.display, fontSize: FontSize.xxl, letterSpacing: -0.6 },
  removeButton: { minHeight: 48, minWidth: 48, alignItems: 'flex-end', justifyContent: 'center' },
  removeText: { color: Colors.inkMuted, fontSize: FontSize.md, fontWeight: '600' },
  field: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.md },
  fieldMiddle: { flex: 1, alignItems: 'center' },
  bigInput: {
    alignSelf: 'stretch',
    color: Colors.primaryText,
    fontFamily: Fonts.number,
    fontSize: 76,
    letterSpacing: -3,
    textAlign: 'center',
    height: 88,
    padding: 0,
  },
  fieldLabel: { color: Colors.inkMuted, fontSize: FontSize.md, fontWeight: '600', marginTop: -4 },
  stepButton: {
    width: 60,
    height: 60,
    borderRadius: 30,
    backgroundColor: Colors.sheetField,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBar: { position: 'absolute', width: 20, height: 3, borderRadius: 2, backgroundColor: Colors.primaryText },
  stepBarUp: { transform: [{ rotate: '90deg' }] },
  error: {
    color: Colors.danger,
    fontSize: FontSize.sm,
    marginTop: Spacing.md,
  },
  footer: {
    paddingTop: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    backgroundColor: Colors.background,
  },
});
