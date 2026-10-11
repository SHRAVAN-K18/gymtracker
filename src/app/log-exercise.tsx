import { router, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, TextField } from '@/components/ui';
import { Colors, FontSize, Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';

type SetRow = {
  key: string;
  weight: string;
  reps: string;
};

let nextKey = 0;
function makeSet(): SetRow {
  nextKey += 1;
  return { key: `set-${nextKey}`, weight: '', reps: '' };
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

  function addSet() {
    setSets((current) => [...current, makeSet()]);
  }

  function updateSet(key: string, field: 'weight' | 'reps', value: string) {
    setSets((current) => current.map((set) => (set.key === key ? { ...set, [field]: value } : set)));
  }

  function removeSet(key: string) {
    if (sets.length === 1) return;
    setSets((current) => current.filter((set) => set.key !== key));
  }

   async function saveExercise() {
    if (saving) return;

    if (!sessionId || !exerciseId) {
      Alert.alert('Error', 'Missing workout session. Go back and try again.');
      return;
    }

    const validSets = sets.filter((set) => set.weight.trim() !== '' && set.reps.trim() !== '');

    if (validSets.length === 0) {
      Alert.alert('Missing information', 'Enter weight and reps for at least one set.');
      return;
    }

    setSaving(true);

    // Best estimated 1RM before this save, computed on the server for this user only.
    // If the SQL functions aren't installed yet this is null and the save still works.
    const { data: previousBest } = await supabase.rpc('best_e1rm', {
      p_exercise_id: Number(exerciseId),
    });

    const setsToInsert = validSets.map((set, index) => ({
      session_id: Number(sessionId),
      exercise_id: Number(exerciseId),
      set_number: index + 1,
      weight: Number(set.weight),
      reps: Number(set.reps),
    }));

    const { error } = await supabase.from('workout_sets').insert(setsToInsert);

    setSaving(false);

    if (error) {
      Alert.alert('Error', error.message);
      return;
    }

    const newBest = Math.max(...setsToInsert.map((s) => s.weight * (1 + s.reps / 30)));
    const oldBest = Number(previousBest ?? 0);

    if (oldBest > 0 && newBest > oldBest + 0.05) {
      Alert.alert(
        '🏆 New personal record!',
        `Estimated 1RM: ${newBest.toFixed(1)} kg (previous best ${oldBest.toFixed(1)} kg).`,
        [{ text: 'Nice!', onPress: () => router.back() }],
        { cancelable: false }
      );
      return;
    }

    router.back();
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + Spacing.md }]}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.xxl }}>
        <View style={styles.header}>
          <Pressable onPress={() => router.back()} hitSlop={12}>
            <Text style={styles.back}>‹</Text>
          </Pressable>
          <View style={styles.headerText}>
            <Text style={styles.title}>{exerciseName}</Text>
            <Text style={styles.muscle}>{muscleGroup}</Text>
          </View>
        </View>

        <View style={styles.columnHeader}>
          <Text style={styles.columnText}>SET</Text>
          <Text style={styles.columnText}>WEIGHT (KG)</Text>
          <Text style={styles.columnText}>REPS</Text>
          <Text style={styles.columnText} />
        </View>

        {sets.map((set, index) => (
          <View style={styles.setRow} key={set.key}>
            <View style={styles.setNumber}>
              <Text style={styles.setNumberText}>{index + 1}</Text>
            </View>

            <TextField
              style={styles.input}
              placeholder="0"
              keyboardType="decimal-pad"
              value={set.weight}
              onChangeText={(value) => updateSet(set.key, 'weight', value)}
            />

            <TextField
              style={styles.input}
              placeholder="0"
              keyboardType="number-pad"
              value={set.reps}
              onChangeText={(value) => updateSet(set.key, 'reps', value)}
            />

            <Pressable style={styles.deleteButton} onPress={() => removeSet(set.key)}>
              <Text style={styles.deleteText}>×</Text>
            </Pressable>
          </View>
        ))}

        <Button label="+ ADD SET" variant="secondary" onPress={addSet} style={styles.addButton} />
        <Button
          label="SAVE EXERCISE"
          loading={saving}
          onPress={saveExercise}
          style={styles.saveButton}
        />
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingHorizontal: Spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  back: {
    color: Colors.text,
    fontSize: 34,
    marginRight: Spacing.sm,
  },
  headerText: {
    flex: 1,
  },
  title: {
    color: Colors.text,
    fontSize: FontSize.xl,
    fontWeight: '800',
  },
  muscle: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    marginTop: 4,
  },
  columnHeader: {
    flexDirection: 'row',
    alignItems: 'center',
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
    width: 36,
    alignItems: 'center',
  },
  deleteText: {
    color: Colors.textSecondary,
    fontSize: 26,
  },
  addButton: {
    marginTop: Spacing.sm,
  },
  saveButton: {
    marginTop: Spacing.sm,
  },
});
