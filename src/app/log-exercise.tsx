import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RestTimer } from '@/components/rest-timer';
import { Button, Header, Screen, TextField } from '@/components/ui';
import { Colors, FontSize, Spacing } from '@/constants/theme';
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

  function addSet() {
    const last = sets[sets.length - 1];
    // Finishing a set and adding the next one is the natural moment to rest.
    if (last && last.weight.trim() !== '' && last.reps.trim() !== '') rest.start();
    setSets((current) => [...current, makeSet(last?.weight ?? '', '')]);
  }

  function copyLastTime() {
    if (!lastTime) return;
    setSets(lastTime.sets.map((s) => makeSet(String(s.weight), String(s.reps))));
  }

  function updateSet(key: string, field: 'weight' | 'reps', value: string) {
    setError(null);
    setSets((current) => current.map((set) => (set.key === key ? { ...set, [field]: value } : set)));
  }

  function removeSet(key: string) {
    if (sets.length === 1) {
      // Clear the only row instead of leaving a remove button that does nothing.
      setSets([makeSet()]);
      return;
    }
    setSets((current) => current.filter((set) => set.key !== key));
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
    <Screen style={[styles.container, { paddingTop: insets.top + Spacing.md }]}>
      <ScrollView
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.xxl }}>
        <Header title={exerciseName ?? ''} />
        {!!muscleGroup && <Text style={styles.muscle}>{muscleGroup}</Text>}

        <RestTimer />

        {lastTime && (
          <View style={styles.lastTime}>
            <View style={styles.lastTimeText}>
              <Text style={styles.lastTimeLabel}>LAST TIME · {formatDate(lastTime.date)}</Text>
              <Text style={styles.lastTimeSets} numberOfLines={2}>
                {lastTime.sets.map((s) => `${s.weight}×${s.reps}`).join('   ')}
              </Text>
            </View>
            <Pressable
              onPress={copyLastTime}
              style={styles.copyButton}
              accessibilityRole="button"
              accessibilityLabel="Copy last time's sets">
              <Text style={styles.useLast}>Copy</Text>
            </Pressable>
          </View>
        )}

        <View style={styles.columnHeader}>
          <Text style={[styles.columnText, styles.setNumber]}>SET</Text>
          <Text style={styles.columnText}>WEIGHT (KG)</Text>
          <Text style={styles.columnText}>REPS</Text>
          <View style={styles.deleteButton} />
        </View>

        {sets.map((set, index) => {
          const previous = lastTime?.sets[index];
          return (
            <View style={styles.setRow} key={set.key}>
              <View style={styles.setNumber}>
                <Text style={styles.setNumberText}>{index + 1}</Text>
              </View>

              <TextField
                style={styles.input}
                placeholder={previous ? String(previous.weight) : '0'}
                keyboardType="decimal-pad"
                value={set.weight}
                onChangeText={(value) => updateSet(set.key, 'weight', value)}
                accessibilityLabel={`Set ${index + 1} weight in kilograms`}
              />

              <TextField
                style={styles.input}
                placeholder={previous ? String(previous.reps) : '0'}
                keyboardType="number-pad"
                value={set.reps}
                onChangeText={(value) => updateSet(set.key, 'reps', value)}
                accessibilityLabel={`Set ${index + 1} reps`}
              />

              <Pressable
                style={styles.deleteButton}
                onPress={() => removeSet(set.key)}
                accessibilityRole="button"
                accessibilityLabel={sets.length === 1 ? 'Clear set' : `Remove set ${index + 1}`}>
                <Text style={styles.deleteText}>×</Text>
              </Pressable>
            </View>
          );
        })}

        {error && <Text style={styles.error}>{error}</Text>}

        <Button label="+ Add set" variant="secondary" onPress={addSet} style={styles.addButton} />
        <Button
          label="Save exercise"
          loading={saving}
          onPress={saveExercise}
          style={styles.saveButton}
        />
      </ScrollView>
    </Screen>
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
  container: {
    paddingHorizontal: Spacing.lg,
  },
  muscle: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    marginTop: -Spacing.md,
    marginBottom: Spacing.md,
  },
  lastTime: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.md,
    paddingBottom: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  lastTimeText: {
    flex: 1,
    paddingRight: Spacing.md,
  },
  lastTimeLabel: {
    color: Colors.textMuted,
    fontSize: FontSize.xs,
    fontWeight: '700',
  },
  lastTimeSets: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    marginTop: 4,
  },
  copyButton: {
    minHeight: 44,
    minWidth: 56,
    alignItems: 'center',
    justifyContent: 'center',
  },
  useLast: {
    color: Colors.text,
    fontSize: FontSize.sm,
    fontWeight: '700',
  },
  columnHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginTop: Spacing.lg,
    marginBottom: Spacing.sm,
  },
  columnText: {
    color: Colors.textMuted,
    fontSize: FontSize.xs,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.sm,
  },
  setNumber: {
    flex: 0,
    width: 40,
    alignItems: 'center',
  },
  setNumberText: {
    color: Colors.text,
    fontSize: FontSize.md,
    fontWeight: '700',
  },
  input: {
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 4,
    color: Colors.text,
  },
  deleteButton: {
    width: 44,
    height: 48,
    alignItems: 'center',
    justifyContent: 'center',
  },
  deleteText: {
    color: Colors.textSecondary,
    fontSize: 26,
  },
  error: {
    color: Colors.danger,
    fontSize: FontSize.sm,
    marginTop: Spacing.xs,
  },
  addButton: {
    marginTop: Spacing.sm,
  },
  saveButton: {
    marginTop: Spacing.sm,
  },
});
