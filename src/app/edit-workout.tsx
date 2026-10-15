import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, LoadingState, Screen, TextField } from '@/components/ui';
import { ExercisePicker } from '@/components/exercise-picker';
import { Colors, FontSize, Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { Exercise } from '@/lib/types';

type EditSet = { key: string; id?: number; weight: string; reps: string };
type EditExercise = {
  exerciseId: number;
  name: string;
  muscleGroup: string;
  sets: EditSet[];
};

type RawSet = {
  id: number;
  exercise_id: number;
  set_number: number;
  weight: number;
  reps: number;
  exercise?: { id: number; name: string; muscle_group: string } | null;
};

let keyCounter = 0;
const newKey = () => `set-${++keyCounter}`;

function isValidDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return date.getFullYear() === y && date.getMonth() === m - 1 && date.getDate() === d;
}

export default function EditWorkoutScreen() {
  const insets = useSafeAreaInsets();
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [date, setDate] = useState('');
  const [originalDate, setOriginalDate] = useState('');
  const [exercises, setExercises] = useState<EditExercise[]>([]);
  const [removedIds, setRemovedIds] = useState<number[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);
  useEffect(() => {
    let active = true;

    (async () => {
      const { data, error } = await supabase
        .from('workout_sessions')
        .select(
          `id, workout_date,
           workout_sets ( id, exercise_id, set_number, weight, reps,
             exercise:exercises ( id, name, muscle_group ) )`
        )
        .eq('id', Number(sessionId))
        .single();

      if (!active) return;

      if (error || !data) {
        Alert.alert('Error', error?.message ?? 'Workout not found.', [
          { text: 'OK', onPress: () => router.back() },
        ]);
        return;
      }

      const rows = [...(((data as unknown as { workout_sets: RawSet[] }).workout_sets) ?? [])].sort(
        (a, b) => a.id - b.id
      );

      const byExercise = new Map<number, EditExercise>();
      for (const row of rows) {
        let entry = byExercise.get(row.exercise_id);
        if (!entry) {
          entry = {
            exerciseId: row.exercise_id,
            name: row.exercise?.name ?? 'Exercise',
            muscleGroup: row.exercise?.muscle_group ?? '',
            sets: [],
          };
          byExercise.set(row.exercise_id, entry);
        }
        entry.sets.push({
          key: newKey(),
          id: row.id,
          weight: String(row.weight),
          reps: String(row.reps),
        });
      }

      const workoutDate = (data as unknown as { workout_date: string }).workout_date;
      setDate(workoutDate);
      setOriginalDate(workoutDate);
      setExercises(Array.from(byExercise.values()));
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [sessionId]);

  function updateSet(exerciseId: number, key: string, field: 'weight' | 'reps', value: string) {
    setExercises((current) =>
      current.map((ex) =>
        ex.exerciseId === exerciseId
          ? { ...ex, sets: ex.sets.map((s) => (s.key === key ? { ...s, [field]: value } : s)) }
          : ex
      )
    );
  }

  function addSet(exerciseId: number) {
    setExercises((current) =>
      current.map((ex) => {
        if (ex.exerciseId !== exerciseId) return ex;
        const last = ex.sets[ex.sets.length - 1];
        return {
          ...ex,
          sets: [...ex.sets, { key: newKey(), weight: last?.weight ?? '', reps: last?.reps ?? '' }],
        };
      })
    );
  }

  function removeSet(exerciseId: number, key: string) {
    const ex = exercises.find((e) => e.exerciseId === exerciseId);
    const target = ex?.sets.find((s) => s.key === key);
    if (!ex || !target) return;

    if (target.id !== undefined) {
      setRemovedIds((ids) => [...ids, target.id as number]);
    }

    setExercises((current) =>
      current
        .map((e) =>
          e.exerciseId === exerciseId ? { ...e, sets: e.sets.filter((s) => s.key !== key) } : e
        )
        .filter((e) => e.sets.length > 0)
    );
  }

  function confirmRemoveExercise(ex: EditExercise) {
    Alert.alert('Remove exercise?', `Remove all sets of ${ex.name} from this workout?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: () => {
          const ids = ex.sets.filter((s) => s.id !== undefined).map((s) => s.id as number);
          setRemovedIds((current) => [...current, ...ids]);
          setExercises((current) => current.filter((e) => e.exerciseId !== ex.exerciseId));
        },
      },
    ]);
  }
   function addExercise(exercise: Exercise) {
    setPickerOpen(false);
    setExercises((current) => {
      const existing = current.find((e) => e.exerciseId === exercise.id);

      // Already in this workout: just add another set to it.
      if (existing) {
        return current.map((e) =>
          e.exerciseId === exercise.id
            ? { ...e, sets: [...e.sets, { key: newKey(), weight: '', reps: '' }] }
            : e
        );
      }

      return [
        ...current,
        {
          exerciseId: exercise.id,
          name: exercise.name,
          muscleGroup: exercise.muscle_group,
          sets: [{ key: newKey(), weight: '', reps: '' }],
        },
      ];
    });
  }
  async function deleteWorkout() {
    const { data, error } = await supabase
      .from('workout_sessions')
      .delete()
      .eq('id', Number(sessionId))
      .select('id');

    if (error || !data || data.length === 0) {
      Alert.alert('Error', error?.message ?? 'Could not delete this workout.');
      return;
    }
    router.back();
  }

  async function save() {
    if (saving) return;

    const trimmedDate = date.trim();
    if (!isValidDate(trimmedDate)) {
      Alert.alert('Invalid date', 'Use the format YYYY-MM-DD, for example 2026-10-11.');
      return;
    }

    const totalSets = exercises.reduce((count, ex) => count + ex.sets.length, 0);
    if (totalSets === 0) {
      Alert.alert('No sets left', 'A workout needs at least one set. Delete this workout instead?', [
        { text: 'Cancel', style: 'cancel' },
        { text: 'Delete workout', style: 'destructive', onPress: deleteWorkout },
      ]);
      return;
    }

    const inserts: {
      session_id: number;
      exercise_id: number;
      set_number: number;
      weight: number;
      reps: number;
    }[] = [];
    const updates: { id: number; set_number: number; weight: number; reps: number }[] = [];

    for (const ex of exercises) {
      for (let i = 0; i < ex.sets.length; i++) {
        const s = ex.sets[i];
        const weight = Number(s.weight.replace(',', '.'));
        const reps = Number(s.reps);

        if (
          s.weight.trim() === '' ||
          s.reps.trim() === '' ||
          !Number.isFinite(weight) ||
          weight < 0 ||
          !Number.isInteger(reps) ||
          reps < 0
        ) {
          Alert.alert(
            'Check your sets',
            `${ex.name}, set ${i + 1}: enter a valid weight and a whole number of reps.`
          );
          return;
        }

        if (s.id === undefined) {
          inserts.push({
            session_id: Number(sessionId),
            exercise_id: ex.exerciseId,
            set_number: i + 1,
            weight,
            reps,
          });
        } else {
          updates.push({ id: s.id, set_number: i + 1, weight, reps });
        }
      }
    }

    setSaving(true);
    const errors: string[] = [];

    if (trimmedDate !== originalDate) {
      const { error } = await supabase
        .from('workout_sessions')
        .update({ workout_date: trimmedDate })
        .eq('id', Number(sessionId));
      if (error) errors.push(error.message);
    }

    if (inserts.length > 0) {
      const { error } = await supabase.from('workout_sets').insert(inserts);
      if (error) errors.push(error.message);
    }

    const results = await Promise.all(
      updates.map((u) =>
        supabase
          .from('workout_sets')
          .update({ set_number: u.set_number, weight: u.weight, reps: u.reps })
          .eq('id', u.id)
      )
    );
    for (const result of results) {
      if (result.error) errors.push(result.error.message);
    }

    if (removedIds.length > 0) {
      const { error } = await supabase.from('workout_sets').delete().in('id', removedIds);
      if (error) errors.push(error.message);
    }

    setSaving(false);

    if (errors.length > 0) {
      Alert.alert('Some changes failed', errors[0]);
      return;
    }

    router.back();
  }

  return (
    <Screen style={{ paddingTop: insets.top + Spacing.md, paddingHorizontal: Spacing.lg }}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Text style={styles.title}>EDIT WORKOUT</Text>
      </View>

      {loading ? (
        <LoadingState />
      ) : (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.xxl, gap: Spacing.md }}>
          <View style={styles.dateBlock}>
            <Text style={styles.label}>DATE (YYYY-MM-DD)</Text>
            <TextField
              value={date}
              onChangeText={setDate}
              placeholder="2026-10-11"
              autoCapitalize="none"
              keyboardType="numbers-and-punctuation"
              maxLength={10}
            />
          </View>

          {exercises.map((ex) => (
            <Card key={ex.exerciseId} style={styles.exerciseCard}>
              <View style={styles.exerciseHeader}>
                <View style={styles.exerciseTitleBlock}>
                  <Text style={styles.exerciseName}>{ex.name}</Text>
                  {!!ex.muscleGroup && <Text style={styles.muscle}>{ex.muscleGroup}</Text>}
                </View>
                <Pressable onPress={() => confirmRemoveExercise(ex)} hitSlop={10}>
                  <Text style={styles.removeExercise}>Remove</Text>
                </Pressable>
              </View>

              <View style={styles.columnHeader}>
                <Text style={[styles.columnText, styles.setCol]}>SET</Text>
                <Text style={styles.columnText}>WEIGHT (KG)</Text>
                <Text style={styles.columnText}>REPS</Text>
                <View style={styles.deleteCol} />
              </View>

              {ex.sets.map((set, index) => (
                <View key={set.key} style={styles.setRow}>
                  <Text style={[styles.setNumber, styles.setCol]}>{index + 1}</Text>
                  <TextField
                    style={styles.input}
                    keyboardType="decimal-pad"
                    value={set.weight}
                    onChangeText={(value) => updateSet(ex.exerciseId, set.key, 'weight', value)}
                  />
                  <TextField
                    style={styles.input}
                    keyboardType="number-pad"
                    value={set.reps}
                    onChangeText={(value) => updateSet(ex.exerciseId, set.key, 'reps', value)}
                  />
                  <Pressable
                    style={styles.deleteCol}
                    onPress={() => removeSet(ex.exerciseId, set.key)}>
                    <Text style={styles.deleteText}>×</Text>
                  </Pressable>
                </View>
              ))}

              <Button label="+ ADD SET" variant="secondary" onPress={() => addSet(ex.exerciseId)} />
            </Card>
          ))}

                    <Button label="+ ADD EXERCISE" variant="secondary" onPress={() => setPickerOpen(true)} />
          <Button label="SAVE CHANGES" loading={saving} onPress={save} />

          <ExercisePicker
            visible={pickerOpen}
            onClose={() => setPickerOpen(false)}
            onSelect={addExercise}
          />
        </ScrollView>
      )}
    </Screen>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  back: {
    color: Colors.text,
    fontSize: 34,
    marginRight: Spacing.sm,
  },
  title: {
    color: Colors.text,
    fontSize: FontSize.xl,
    fontWeight: '800',
  },
  dateBlock: {
    gap: Spacing.xs,
  },
  label: {
    color: Colors.textMuted,
    fontSize: FontSize.xs,
    fontWeight: '700',
  },
  exerciseCard: {
    gap: Spacing.sm,
  },
  exerciseHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  exerciseTitleBlock: {
    flex: 1,
  },
  exerciseName: {
    color: Colors.text,
    fontSize: FontSize.lg,
    fontWeight: '700',
  },
  muscle: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    marginTop: 2,
  },
  removeExercise: {
    color: Colors.danger,
    fontSize: FontSize.sm,
    fontWeight: '600',
  },
  columnHeader: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  columnText: {
    color: Colors.textMuted,
    fontSize: FontSize.xs,
    fontWeight: '700',
    flex: 1,
    textAlign: 'center',
  },
  setCol: {
    flex: 0,
    width: 36,
  },
  deleteCol: {
    width: 32,
    alignItems: 'center',
  },
  setRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  setNumber: {
    color: Colors.text,
    fontSize: FontSize.md,
    fontWeight: '700',
    textAlign: 'center',
  },
  input: {
    flex: 1,
    textAlign: 'center',
    marginHorizontal: 4,
    paddingVertical: 12,
  },
  deleteText: {
    color: Colors.textSecondary,
    fontSize: 26,
  },
});