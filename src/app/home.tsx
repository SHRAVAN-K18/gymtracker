import { Href, router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ProgressCarousel } from '@/components/progress-carousel';
import { Button, Card, LoadingState, Screen } from '@/components/ui';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { calculateStreak, useWorkoutHistory } from '@/hooks/use-workout-history';
import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/lib/supabase';
import { WorkoutSession } from '@/lib/types';

const DAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const { sessions, loading, error, reload } = useWorkoutHistory(60);

  const [startingWorkout, setStartingWorkout] = useState(false);
  const [refreshing, setRefreshing] = useState(false);
  const firstFocus = useRef(true);

  // Refresh when coming back to this screen (skip the initial focus, the hook already loads).
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      reload();
    }, [reload])
  );

  const fullName = (session?.user.user_metadata?.full_name as string | undefined)?.trim();
  const firstName = fullName ? fullName.split(' ')[0] : '';
  const initial = (fullName || session?.user.email || 'G').charAt(0).toUpperCase();

  const streak = calculateStreak(sessions);
  const lastSession = sessions[0];

  const insights = useMemo(() => {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const todayKey = toKey(today);
    const trained = new Set(sessions.map((s) => s.workout_date));

    // Week runs Monday to Sunday.
    const offset = (today.getDay() + 6) % 7;
    const monday = new Date(today);
    monday.setDate(today.getDate() - offset);
    const mondayKey = toKey(monday);

    const week = Array.from({ length: 7 }, (_, i) => {
      const day = new Date(monday);
      day.setDate(monday.getDate() + i);
      const key = toKey(day);
      return {
        key,
        label: DAY_LABELS[i],
        isToday: key === todayKey,
        isFuture: key > todayKey,
        trained: trained.has(key),
      };
    });

    const monthPrefix = todayKey.slice(0, 7);

    return {
      week,
      trainedToday: trained.has(todayKey),
      thisWeek: sessions.filter((s) => s.workout_date >= mondayKey).length,
      thisMonth: sessions.filter((s) => s.workout_date.startsWith(monthPrefix)).length,
    };
  }, [sessions]);

  const subtitle = getSubtitle({
    hasWorkouts: sessions.length > 0,
    trainedToday: insights.trainedToday,
    streak,
    lastDate: lastSession?.workout_date,
  });

  async function onRefresh() {
    setRefreshing(true);
    await reload();
    setRefreshing(false);
  }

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

    // Local date (not UTC), so a workout after midnight lands on the right day.
    const { data: newSession, error: insertError } = await supabase
      .from('workout_sessions')
      .insert({ user_id: user.id, workout_date: toKey(new Date()) })
      .select('id')
      .single();

    setStartingWorkout(false);

    if (insertError || !newSession) {
      Alert.alert('Error', insertError?.message ?? 'Could not start a workout.');
      return;
    }

    router.push({ pathname: '/exercises', params: { sessionId: newSession.id.toString() } });
  }

  function confirmLogout() {
    Alert.alert('Log out?', 'You will need to log in again to see your workouts.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: () => supabase.auth.signOut() },
    ]);
  }

  const showSpinner = loading && sessions.length === 0;

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.lg, paddingBottom: insets.bottom + Spacing.xxl },
        ]}
        showsVerticalScrollIndicator={false}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            tintColor={Colors.text}
            colors={[Colors.text]}
            progressBackgroundColor={Colors.surfaceElevated}
          />
        }>
        {/* Greeting */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.greeting}>{getGreeting()}</Text>
            <Text style={styles.name} numberOfLines={1}>
              {firstName ? `${firstName} 👋` : 'Welcome back 👋'}
            </Text>
          </View>
          <Pressable
            style={styles.avatar}
            onPress={confirmLogout}
            accessibilityRole="button"
            accessibilityLabel="Account menu. Double tap to log out."
            hitSlop={8}>
            <Text style={styles.avatarText}>{initial}</Text>
          </Pressable>
        </View>

        {/* Main call to action */}
        <Card style={styles.hero}>
          <Text style={styles.heroTitle}>
            {insights.trainedToday ? 'Back for more?' : 'Ready to train?'}
          </Text>
          <Text style={styles.heroSubtitle}>{subtitle}</Text>
          <Button
            label={insights.trainedToday ? 'START ANOTHER WORKOUT' : 'START WORKOUT'}
            loading={startingWorkout}
            onPress={startWorkout}
            style={styles.heroButton}
          />
        </Card>

        {showSpinner ? (
          <View style={styles.spinner}>
            <LoadingState />
          </View>
        ) : error && sessions.length === 0 ? (
          <Card style={styles.errorCard}>
            <Text style={styles.errorTitle}>Couldn't load your workouts</Text>
            <Text style={styles.errorText}>Check your connection and try again.</Text>
            <Button label="TRY AGAIN" variant="secondary" onPress={reload} />
          </Card>
        ) : (
          <>
            {/* This week */}
            <View style={styles.section}>
              <Text style={styles.sectionTitle}>This week</Text>
              <Card style={styles.weekCard}>
                <View style={styles.weekRow}>
                  {insights.week.map((day) => (
                    <View key={day.key} style={styles.dayColumn}>
                      <Text style={[styles.dayLabel, day.isToday && styles.dayLabelToday]}>
                        {day.label}
                      </Text>
                      <View
                        style={[
                          styles.dayDot,
                          day.trained && styles.dayDotDone,
                          day.isToday && !day.trained && styles.dayDotToday,
                          day.isFuture && styles.dayDotFuture,
                        ]}>
                        {day.trained && <Text style={styles.check}>✓</Text>}
                      </View>
                    </View>
                  ))}
                </View>
              </Card>
            </View>

            {/* Stats */}
            <View style={styles.statsRow}>
              <StatCard value={insights.thisWeek} label="This week" />
              <StatCard value={streak} label="Day streak" />
              <StatCard value={insights.thisMonth} label="This month" />
            </View>

            {/* Recent workout */}
            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Recent workout</Text>
                {sessions.length > 0 && (
                  <Pressable
                    onPress={() => router.push('/history' as Href)}
                    hitSlop={10}
                    accessibilityRole="button"
                    accessibilityLabel="View full workout history">
                    <Text style={styles.link}>History ›</Text>
                  </Pressable>
                )}
              </View>

              {lastSession ? (
                <RecentWorkout session={lastSession} />
              ) : (
                <Card style={styles.emptyCard}>
                  <Text style={styles.emptyTitle}>Your journey starts here</Text>
                  <Text style={styles.emptyText}>
                    Tap Start Workout above and log your first set. Every workout you save shows
                    up here.
                  </Text>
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

function StatCard({ value, label }: { value: number; label: string }) {
  return (
    <Card style={styles.statCard}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </Card>
  );
}

function RecentWorkout({ session }: { session: WorkoutSession }) {
  const groups = groupByExercise(session);
  const entries = Object.entries(groups);
  const visible = entries.slice(0, 3);
  const hidden = entries.length - visible.length;

  return (
    <Pressable
      onPress={() => router.push('/history' as Href)}
      style={({ pressed }) => pressed && styles.pressed}
      accessibilityRole="button"
      accessibilityLabel="Open workout history">
      <Card>
        <View style={styles.recentTop}>
          <Text style={styles.recentDate}>{formatDate(session.workout_date)}</Text>
          <Text style={styles.recentMeta}>
            {entries.length} {entries.length === 1 ? 'exercise' : 'exercises'} ·{' '}
            {session.workout_sets.length} {session.workout_sets.length === 1 ? 'set' : 'sets'}
          </Text>
        </View>

        {visible.map(([name, sets]) => (
          <View key={name} style={styles.exerciseRow}>
            <Text style={styles.exerciseName} numberOfLines={1}>
              {name}
            </Text>
            <Text style={styles.exerciseSets} numberOfLines={1}>
              {sets.map((s) => `${s.weight}×${s.reps}`).join('  ')}
            </Text>
          </View>
        ))}

        {hidden > 0 && <Text style={styles.more}>+{hidden} more</Text>}
      </Card>
    </Pressable>
  );
}

function groupByExercise(session: WorkoutSession) {
  const sorted = [...session.workout_sets].sort((a, b) => a.id - b.id);
  const groups: Record<string, { weight: number; reps: number }[]> = {};
  for (const set of sorted) {
    const name = set.exercise?.name ?? 'Exercise';
    groups[name] = groups[name] ?? [];
    groups[name].push({ weight: set.weight, reps: set.reps });
  }
  return groups;
}

function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
}

function getSubtitle({
  hasWorkouts,
  trainedToday,
  streak,
  lastDate,
}: {
  hasWorkouts: boolean;
  trainedToday: boolean;
  streak: number;
  lastDate?: string;
}) {
  if (!hasWorkouts) return "Let's log your first workout. Every rep counts.";
  if (trainedToday) return 'Great work today. Consistency is what builds strength.';
  if (streak >= 2) return `${streak}-day streak. Keep it going!`;

  if (lastDate) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const days = Math.round(
      (today.getTime() - new Date(lastDate + 'T00:00:00').getTime()) / 86400000
    );
    if (days === 1) return 'You trained yesterday. Ready for the next one?';
    if (days > 1) return `Your last workout was ${days} days ago. Time to get back to it.`;
  }
  return "Let's make today count.";
}

function toKey(date: Date) {
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${date.getFullYear()}-${month}-${day}`;
}

function formatDate(dateStr: string) {
  const date = new Date(dateStr + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((today.getTime() - date.getTime()) / 86400000);

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

const DOT = 28;

const styles = StyleSheet.create({
  content: {
    paddingHorizontal: Spacing.lg,
  },
  pressed: {
    opacity: 0.85,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  headerText: {
    flex: 1,
    paddingRight: Spacing.md,
  },
  greeting: {
    color: Colors.textSecondary,
    fontSize: FontSize.md,
  },
  name: {
    color: Colors.text,
    fontSize: FontSize.xxl,
    fontWeight: '800',
    marginTop: 2,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarText: {
    color: Colors.text,
    fontSize: FontSize.lg,
    fontWeight: '800',
  },
  hero: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
    gap: Spacing.sm,
  },
  heroTitle: {
    color: Colors.text,
    fontSize: FontSize.xl,
    fontWeight: '800',
  },
  heroSubtitle: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    lineHeight: 20,
  },
  heroButton: {
    marginTop: Spacing.sm,
  },
  spinner: {
    height: 160,
  },
  section: {
    marginTop: Spacing.lg,
    gap: Spacing.sm,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    color: Colors.text,
    fontSize: FontSize.lg,
    fontWeight: '700',
  },
  link: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    fontWeight: '600',
  },
  weekCard: {
    paddingVertical: Spacing.md,
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dayColumn: {
    alignItems: 'center',
    gap: Spacing.sm,
    flex: 1,
  },
  dayLabel: {
    color: Colors.textMuted,
    fontSize: FontSize.xs,
    fontWeight: '700',
  },
  dayLabelToday: {
    color: Colors.text,
  },
  dayDot: {
    width: DOT,
    height: DOT,
    borderRadius: DOT / 2,
    borderWidth: 1,
    borderColor: Colors.border,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayDotDone: {
    backgroundColor: Colors.accent,
    borderColor: Colors.accent,
  },
  dayDotToday: {
    borderColor: Colors.text,
    borderWidth: 2,
  },
  dayDotFuture: {
    opacity: 0.35,
  },
  check: {
    color: Colors.accentText,
    fontSize: FontSize.sm,
    fontWeight: '800',
  },
  statsRow: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  statCard: {
    flex: 1,
    alignItems: 'center',
    paddingHorizontal: Spacing.sm,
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
  recentTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: Spacing.sm,
  },
  recentDate: {
    color: Colors.text,
    fontSize: FontSize.md,
    fontWeight: '700',
  },
  recentMeta: {
    color: Colors.textMuted,
    fontSize: FontSize.xs,
  },
  exerciseRow: {
    marginTop: Spacing.sm,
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
  more: {
    color: Colors.textMuted,
    fontSize: FontSize.xs,
    marginTop: Spacing.sm,
  },
  emptyCard: {
    gap: Spacing.xs,
  },
  emptyTitle: {
    color: Colors.text,
    fontSize: FontSize.md,
    fontWeight: '700',
  },
  emptyText: {
    color: Colors.textMuted,
    fontSize: FontSize.sm,
    lineHeight: 20,
  },
  errorCard: {
    marginTop: Spacing.lg,
    gap: Spacing.sm,
  },
  errorTitle: {
    color: Colors.text,
    fontSize: FontSize.md,
    fontWeight: '700',
  },
  errorText: {
    color: Colors.textMuted,
    fontSize: FontSize.sm,
  },
});