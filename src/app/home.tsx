import { Href, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { ProgressCarousel } from '@/components/progress-carousel';
import { Button, Card, LoadingState, Screen } from '@/components/ui';
import { Colors, FontSize, Spacing } from '@/constants/theme';
import { calculateStreak, useWorkoutHistory } from '@/hooks/use-workout-history';
import { supabase } from '@/lib/supabase';

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { sessions, loading, reload } = useWorkoutHistory(20);
  const [startingWorkout, setStartingWorkout] = useState(false);

  useFocusEffect(
    useCallback(() => {
      reload();
    }, [reload])
  );

  async function startWorkout() {
    if (startingWorkout) return;
    setStartingWorkout(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setStartingWorkout(false);
      Alert.alert('Not logged in', 'Please log in again.');
      return;
    }

    const { data: session, error } = await supabase
      .from('workout_sessions')
      .insert({ user_id: user.id, workout_date: new Date().toISOString().split('T')[0] })
      .select('id')
      .single();

    setStartingWorkout(false);

    if (error || !session) {
      Alert.alert('Error', error?.message ?? 'Could not start a workout.');
      return;
    }

    router.push({ pathname: '/exercises', params: { sessionId: session.id.toString() } });
  }

  async function handleLogout() {
    await supabase.auth.signOut();
  }

  const totalWorkouts = sessions.length;
  const streak = calculateStreak(sessions);
  const lastSession = sessions[0];

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.lg, paddingBottom: insets.bottom + Spacing.xxl },
        ]}
        showsVerticalScrollIndicator={false}>
        <View style={styles.header}>
          <View>
            <Text style={styles.eyebrow}>GYMTRACKER</Text>
            <Text style={styles.title}>Dashboard</Text>
          </View>
          <Button label="Log out" variant="ghost" onPress={handleLogout} />
        </View>

        {loading ? (
          <LoadingState />
        ) : (
          <>
            <View style={styles.statsRow}>
              <Card style={styles.statCard}>
                <Text style={styles.statValue}>{totalWorkouts}</Text>
                <Text style={styles.statLabel}>Workouts</Text>
              </Card>
              <Card style={styles.statCard}>
                <Text style={styles.statValue}>{streak}</Text>
                <Text style={styles.statLabel}>Day streak</Text>
              </Card>
            </View>

            <Button label="START WORKOUT" loading={startingWorkout} onPress={startWorkout} />
            <Button
              label="VIEW HISTORY"
              variant="secondary"
              onPress={() => router.push('/history' as Href)}
            />
                        

            <View style={styles.section}> 
              <Text style={styles.sectionTitle}>Recent workout</Text>
              {!lastSession ? (
                <Card>
                  <Text style={styles.emptyText}>
                    No workouts yet. Start your first one above.
                  </Text>
                </Card>
              ) : (
                <Card>
                  <Text style={styles.sessionDate}>{formatDate(lastSession.workout_date)}</Text>
                  {Object.entries(groupByExercise(lastSession)).map(([name, sets]) => (
                    <View key={name} style={styles.exerciseRow}>
                      <Text style={styles.exerciseName}>{name}</Text>
                      <Text style={styles.exerciseSets}>
                        {sets.map((s) => `${s.weight}×${s.reps}`).join('  ')}
                      </Text>
                    </View>
                  ))}
                </Card>
              )}
              
            </View>
            <ProgressCarousel />
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

function groupByExercise(session: ReturnType<typeof useWorkoutHistory>['sessions'][number]) {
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
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric' });
}

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: Spacing.lg,
    gap: Spacing.sm,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.md,
  },
  eyebrow: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    fontWeight: '700',
    letterSpacing: 1,
  },
  title: {
    color: Colors.text,
    fontSize: FontSize.xxl,
    fontWeight: '800',
  },
  statsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginBottom: Spacing.md,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
  },
  statValue: {
    color: Colors.text,
    fontSize: FontSize.xxl,
    fontWeight: '800',
  },
  statLabel: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    marginTop: Spacing.xs,
  },
  section: {
    marginTop: Spacing.lg,
    gap: Spacing.sm,
  },
  sectionTitle: {
    color: Colors.text,
    fontSize: FontSize.lg,
    fontWeight: '700',
  },
  emptyText: {
    color: Colors.textMuted,
    fontSize: FontSize.sm,
  },
  sessionDate: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    fontWeight: '700',
    marginBottom: Spacing.sm,
    textTransform: 'uppercase',
  },
  exerciseRow: {
    marginBottom: Spacing.sm,
  },
  exerciseName: {
    color: Colors.text,
    fontSize: FontSize.md,
    fontWeight: '600',
  },
  exerciseSets: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    marginTop: 2,
  },
});
