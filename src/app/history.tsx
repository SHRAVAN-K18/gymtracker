import { router } from 'expo-router';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState, LoadingState, Screen } from '@/components/ui';
import { Colors, FontSize, Spacing } from '@/constants/theme';
import { useWorkoutHistory } from '@/hooks/use-workout-history';
import { WorkoutSession } from '@/lib/types';

export default function HistoryScreen() {
  const insets = useSafeAreaInsets();
  const { sessions, loading } = useWorkoutHistory(60);

  return (
    <Screen style={{ paddingTop: insets.top + Spacing.md, paddingHorizontal: Spacing.lg }}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Text style={styles.title}>WORKOUT HISTORY</Text>
      </View>

      {loading ? (
        <LoadingState />
      ) : (
        <FlatList
          data={sessions}
          keyExtractor={(item) => item.id.toString()}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.xxl }}
          renderItem={({ item }) => <SessionCard session={item} />}
          ListEmptyComponent={<EmptyState label="No workouts logged yet." />}
        />
      )}
    </Screen>
  );
}

function SessionCard({ session }: { session: WorkoutSession }) {
  const groups = groupByExercise(session);

  return (
    <View style={styles.card}>
      <Text style={styles.date}>{formatDate(session.workout_date)}</Text>
      {Object.entries(groups).map(([name, sets]) => (
        <View key={name} style={styles.exerciseBlock}>
          <Text style={styles.exerciseName}>{name}</Text>
          {sets.map((set, index) => (
            <Text key={index} style={styles.setLine}>
              {set.weight} KG × {set.reps}
            </Text>
          ))}
        </View>
      ))}
    </View>
  );
}

function groupByExercise(session: WorkoutSession) {
  const groups: Record<string, { weight: number; reps: number }[]> = {};
  for (const set of session.workout_sets) {
    const name = set.exercise?.name ?? 'Exercise';
    groups[name] = groups[name] ?? [];
    groups[name].push({ weight: set.weight, reps: set.reps });
  }
  return groups;
}

function formatDate(dateStr: string) {
  const date = new Date(dateStr + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((today.getTime() - date.getTime()) / 86400000);

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return date.toLocaleDateString(undefined, { weekday: 'long', month: 'short', day: 'numeric' });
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
  card: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: 12,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
  },
  date: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    fontWeight: '700',
    textTransform: 'uppercase',
    marginBottom: Spacing.sm,
  },
  exerciseBlock: {
    marginBottom: Spacing.sm,
  },
  exerciseName: {
    color: Colors.text,
    fontSize: FontSize.md,
    fontWeight: '600',
    marginBottom: 2,
  },
  setLine: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
  },
});
