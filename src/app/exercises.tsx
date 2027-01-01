import { router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { Alert, FlatList, Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { RestTimer } from '@/components/rest-timer';
import {
  Button,
  Card,
  CheckMark,
  Chevron,
  EmptyState,
  Header,
  LoadingState,
  Screen,
  TextField,
} from '@/components/ui';
import { Colors, Fonts, FontSize, Radius, Spacing } from '@/constants/theme';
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
  const [muscle, setMuscle] = useState<string | null>(null);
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
    return exercises.filter(
      (e) =>
        (!muscle || e.muscle_group === muscle) &&
        (!query ||
          e.name.toLowerCase().includes(query) ||
          e.muscle_group.toLowerCase().includes(query))
    );
  }, [search, muscle, exercises]);

  const totals = useMemo(() => {
    let sets = 0;
    let volume = 0;
    for (const entry of logged) {
      sets += entry.sets.length;
      for (const set of entry.sets) volume += set.weight * set.reps;
    }
    return { exercises: logged.length, sets, volume };
  }, [logged]);

  // With a template, the next exercise to do leads the screen.
  const nextUp = template?.exercises.find((e) => !doneIds.has(e.id)) ?? null;

  const filtering = search.trim().length > 0 || muscle !== null;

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
    <Screen style={{ paddingTop: insets.top + Spacing.sm }}>
      <View style={styles.pad}>
        <Header
          title="Workout"
          right={
            <Pressable
              onPress={() => setShowForm((v) => !v)}
              style={styles.newButtonTarget}
              accessibilityRole="button"
              accessibilityLabel={showForm ? 'Cancel new exercise' : 'Create a new exercise'}>
              <Text style={styles.newButton}>{showForm ? 'Cancel' : 'New exercise'}</Text>
            </Pressable>
          }
        />

        <ElapsedTime />
        <Text style={styles.liveLine}>
          {totals.exercises} {totals.exercises === 1 ? 'exercise' : 'exercises'}, {totals.sets}{' '}
          {totals.sets === 1 ? 'set' : 'sets'}, {formatKg(totals.volume)} kg
        </Text>

        <View style={styles.timer}>
          <RestTimer />
        </View>
      </View>

      {loading ? (
        <LoadingState />
      ) : (
        <FlatList
          data={showForm ? [] : filteredExercises}
          keyExtractor={(item) => item.id.toString()}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.listContent}
          ListHeaderComponent={
            <View>
              {!filtering && !showForm && nextUp && (
                <View style={styles.next}>
                  <Text style={styles.nextName} maxFontSizeMultiplier={1.2} accessibilityRole="header">
                    {nextUp.name}
                  </Text>
                  <Text style={styles.nextMeta}>Next, {nextUp.muscle_group}</Text>
                  <Button
                    label="Log sets"
                    variant="inverse"
                    style={styles.nextButton}
                    onPress={() => selectExercise(nextUp)}
                    accessibilityLabel={`Log sets for ${nextUp.name}`}
                  />
                </View>
              )}

              {!filtering && !showForm && logged.length > 0 && (
                <View style={styles.block}>
                  <Text style={styles.blockTitle} accessibilityRole="header">
                    This workout
                  </Text>
                  {logged.map((entry) => (
                    <Pressable
                      key={entry.exerciseId}
                      onPress={() => {
                        const ex = exercises.find((e) => e.id === entry.exerciseId);
                        if (ex) selectExercise(ex);
                      }}
                      style={({ pressed }) => [styles.loggedCard, pressed && styles.pressed]}
                      accessibilityRole="button"
                      accessibilityLabel={`${entry.name}, ${entry.sets.length} sets logged. Add more sets`}>
                      <View style={styles.loggedHead}>
                        <Text style={styles.loggedName} numberOfLines={1}>
                          {entry.name}
                        </Text>
                        <CheckMark />
                      </View>
                      <View style={styles.setPills}>
                        {entry.sets.map((set, i) => (
                          <View key={i} style={styles.setPill}>
                            <Text style={styles.setPillText}>
                              {set.weight} kg × {set.reps}
                            </Text>
                          </View>
                        ))}
                      </View>
                    </Pressable>
                  ))}
                </View>
              )}

              {!filtering && !showForm && template && (
                <View style={styles.block}>
                  <Text style={styles.blockTitle} accessibilityRole="header">
                    {template.name}
                  </Text>
                  <View>
                    {template.exercises.map((exercise, index) => {
                      const done = doneIds.has(exercise.id);
                      return (
                        <Pressable
                          key={exercise.id}
                          style={({ pressed }) => [
                            styles.row,
                            index > 0 && styles.rowDivider,
                            pressed && styles.pressed,
                          ]}
                          onPress={() => selectExercise(exercise)}
                          accessibilityRole="button"
                          accessibilityLabel={`${exercise.name}${done ? ', logged' : ''}`}>
                          <View style={[styles.stepBadge, done && styles.stepBadgeDone]}>
                            {done ? (
                              <CheckMark color={Colors.accentText} />
                            ) : (
                              <Text style={styles.stepText}>{index + 1}</Text>
                            )}
                          </View>
                          <View style={styles.rowText}>
                            <Text style={[styles.rowName, done && styles.rowNameDone]}>
                              {exercise.name}
                            </Text>
                            <Text style={styles.rowMeta}>{exercise.muscle_group}</Text>
                          </View>
                          <Chevron />
                        </Pressable>
                      );
                    })}
                  </View>
                </View>
              )}

              {showForm ? (
                <Card style={styles.form}>
                  <Text style={styles.formTitle}>New exercise</Text>
                  <TextField
                    placeholder="Exercise name"
                    value={newName}
                    onChangeText={setNewName}
                    maxLength={60}
                    autoCapitalize="words"
                  />
                  <Text style={styles.formLabel}>Muscle group</Text>
                  <View style={styles.chipsWrap}>
                    {MUSCLE_GROUPS.map((group) => (
                      <Pressable
                        key={group}
                        onPress={() => setNewGroup(group)}
                        accessibilityRole="radio"
                        accessibilityState={{ selected: newGroup === group }}
                        style={[styles.chip, newGroup === group && styles.chipActive]}>
                        <Text style={[styles.chipText, newGroup === group && styles.chipTextActive]}>
                          {group}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  <Button label="Save exercise" loading={saving} onPress={createExercise} />
                </Card>
              ) : (
                <View style={styles.block}>
                  <Text style={styles.blockTitle} accessibilityRole="header">
                    Add exercise
                  </Text>
                  <TextField
                    placeholder="Search exercises"
                    value={search}
                    onChangeText={setSearch}
                    returnKeyType="search"
                  />
                  <ScrollView
                    horizontal
                    showsHorizontalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                    contentContainerStyle={styles.chipsRow}
                    style={styles.chipsScroll}>
                    {[null, ...MUSCLE_GROUPS].map((group) => {
                      const active = muscle === group;
                      return (
                        <Pressable
                          key={group ?? 'all'}
                          onPress={() => setMuscle(group)}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: active }}
                          style={[styles.chip, active && styles.chipActive]}>
                          <Text style={[styles.chipText, active && styles.chipTextActive]}>
                            {group ?? 'All'}
                          </Text>
                        </Pressable>
                      );
                    })}
                  </ScrollView>
                </View>
              )}
            </View>
          }
          renderItem={({ item, index }) => {
            const isCustom = item.created_by !== null;
            const done = doneIds.has(item.id);
            return (
              <Pressable
                style={({ pressed }) => [
                  styles.row,
                  index > 0 && styles.rowDivider,
                  pressed && styles.pressed,
                ]}
                onPress={() => selectExercise(item)}
                // Custom exercises are deleted with a long press, away from the tap that opens them.
                onLongPress={isCustom ? () => confirmDelete(item) : undefined}
                accessibilityRole="button"
                accessibilityLabel={`${item.name}${done ? ', logged' : ''}`}
                accessibilityHint={isCustom ? 'Long press to delete this custom exercise' : undefined}>
                <View style={styles.rowText}>
                  <Text style={styles.rowName}>{item.name}</Text>
                  <Text style={styles.rowMeta}>
                    {item.muscle_group}
                    {isCustom ? ' · Custom · hold to delete' : ''}
                  </Text>
                </View>
                {done ? <CheckMark /> : <Chevron />}
              </Pressable>
            );
          }}
          ListEmptyComponent={
            showForm ? null : (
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
            )
          }
        />
      )}

      <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.sm }]}>
        <Button label="Finish workout" loading={finishing} onPress={finishWorkout} />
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

