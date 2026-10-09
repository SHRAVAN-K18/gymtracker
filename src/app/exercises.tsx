import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, EmptyState, LoadingState, Screen, TextField } from '@/components/ui';
import { Colors, FontSize, Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { Exercise } from '@/lib/types';

export default function ExercisesScreen() {
  const insets = useSafeAreaInsets();
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();

  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadExercises();
  }, []);

  async function loadExercises() {
    setLoading(true);
    const { data, error } = await supabase
      .from('exercises')
      .select('id, name, muscle_group, created_by')
      .order('name');

    if (error) {
      console.log('Exercise loading error:', error.message);
    }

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

      {loading ? (
        <LoadingState />
      ) : (
        <FlatList
          data={filteredExercises}
          keyExtractor={(item) => item.id.toString()}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.xxl }}
          renderItem={({ item }) => (
            <Pressable style={styles.exercise} onPress={() => selectExercise(item)}>
              <View>
                <Text style={styles.exerciseName}>{item.name}</Text>
                <Text style={styles.muscle}>{item.muscle_group}</Text>
              </View>
              <Text style={styles.arrow}>›</Text>
            </Pressable>
          )}
          ListEmptyComponent={<EmptyState label="No exercises found." />}
        />
      )}

      <View style={[styles.footer, { paddingBottom: insets.bottom + Spacing.sm }]}>
        <Button label="FINISH WORKOUT" variant="secondary" onPress={() => router.replace('/home')} />
      </View>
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
    justifyContent: 'space-between',
    alignItems: 'center',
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
  footer: {
    paddingTop: Spacing.sm,
  },
});
