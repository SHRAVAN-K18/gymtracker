import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, EmptyState, LoadingState, Screen, TextField } from '@/components/ui';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/lib/supabase';
import { Exercise } from '@/lib/types';

import { FinishDialog, FinishSummary, PrResult } from '@/components/finish-dialog';

const MUSCLE_GROUPS = [
  'Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Legs',
  'Glutes', 'Abs', 'Calves', 'Forearms', 'Full Body',
];

export default function ExercisesScreen() {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const userId = session?.user.id;
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();

  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [finishing, setFinishing] = useState(false);
  const [summary, setSummary] = useState<FinishSummary | null>(null);

  const [showForm, setShowForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newGroup, setNewGroup] = useState(MUSCLE_GROUPS[0]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadExercises();
  }, []);

  async function loadExercises() {
    setLoading(true);
    const { data, error } = await supabase
      .from('exercises')
      .select('id, name, muscle_group, created_by')
      .order('name');

    if (error) console.log('Exercise loading error:', error.message);

    setExercises(data ?? []);
    setLoading(false);
  }

  const filteredExercises = useMemo(() => {
    const query = search.toLowerCase().trim();
    if (!query) return exercises;
    return exercises.filter(
      (e) => e.name.toLowerCase().includes(query) || e.muscle_group.toLowerCase().includes(query)
    );
  }, [search, exercises]);

  function selectExercise(exercise: Exercise) {
    router.push({
      pathname: '/log-exercise',
      params: {
        sessionId,
        exerciseId: exercise.id.toString(),
        exerciseName: exercise.name,
        muscleGroup: exercise.muscle_group,
      },
    });
  }

  async function createExercise() {
    const name = newName.trim().replace(/\s+/g, ' ');

    if (name.length < 2 || name.length > 60) {
      Alert.alert('Invalid name', 'Exercise names must be 2 to 60 characters.');
      return;
    }
    if (!userId) {
      Alert.alert('Not logged in', 'Please log in again.');
      return;
    }
    if (exercises.some((e) => e.name.toLowerCase() === name.toLowerCase())) {
      Alert.alert('Already exists', 'An exercise with that name is already in your list.');
      return;
    }

    setSaving(true);
    const { data, error } = await supabase
      .from('exercises')
      .insert({ name, muscle_group: newGroup, created_by: userId })
      .select('id, name, muscle_group, created_by')
      .single();
    setSaving(false);

    if (error || !data) {
      Alert.alert(
        'Could not add exercise',
        error?.code === '23505'
          ? 'You already have an exercise with that name.'
          : (error?.message ?? 'Try again.')
      );
      return;
    }

    setExercises((current) =>
      [...current, data].sort((a, b) => a.name.localeCompare(b.name))
    );
    setNewName('');
    setShowForm(false);
    setSearch('');
    selectExercise(data);
  }

  function confirmDelete(exercise: Exercise) {
    Alert.alert('Delete custom exercise?', `Remove "${exercise.name}" from your exercise list?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const { data, error } = await supabase
            .from('exercises')
            .delete()
            .eq('id', exercise.id)
            .select('id');

          if (error) {
            Alert.alert(
              error.code === '23503' ? 'Exercise in use' : 'Error',
              error.code === '23503'
                ? 'This exercise is part of your logged workouts, so it cannot be deleted.'
                : error.message
            );
            return;
          }
          if (!data || data.length === 0) {
            Alert.alert('Error', 'Could not delete this exercise.');
            return;
          }
          setExercises((current) => current.filter((e) => e.id !== exercise.id));
        },
      },
    ]);
  }
    async function finishWorkout() {
    if (finishing) return;

    if (!sessionId) {
      router.replace('/home');
      return;
    }

    setFinishing(true);

    const { data: setRows, error: setsError } = await supabase
      .from('workout_sets')
      .select('exercise_id, weight, reps')
      .eq('session_id', Number(sessionId));

    // Nothing logged (or couldn't read it): skip the celebration.
    if (setsError || !setRows || setRows.length === 0) {
      setFinishing(false);
      router.replace('/home');
      return;
    }

    const volume = setRows.reduce((sum, s) => sum + Number(s.weight) * Number(s.reps), 0);
    const exerciseCount = new Set(setRows.map((s) => s.exercise_id)).size;

    // If the SQL function isn't installed yet this simply returns nothing.
    const { data: prRows } = await supabase.rpc('session_prs', {
      p_session_id: Number(sessionId),
    });

    const prs: PrResult[] = ((prRows ?? []) as PrResult[]).map((r) => ({
      ...r,
      exercise_id: Number(r.exercise_id),
      best_weight: Number(r.best_weight),
      best_reps: Number(r.best_reps),
      est_1rm: Number(r.est_1rm),
      previous_best: Number(r.previous_best),
    }));

    setFinishing(false);
    setSummary({ exercises: exerciseCount, sets: setRows.length, volume, prs });
  }

  return (
    <Screen style={{ paddingTop: insets.top + Spacing.md, paddingHorizontal: Spacing.lg }}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Text style={styles.title}>ADD EXERCISE</Text>
      </View>

      <TextField
        placeholder="Search exercises or muscle group..."
        value={search}
        onChangeText={setSearch}
        style={styles.search}
      />

      <Pressable style={[styles.exercise, styles.customRow]} onPress={() => setShowForm((v) => !v)}>
        <View style={styles.exerciseText}>
          <Text style={styles.exerciseName}>
            {showForm ? 'Close' : 'Create custom exercise'}
          </Text>
          <Text style={styles.muscle}>Private to your account</Text>
        </View>
        <Text style={styles.plus}>{showForm ? '×' : '+'}</Text>
      </Pressable>

      {showForm && (
        <Card style={styles.form}>
          <Text style={styles.label}>NEW CUSTOM EXERCISE</Text>
          <TextField
            placeholder="Exercise name"
            value={newName}
            onChangeText={setNewName}
            maxLength={60}
            autoCapitalize="words"
          />

          <Text style={styles.label}>MUSCLE GROUP</Text>
          <View style={styles.chips}>
            {MUSCLE_GROUPS.map((group) => (
              <Pressable
                key={group}
                onPress={() => setNewGroup(group)}
                style={[styles.chip, newGroup === group && styles.chipActive]}>
                <Text style={[styles.chipText, newGroup === group && styles.chipTextActive]}>
                  {group}
                </Text>
              </Pressable>
            ))}
          </View>

          <Button label="SAVE & START LOGGING" loading={saving} onPress={createExercise} />
        </Card>
      )}

      {loading ? (
        <LoadingState />
      ) : (
        <FlatList
          data={filteredExercises}
          keyExtractor={(item) => item.id.toString()}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={{ paddingBottom: Spacing.lg }}
          renderItem={({ item }) => {
            const isCustom = item.created_by !== null;
            return (
              <Pressable style={styles.exercise} onPress={() => selectExercise(item)}>
                <View style={styles.exerciseText}>
                  <Text style={styles.exerciseName}>{item.name}</Text>
                  <Text style={styles.muscle}>
                    {item.muscle_group}
                    {isCustom ? ' · Custom' : ''}
                  </Text>
                </View>
                {isCustom && (
                  <Pressable onPress={() => confirmDelete(item)} hitSlop={10}>
                    <Text style={styles.delete}>Delete</Text>
                  </Pressable>
                )}
                <Text style={styles.arrow}>›</Text>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <View>
              <EmptyState label="No exercises found." />
              {search.trim().length > 1 && (
                <Button
                  label={`ADD "${search.trim()}" AS CUSTOM`}
                  variant="secondary"
                  onPress={() => {
                    setNewName(search.trim());
                    setShowForm(true);
                  }}
                />
              )}
            </View>
          }
        />
      )}

      <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.sm }]}>
        <Button
          label="FINISH WORKOUT"
          variant="secondary"
          loading={finishing}
          onPress={finishWorkout}
        />
      </View>

      <FinishDialog summary={summary} onClose={() => router.replace('/home')} />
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
    flex: 1,
    color: Colors.text,
    fontSize: FontSize.xl,
    fontWeight: '800',
  },
  addCustom: {
    color: Colors.text,
    fontSize: FontSize.sm,
    fontWeight: '700',
  },
  form: {
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  label: {
    color: Colors.textMuted,
    fontSize: FontSize.xs,
    fontWeight: '700',
  },
  chips: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  chip: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  chipActive: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  chipText: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
  },
  chipTextActive: {
    color: Colors.accentText,
    fontWeight: '700',
  },
  hint: {
    color: Colors.textMuted,
    fontSize: FontSize.xs,
    textAlign: 'center',
  },
  search: {
    marginBottom: Spacing.md,
  },
  exercise: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    borderRadius: 10,
    marginBottom: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
  },
  exerciseText: {
    flex: 1,
  },
  exerciseName: {
    color: Colors.text,
    fontSize: FontSize.md,
    fontWeight: '600',
  },
  muscle: {
    color: Colors.textSecondary,
    marginTop: 4,
    fontSize: FontSize.xs,
  },
  delete: {
    color: Colors.danger,
    fontSize: FontSize.xs,
    fontWeight: '600',
    marginRight: Spacing.md,
  },
  arrow: {
    color: Colors.textSecondary,
    fontSize: 24,
  },
    customRow: {
    borderStyle: 'dashed',
    borderColor: Colors.textMuted,
  },
  plus: {
    color: Colors.text,
    fontSize: 26,
    fontWeight: '300',
  },
  footer: {
    paddingTop: Spacing.sm,
  },
});