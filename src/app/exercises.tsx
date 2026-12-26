import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, EmptyState, Header, LoadingState, Screen, TextField } from '@/components/ui';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/lib/supabase';
import { loadTemplate } from '@/hooks/use-templates';
import { Exercise, Template } from '@/lib/types';
import { FinishDialog, FinishSummary, PrResult } from '@/components/finish-dialog';

const MUSCLE_GROUPS = [
  'Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Legs',
  'Glutes', 'Abs', 'Calves', 'Forearms', 'Full Body',
];

export default function ExercisesScreen() {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const userId = session?.user.id;
  const { sessionId, templateId } = useLocalSearchParams<{
    sessionId: string;
    templateId?: string;
  }>();

  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [finishing, setFinishing] = useState(false);
  const [summary, setSummary] = useState<FinishSummary | null>(null);
  const [template, setTemplate] = useState<Template | null>(null);
  // Exercises that already have sets in this workout.
  const [doneIds, setDoneIds] = useState<Set<number>>(new Set());

  const [showForm, setShowForm] = useState(false);
  const [newName, setNewName] = useState('');
  const [newGroup, setNewGroup] = useState(MUSCLE_GROUPS[0]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    loadExercises();
  }, []);

  useEffect(() => {
    if (templateId) loadTemplate(Number(templateId)).then(setTemplate);
  }, [templateId]);

  // Refresh the ✓ marks whenever we come back from logging an exercise.
  useFocusEffect(
    useCallback(() => {
      if (!sessionId) return;
      let active = true;
      supabase
        .from('workout_sets')
        .select('exercise_id')
        .eq('session_id', Number(sessionId))
        .then(({ data }) => {
          if (active) setDoneIds(new Set((data ?? []).map((row) => Number(row.exercise_id))));
        });
      return () => {
        active = false;
      };
    }, [sessionId])
  );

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

  function selectExercise(exercise: Pick<Exercise, 'id' | 'name' | 'muscle_group'>) {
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

    // Nothing logged (or couldn't read it): skip the summary.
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
      <Header
        title="ADD EXERCISE"
        right={
          <Pressable
            onPress={() => setShowForm((v) => !v)}
            hitSlop={10}
            accessibilityRole="button">
            <Text style={styles.newButton}>{showForm ? 'Cancel' : '+ New'}</Text>
          </Pressable>
        }
      />

      {showForm ? (
        <Card style={styles.form}>
          <Text style={styles.label}>NAME</Text>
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

          <Button label="SAVE" loading={saving} onPress={createExercise} />
        </Card>
      ) : (
        <TextField
          placeholder="Search"
          value={search}
          onChangeText={setSearch}
          style={styles.search}
        />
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
          ListHeaderComponent={
            template && !search.trim() ? (
              <View>
                <Text style={[styles.label, styles.listLabel]}>{template.name.toUpperCase()}</Text>
                {template.exercises.map((exercise) => {
                  const done = doneIds.has(exercise.id);
                  return (
                    <Pressable
                      key={exercise.id}
                      style={[styles.exercise, done && styles.exerciseDone]}
                      onPress={() => selectExercise(exercise)}>
                      <View style={styles.exerciseText}>
                        <Text style={styles.exerciseName}>{exercise.name}</Text>
                        <Text style={styles.muscle}>{exercise.muscle_group}</Text>
                      </View>
                      <Text style={done ? styles.check : styles.arrow}>{done ? '✓' : '›'}</Text>
                    </Pressable>
                  );
                })}
                <Text style={[styles.label, styles.listLabel, styles.allLabel]}>ALL EXERCISES</Text>
              </View>
            ) : null
          }
          renderItem={({ item }) => {
            const isCustom = item.created_by !== null;
            const done = doneIds.has(item.id);
            return (
              <Pressable style={styles.exercise} onPress={() => selectExercise(item)}>
                <View style={styles.exerciseText}>
                  <Text style={styles.exerciseName}>
                    {item.name}
                    {done && <Text style={styles.check}>  ✓</Text>}
                  </Text>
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
                  label={`CREATE "${search.trim()}"`}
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
  newButton: {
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
  search: {
    marginBottom: Spacing.md,
  },
  exercise: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    padding: 16,
    borderRadius: Radius.md,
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
  check: {
    color: Colors.success,
    fontSize: FontSize.md,
    fontWeight: '800',
  },
  exerciseDone: {
    borderColor: Colors.textMuted,
  },
  listLabel: {
    marginBottom: Spacing.sm,
  },
  allLabel: {
    marginTop: Spacing.sm,
  },
  footer: {
    paddingTop: Spacing.sm,
  },
});