import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RestTimer } from '@/components/rest-timer';
import { Button, Card, EmptyState, Header, LoadingState, Screen, TextField } from '@/components/ui';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth-context';
import { friendlyError } from '@/lib/errors';
import { useRestTimer } from '@/lib/rest-timer-context';
import { supabase } from '@/lib/supabase';
import { loadTemplate } from '@/hooks/use-templates';
import { Exercise, Template } from '@/lib/types';
import { FinishDialog, FinishSummary, PrResult } from '@/components/finish-dialog';

const MUSCLE_GROUPS = [
  'Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Legs',
  'Glutes', 'Abs', 'Calves', 'Forearms', 'Full Body',
];

type LoggedRow = {
  id: number;
  exercise_id: number;
  weight: number;
  reps: number;
  exercise: { name: string } | null;
};

type LoggedExercise = {
  exerciseId: number;
  name: string;
  sets: { weight: number; reps: number }[];
};

function groupLogged(rows: LoggedRow[]): LoggedExercise[] {
  const byId = new Map<number, LoggedExercise>();
  for (const row of rows) {
    const id = Number(row.exercise_id);
    let entry = byId.get(id);
    if (!entry) {
      entry = { exerciseId: id, name: row.exercise?.name ?? 'Exercise', sets: [] };
      byId.set(id, entry);
    }
    entry.sets.push({ weight: Number(row.weight), reps: Number(row.reps) });
  }
  return Array.from(byId.values());
}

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
  // What's been logged in this workout so far, in the order it was logged.
  const [logged, setLogged] = useState<LoggedExercise[]>([]);
  const doneIds = useMemo(() => new Set(logged.map((e) => e.exerciseId)), [logged]);
  const rest = useRestTimer();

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

  // Refresh the logged summary and ✓ marks whenever we come back from logging an exercise.
  useFocusEffect(
    useCallback(() => {
      if (!sessionId) return;
      let active = true;
      supabase
        .from('workout_sets')
        .select('id, exercise_id, weight, reps, exercise:exercises ( name )')
        .eq('session_id', Number(sessionId))
        .order('id')
        .then(({ data }) => {
          if (active) setLogged(groupLogged((data ?? []) as unknown as LoggedRow[]));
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
          : friendlyError(error)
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
                : friendlyError(error)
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
        title="Add exercise"
        right={
          <Pressable
            onPress={() => setShowForm((v) => !v)}
            style={styles.newButtonTarget}
            accessibilityRole="button"
            accessibilityLabel={showForm ? 'Cancel new exercise' : 'Create a new exercise'}>
            <Text style={styles.newButton}>{showForm ? 'Cancel' : '+ New'}</Text>
          </Pressable>
        }
      />

      <View style={styles.timer}>
        <RestTimer />
      </View>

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
                hitSlop={{ top: 4, bottom: 4 }}
                accessibilityRole="radio"
                accessibilityState={{ selected: newGroup === group }}
                style={[styles.chip, newGroup === group && styles.chipActive]}>
                <Text style={[styles.chipText, newGroup === group && styles.chipTextActive]}>
                  {group}
                </Text>
              </Pressable>
            ))}
          </View>

          <Button label="Save" loading={saving} onPress={createExercise} />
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
            search.trim() ? null : (
              <View>
                {logged.length > 0 && (
                  <View style={styles.logged}>
                    <Text style={[styles.label, styles.listLabel]}>THIS WORKOUT</Text>
                    {logged.map((entry) => (
                      <View key={entry.exerciseId} style={styles.loggedRow}>
                        <Text style={styles.loggedName} numberOfLines={1}>
                          {entry.name}
                        </Text>
                        <Text style={styles.loggedSets} numberOfLines={1}>
                          {entry.sets.map((s) => `${s.weight}×${s.reps}`).join('  ')}
                        </Text>
                      </View>
                    ))}
                  </View>
                )}
                {template && (
                  <View>
                    <Text style={[styles.label, styles.listLabel]}>
                      {template.name.toUpperCase()}
                    </Text>
                    {template.exercises.map((exercise) => {
                      const done = doneIds.has(exercise.id);
                      return (
                        <Pressable
                          key={exercise.id}
                          style={[styles.exercise, done && styles.exerciseDone]}
                          onPress={() => selectExercise(exercise)}
                          accessibilityRole="button"
                          accessibilityLabel={`${exercise.name}${done ? ', logged' : ''}`}>
                          <View style={styles.exerciseText}>
                            <Text style={styles.exerciseName}>{exercise.name}</Text>
                            <Text style={styles.muscle}>{exercise.muscle_group}</Text>
                          </View>
                          <Text style={done ? styles.check : styles.arrow}>
                            {done ? '✓' : '›'}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </View>
                )}
                {(logged.length > 0 || template) && (
                  <Text style={[styles.label, styles.listLabel, styles.allLabel]}>
                    ALL EXERCISES
                  </Text>
                )}
              </View>
            )
          }
          renderItem={({ item }) => {
            const isCustom = item.created_by !== null;
            const done = doneIds.has(item.id);
            return (
              <Pressable
                style={styles.exercise}
                onPress={() => selectExercise(item)}
                // Custom exercises are deleted with a long press, away from the tap that opens them.
                onLongPress={isCustom ? () => confirmDelete(item) : undefined}
                accessibilityRole="button"
                accessibilityLabel={`${item.name}${done ? ', logged' : ''}`}
                accessibilityHint={isCustom ? 'Long press to delete this custom exercise' : undefined}>
                <View style={styles.exerciseText}>
                  <Text style={styles.exerciseName}>
                    {item.name}
                    {done && <Text style={styles.check}>  ✓</Text>}
                  </Text>
                  <Text style={styles.muscle}>
                    {item.muscle_group}
                    {isCustom ? ' · Custom · hold to delete' : ''}
                  </Text>
                </View>
                <Text style={styles.arrow}>›</Text>
              </Pressable>
            );
          }}
          ListEmptyComponent={
            <View>
              <EmptyState label="No exercises found." />
              {search.trim().length > 1 && (
                <Button
                  label={`Create "${search.trim()}"`}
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
          label="Finish workout"
          variant="secondary"
          loading={finishing}
          onPress={finishWorkout}
        />
      </View>

      <FinishDialog
        summary={summary}
        onClose={() => {
          rest.stop();
          router.replace('/home');
        }}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  newButtonTarget: {
    minHeight: 44,
    minWidth: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  newButton: {
    color: Colors.text,
    fontSize: FontSize.sm,
    fontWeight: '700',
  },
  timer: {
    marginBottom: Spacing.md,
  },
  logged: {
    marginBottom: Spacing.md,
  },
  loggedRow: {
    paddingVertical: Spacing.sm,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  loggedName: {
    color: Colors.text,
    fontSize: FontSize.md,
    fontWeight: '600',
  },
  loggedSets: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    marginTop: 2,
    fontVariant: ['tabular-nums'],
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
    paddingVertical: 8,
  },
  chipActive: {
    backgroundColor: Colors.surfaceElevated,
    borderColor: Colors.text,
  },
  chipText: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
  },
  chipTextActive: {
    color: Colors.text,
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