// Time since this screen opened, which is when the workout started. Ticks on
// its own so the rest of the screen doesn't re-render every second.
function ElapsedTime() {
  const [startedAt] = useState(() => Date.now());
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);
  const total = Math.max(0, Math.floor((now - startedAt) / 1000));
  const h = Math.floor(total / 3600);
  const m = Math.floor((total % 3600) / 60);
  const sec = total % 60;
  const text = h > 0
    ? `${h}:${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
    : `${m}:${String(sec).padStart(2, '0')}`;
  return (
    <View accessible accessibilityLabel={`Workout time ${m} minutes`}>
      <Text style={styles.elapsed} numberOfLines={1} adjustsFontSizeToFit maxFontSizeMultiplier={1.1}>
        {text}
      </Text>
    </View>
  );
}

function formatKg(volume: number) {
  if (volume >= 10000) return `${(volume / 1000).toFixed(1)}k`;
  return Math.round(volume).toLocaleString();
}

const styles = StyleSheet.create({
  pad: {
    paddingHorizontal: Spacing.lg,
  },
  pressed: {
    opacity: 0.7,
  },
  newButtonTarget: {
    minHeight: 44,
    minWidth: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  newButton: { color: Colors.link, fontFamily: Fonts.heading, fontSize: 16, },
  elapsed: {
    color: Colors.text,
    fontFamily: Fonts.number,
    fontSize: 104,
    lineHeight: 106,
    letterSpacing: -4,
    fontVariant: ['tabular-nums'],
    marginTop: -Spacing.md,
  },
  liveLine: {
    color: Colors.textSecondary,
    fontSize: FontSize.md,
    marginBottom: Spacing.md,
  },
  // The one thing to do next: a white sheet with a black button.
  next: {
    backgroundColor: Colors.primary,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    marginTop: Spacing.sm,
  },
  nextName: {
    color: Colors.primaryText,
    fontFamily: Fonts.display,
    fontSize: 36,
    lineHeight: 38,
    letterSpacing: -1,
  },
  nextMeta: {
    color: Colors.inkMuted,
    fontSize: FontSize.md,
    marginTop: Spacing.xs,
  },
  nextButton: {
    marginTop: Spacing.lg,
  },
  timer: {
    marginBottom: Spacing.sm,
  },
  listContent: {
    paddingHorizontal: Spacing.lg,
    paddingBottom: Spacing.lg,
  },
  block: {
    marginTop: Spacing.lg,
    gap: Spacing.sm + 2,
  },
  blockTitle: { color: Colors.text, fontFamily: Fonts.heading, fontSize: FontSize.xl, },
  loggedCard: {
    paddingVertical: Spacing.sm,
    gap: Spacing.sm + 2,
  },
  loggedHead: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: Spacing.md,
  },
  loggedName: {
    flex: 1,
    color: Colors.text,
    fontSize: FontSize.md + 1,
    fontWeight: '600',
  },
  setPills: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
  },
  setPill: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radius.pill,
    paddingHorizontal: 12,
    paddingVertical: 6,
  },
  setPillText: { color: Colors.text, fontFamily: Fonts.numberSemi, fontSize: 15, fontVariant: ['tabular-nums'] },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: 64,
    paddingVertical: Spacing.sm + 2,
    gap: Spacing.md,
  },
  rowDivider: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
  },
  rowText: {
    flex: 1,
  },
  rowName: {
    color: Colors.text,
    fontSize: FontSize.md,
    fontWeight: '600',
  },
  rowNameDone: {
    color: Colors.textSecondary,
  },
  rowMeta: {
    color: Colors.textMuted,
    marginTop: 3,
    fontSize: FontSize.sm - 1,
  },
  stepBadge: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stepBadgeDone: {
    backgroundColor: Colors.accent,
  },
  stepText: { color: Colors.text, fontFamily: Fonts.number, fontSize: 16 },
  form: {
    marginTop: Spacing.lg,
    gap: Spacing.sm + 2,
  },
  formTitle: { color: Colors.text, fontFamily: Fonts.heading, fontSize: FontSize.xl },
  formLabel: {
    color: Colors.textMuted,
    fontSize: FontSize.sm,
    fontWeight: '600',
    marginTop: Spacing.xs,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
  chipsScroll: {
    marginHorizontal: -Spacing.lg,
    marginBottom: Spacing.xs,
  },
  chipsRow: {
    gap: Spacing.sm,
    paddingHorizontal: Spacing.lg,
  },
  chip: {
    minHeight: 48,
    justifyContent: 'center',
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radius.pill,
    paddingHorizontal: 16,
  },
  chipActive: {
    backgroundColor: Colors.accent,
  },
  chipText: {
    color: Colors.text,
    fontSize: FontSize.sm,
    fontWeight: '600',
  },
  chipTextActive: {
    color: Colors.accentText,
    fontWeight: '700',
  },
  footer: {
    paddingTop: Spacing.sm,
    paddingHorizontal: Spacing.lg,
    backgroundColor: Colors.background,
  },
});
