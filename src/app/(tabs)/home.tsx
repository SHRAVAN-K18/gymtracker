import { Href, router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import {
  Alert,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, LoadingState, Screen } from '@/components/ui';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { useProfile } from '@/hooks/use-profile';
import { useTemplates } from '@/hooks/use-templates';
import { FREE_TEMPLATE_LIMIT, PAYMENTS_LIVE, showUpgrade, TEMPLATE_LIMIT_MESSAGE } from '@/lib/premium';
import { usePremium } from '@/lib/premium-context';
import { calculateWeekStreak, useWorkoutHistory } from '@/hooks/use-workout-history';
import { useAuth } from '@/lib/auth-context';
import { toKey } from '@/lib/dates';
import { supabase } from '@/lib/supabase';
import { Template, WorkoutSession } from '@/lib/types';

const DAY_LABELS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

export default function HomeScreen() {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const { sessions, loading, error, reload } = useWorkoutHistory(60);
  const { profile, reload: reloadProfile } = useProfile();
  const { templates, reload: reloadTemplates } = useTemplates();
  const { isPremium } = usePremium();

  // Which button is starting a workout: 'blank', a template id, or null.
  const [starting, setStarting] = useState<'blank' | number | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const firstFocus = useRef(true);

  // Refresh when coming back to this screen (skip the initial focus, the hooks already load).
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      reload();
      reloadProfile();
      reloadTemplates();
    }, [reload, reloadProfile, reloadTemplates])
  );

  const fullName =
    profile?.full_name?.trim() ||
    (session?.user.user_metadata?.full_name as string | undefined)?.trim();
  const initial = (fullName || session?.user.email || 'G').charAt(0).toUpperCase();

  const weekStreak = calculateWeekStreak(sessions);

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
        date: day.getDate(),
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

  async function onRefresh() {
    setRefreshing(true);
    await Promise.all([reload(), reloadProfile(), reloadTemplates()]);
    setRefreshing(false);
  }

  async function startWorkout(template?: Template) {
    if (starting !== null) return;
    setStarting(template ? template.id : 'blank');

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setStarting(null);
      Alert.alert('Not logged in', 'Please log in again.');
      return;
    }

    // Local date (not UTC), so a workout after midnight lands on the right day.
    const { data: newSession, error: insertError } = await supabase
      .from('workout_sessions')
      .insert({ user_id: user.id, workout_date: toKey(new Date()) })
      .select('id')
      .single();

    setStarting(null);

    if (insertError || !newSession) {
      Alert.alert('Error', insertError?.message ?? 'Could not start a workout.');
      return;
    }

    router.push({
      pathname: '/exercises',
      params: {
        sessionId: newSession.id.toString(),
        ...(template ? { templateId: template.id.toString() } : {}),
      },
    });
  }

  const showSpinner = loading && sessions.length === 0;

  const startBlock = (
    <View style={styles.startBlock}>
      <Button
        label={insights.trainedToday ? 'Start another workout' : 'Start workout'}
        loading={starting === 'blank'}
        onPress={() => startWorkout()}
      />
    </View>
  );

  return (
    <Screen>
      <ScrollView
        contentContainerStyle={[
          styles.content,
          { paddingTop: insets.top + Spacing.lg, paddingBottom: Spacing.xl },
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
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.headerText}>
            <Text style={styles.date}>{formatToday()}</Text>
            <Text style={styles.greeting} numberOfLines={1} accessibilityRole="header">
              {greeting()}
            </Text>
          </View>
          <Pressable
            style={styles.avatar}
            onPress={() => router.push('/profile' as Href)}
            accessibilityRole="button"
            accessibilityLabel="Open your profile"
            hitSlop={8}>
            {profile?.avatar_url ? (
              <Image source={{ uri: profile.avatar_url }} style={styles.avatarImage} />
            ) : (
              <Text style={styles.avatarText}>{initial}</Text>
            )}
          </Pressable>
        </View>

        {showSpinner ? (
          <>
            <View style={styles.spinner}>
              <LoadingState />
            </View>
            {startBlock}
          </>
        ) : error && sessions.length === 0 ? (
          <>
            <Card style={styles.errorCard}>
              <Text style={styles.errorTitle}>Couldn't load your workouts</Text>
              <Text style={styles.errorText}>Check your connection and try again.</Text>
              <Button label="Try again" variant="secondary" onPress={reload} />
            </Card>
            {startBlock}
          </>
        ) : (
          <>
            <Card style={styles.weekCard}>
              <View style={styles.weekTop}>
                <View style={styles.weekMain}>
                  <Text style={styles.weekCount}>{insights.thisWeek}</Text>
                  <Text style={styles.weekCountLabel}>
                    {insights.thisWeek === 1 ? 'workout' : 'workouts'}
                    {'\n'}this week
                  </Text>
                </View>
                <View style={styles.weekStats}>
                  <View style={styles.weekStat}>
                    <Text style={styles.weekStatValue}>
                      {weekStreak} {weekStreak === 1 ? 'week' : 'weeks'}
                    </Text>
                    <Text style={styles.weekStatLabel}>streak</Text>
                  </View>
                  <View style={styles.weekStat}>
                    <Text style={styles.weekStatValue}>{insights.thisMonth}</Text>
                    <Text style={styles.weekStatLabel}>this month</Text>
                  </View>
                </View>
              </View>

              <View style={styles.weekRow}>
                {insights.week.map((day) => (
                  <View
                    key={day.key}
                    style={styles.dayColumn}
                    accessible
                    accessibilityLabel={`${day.label} ${day.date}${day.trained ? ', trained' : ''}${
                      day.isToday ? ', today' : ''
                    }`}>
                    <Text style={[styles.dayLabel, day.isToday && styles.dayLabelToday]}>
                      {day.label}
                    </Text>
                    <View
                      style={[
                        styles.dayDot,
                        day.trained && styles.dayDotTrained,
                        day.isToday && !day.trained && styles.dayDotToday,
                      ]}>
                      <Text
                        style={[
                          styles.dayDate,
                          day.isFuture && styles.dayDateFuture,
                          day.trained && styles.dayDateTrained,
                        ]}>
                        {day.date}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>
            </Card>

            {startBlock}

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle} accessibilityRole="header">
                  Templates
                </Text>
                <Pressable
                  onPress={() =>
                    PAYMENTS_LIVE && !isPremium && templates.length >= FREE_TEMPLATE_LIMIT
                      ? showUpgrade(TEMPLATE_LIMIT_MESSAGE)
                      : router.push('/template-edit' as Href)
                  }
                  style={styles.linkTarget}
                  accessibilityRole="button"
                  accessibilityLabel="Create a template">
                  <Text style={styles.link}>New</Text>
                </Pressable>
              </View>

              {templates.length === 0 ? (
                <Card>
                  <Text style={styles.emptyText}>
                    Save a routine you repeat, like Push Day, and start it in one tap.
                  </Text>
                </Card>
              ) : (
                templates.map((template) => (
                  <Card key={template.id} style={styles.templateCard}>
                    <Pressable
                      style={styles.templateText}
                      onPress={() => router.push(`/template-edit?templateId=${template.id}` as Href)}
                      accessibilityRole="button"
                      accessibilityLabel={`Edit ${template.name}`}>
                      <Text style={styles.templateName} numberOfLines={1}>
                        {template.name}
                      </Text>
                      <Text style={styles.templateMeta} numberOfLines={1}>
                        {template.exercises.length === 0
                          ? 'No exercises'
                          : `${template.exercises.length} ${
                              template.exercises.length === 1 ? 'exercise' : 'exercises'
                            } · ${template.exercises.map((e) => e.name).join(', ')}`}
                      </Text>
                    </Pressable>
                    <Button
                      label="Start"
                      variant="secondary"
                      style={styles.templateStart}
                      loading={starting === template.id}
                      onPress={() => startWorkout(template)}
                      accessibilityLabel={`Start ${template.name}`}
                    />
                  </Card>
                ))
              )}
            </View>

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle} accessibilityRole="header">
                  Recent workouts
                </Text>
                {sessions.length > 0 && (
                  <Pressable
                    onPress={() => router.push('/history' as Href)}
                    style={styles.linkTarget}
                    accessibilityRole="button"
                    accessibilityLabel="View full workout history">
                    <Text style={styles.link}>See all</Text>
                  </Pressable>
                )}
              </View>

              {sessions.length > 0 ? (
                sessions.slice(0, 3).map((item) => <RecentWorkout key={item.id} session={item} />)
              ) : (
                <Card>
                  <Text style={styles.emptyText}>
                    No workouts yet. Your sessions will show up here.
                  </Text>
                </Card>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

function RecentWorkout({ session }: { session: WorkoutSession }) {
  const entries = Object.keys(groupByExercise(session));
  const sets = session.workout_sets.length;

  return (
    <Pressable
      onPress={() => router.push('/history' as Href)}
      style={({ pressed }) => pressed && styles.pressed}
      accessibilityRole="button"
      accessibilityLabel={`${formatDate(session.workout_date)}, ${entries.length} exercises, ${sets} sets. Open history`}>
      <Card style={styles.recentCard}>
        <View style={styles.recentText}>
          <Text style={styles.recentDate}>{formatDate(session.workout_date)}</Text>
          <Text style={styles.recentMeta} numberOfLines={1}>
            {entries.length} {entries.length === 1 ? 'exercise' : 'exercises'} · {sets}{' '}
            {sets === 1 ? 'set' : 'sets'}
          </Text>
          {entries.length > 0 && (
            <Text style={styles.recentNames} numberOfLines={1}>
              {entries.join(', ')}
            </Text>
          )}
        </View>
        <View style={styles.chevron} />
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

function formatToday() {
  return new Date().toLocaleDateString(undefined, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  });
}

function greeting() {
  const hour = new Date().getHours();
  if (hour < 5) return 'Late session?';
  if (hour < 12) return 'Good morning';
  if (hour < 17) return 'Good afternoon';
  return 'Good evening';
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
  date: {
    color: Colors.textMuted,
    fontSize: FontSize.md - 1,
  },
  greeting: {
    color: Colors.text,
    fontSize: FontSize.display - 2,
    fontWeight: '700',
    letterSpacing: -0.5,
    marginTop: 2,
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: {
    width: 44,
    height: 44,
  },
  avatarText: {
    color: Colors.text,
    fontSize: FontSize.lg,
    fontWeight: '700',
  },
  startBlock: {
    marginTop: Spacing.lg,
  },
  spinner: {
    height: 160,
  },
  weekCard: {
    gap: Spacing.lg,
  },
  weekTop: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  weekMain: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.sm + 4,
  },
  weekCount: {
    color: Colors.accent,
    fontSize: 56,
    lineHeight: 60,
    fontWeight: '800',
    fontVariant: ['tabular-nums'],
    letterSpacing: -1,
  },
  weekCountLabel: {
    color: Colors.text,
    fontSize: FontSize.md,
    fontWeight: '600',
    lineHeight: 21,
  },
  weekStats: {
    gap: Spacing.sm + 2,
    alignItems: 'flex-end',
  },
  weekStat: {
    alignItems: 'flex-end',
  },
  weekStatValue: {
    color: Colors.text,
    fontSize: FontSize.lg,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  weekStatLabel: {
    color: Colors.textMuted,
    fontSize: FontSize.xs + 1,
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dayColumn: {
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  dayLabel: {
    color: Colors.textMuted,
    fontSize: FontSize.xs,
    fontWeight: '600',
  },
  dayLabelToday: {
    color: Colors.text,
    fontWeight: '700',
  },
  // A circle per day: solid green once you've trained that day.
  dayDot: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayDotTrained: {
    backgroundColor: Colors.accent,
  },
  dayDotToday: {
    backgroundColor: 'transparent',
    borderWidth: 2,
    borderColor: Colors.accent,
  },
  dayDate: {
    color: Colors.text,
    fontSize: FontSize.sm + 1,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  dayDateFuture: {
    color: Colors.textMuted,
  },
  dayDateTrained: {
    color: Colors.accentText,
  },
  section: {
    marginTop: Spacing.xl,
    gap: Spacing.sm + 2,
  },
  sectionHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  sectionTitle: {
    color: Colors.text,
    fontSize: FontSize.xl,
    fontWeight: '700',
  },
  linkTarget: {
    minHeight: 44,
    minWidth: 44,
    alignItems: 'flex-end',
    justifyContent: 'center',
  },
  link: {
    color: Colors.accent,
    fontSize: FontSize.md,
    fontWeight: '600',
  },
  recentCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  recentText: {
    flex: 1,
    paddingRight: Spacing.md,
  },
  recentDate: {
    color: Colors.text,
    fontSize: FontSize.md + 1,
    fontWeight: '600',
  },
  recentMeta: {
    color: Colors.textMuted,
    fontSize: FontSize.sm,
    marginTop: 3,
  },
  recentNames: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    marginTop: 2,
  },
  // A right-pointing chevron: two borders of a square, turned 45 degrees.
  chevron: {
    width: 9,
    height: 9,
    borderRightWidth: 2,
    borderTopWidth: 2,
    borderColor: Colors.textMuted,
    transform: [{ rotate: '45deg' }],
  },
  templateCard: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
  },
  templateText: {
    flex: 1,
    paddingRight: Spacing.md,
    minHeight: 44,
    justifyContent: 'center',
  },
  templateName: {
    color: Colors.text,
    fontSize: FontSize.md + 1,
    fontWeight: '600',
  },
  templateMeta: {
    color: Colors.textMuted,
    fontSize: FontSize.sm,
    marginTop: 3,
  },
  templateStart: {
    minHeight: 44,
    paddingVertical: 10,
    paddingHorizontal: Spacing.lg,
    borderRadius: Radius.pill,
  },
  emptyText: {
    color: Colors.textSecondary,
    fontSize: FontSize.md,
    lineHeight: 22,
  },
  errorCard: {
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
