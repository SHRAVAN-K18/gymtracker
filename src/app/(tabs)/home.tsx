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
import { calculateStreak, useWorkoutHistory } from '@/hooks/use-workout-history';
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
        label={insights.trainedToday ? 'START ANOTHER WORKOUT' : 'START WORKOUT'}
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
            <Text style={styles.name} numberOfLines={1}>
              {firstName ? `Hi, ${firstName}` : 'Dashboard'}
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
              <Button label="TRY AGAIN" variant="secondary" onPress={reload} />
            </Card>
            {startBlock}
          </>
        ) : (
          <>
            <Card>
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
                        styles.dayTile,
                        day.trained && styles.dayTileTrained,
                        day.isToday && !day.trained && styles.dayTileToday,
                        day.isFuture && styles.dayTileFuture,
                      ]}>
                      <Text
                        style={[
                          styles.dayDate,
                          day.trained && styles.dayDateTrained,
                          day.isToday && !day.trained && styles.dayDateToday,
                        ]}>
                        {day.date}
                      </Text>
                    </View>
                  </View>
                ))}
              </View>

              <View style={styles.rule} />

              <View style={styles.statsRow}>
                <Stat value={insights.thisWeek} label="This week" />
                <View style={styles.verticalRule} />
                <Stat value={streak} label="Day streak" />
                <View style={styles.verticalRule} />
                <Stat value={insights.thisMonth} label="This month" />
              </View>
            </Card>

            {startBlock}

            <View style={styles.section}>
              <View style={styles.sectionHeader}>
                <Text style={styles.sectionTitle}>Templates</Text>
                <Pressable
                  onPress={() =>
                    PAYMENTS_LIVE && !isPremium && templates.length >= FREE_TEMPLATE_LIMIT
                      ? showUpgrade(TEMPLATE_LIMIT_MESSAGE)
                      : router.push('/template-edit' as Href)
                  }
                  hitSlop={10}
                  accessibilityRole="button"
                  accessibilityLabel="Create a template">
                  <Text style={styles.link}>+ New</Text>
                </Pressable>
              </View>

              {templates.length === 0 ? (
                <Text style={styles.emptyText}>
                  Save a routine you repeat, like Push Day, and start it in one tap.
                </Text>
              ) : (
                <Card style={styles.templateCard}>
                  {templates.map((template, index) => (
                    <View key={template.id}>
                      {index > 0 && <View style={styles.rowRule} />}
                      <View style={styles.templateRow}>
                        <Pressable
                          style={styles.templateText}
                          onPress={() =>
                            router.push(`/template-edit?templateId=${template.id}` as Href)
                          }
                          accessibilityRole="button"
                          accessibilityLabel={`Edit ${template.name}`}>
                          <Text style={styles.templateName} numberOfLines={1}>
                            {template.name}
                          </Text>
                          <Text style={styles.templateMeta} numberOfLines={1}>
                            {template.exercises.length === 0
                              ? 'No exercises'
                              : template.exercises.map((e) => e.name).join(', ')}
                          </Text>
                        </Pressable>
                        <Button
                          label="START"
                          variant="secondary"
                          style={styles.templateStart}
                          loading={starting === template.id}
                          onPress={() => startWorkout(template)}
                        />
                      </View>
                    </View>
                  ))}
                </Card>
              )}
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
                <Card>
                  <Text style={styles.emptyText}>No workouts yet.</Text>
                </Card>
              )}
            </View>
          </>
        )}
      </ScrollView>
    </Screen>
  );
}

function Stat({ value, label }: { value: number; label: string }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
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

function formatToday() {
  return new Date()
    .toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' })
    .toUpperCase();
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

const TILE = 36;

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
    fontSize: FontSize.xs,
    fontWeight: '700',
    letterSpacing: 1,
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
    overflow: 'hidden',
  },
  avatarImage: {
    width: 44,
    height: 44,
  },
  avatarText: {
    color: Colors.text,
    fontSize: FontSize.lg,
    fontWeight: '800',
  },
  startBlock: {
    marginTop: Spacing.md,
  },
  spinner: {
    height: 160,
  },
  weekRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  dayColumn: {
    alignItems: 'center',
    gap: 6,
    flex: 1,
  },
  dayLabel: {
    color: Colors.textMuted,
    fontSize: FontSize.xs,
    fontWeight: '600',
  },
  dayLabelToday: {
    color: Colors.text,
    fontWeight: '800',
  },
  // A rounded date tile: solid white once you've trained that day.
  dayTile: {
    width: TILE,
    height: TILE + 6,
    borderRadius: Radius.sm + 2,
    backgroundColor: Colors.surfaceElevated,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dayTileTrained: {
    backgroundColor: Colors.accent,
  },
  dayTileToday: {
    backgroundColor: 'transparent',
    borderWidth: 1.5,
    borderColor: Colors.text,
  },
  dayTileFuture: {
    backgroundColor: 'transparent',
    borderWidth: 1,
    borderColor: Colors.border,
  },
  dayDate: {
    color: Colors.textSecondary,
    fontSize: FontSize.md,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  dayDateTrained: {
    color: Colors.accentText,
    fontWeight: '800',
  },
  dayDateToday: {
    color: Colors.text,
  },
  rule: {
    height: 1,
    backgroundColor: Colors.border,
    marginVertical: Spacing.md,
  },
  statsRow: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  stat: {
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
  verticalRule: {
    width: 1,
    height: 32,
    backgroundColor: Colors.border,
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
  recentTop: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: Spacing.xs,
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
  templateCard: {
    paddingVertical: Spacing.xs,
  },
  templateRow: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.sm,
  },
  templateText: {
    flex: 1,
    paddingRight: Spacing.md,
  },
  templateName: {
    color: Colors.text,
    fontSize: FontSize.md,
    fontWeight: '600',
  },
  templateMeta: {
    color: Colors.textMuted,
    fontSize: FontSize.xs,
    marginTop: 2,
  },
  templateStart: {
    paddingVertical: 8,
    paddingHorizontal: Spacing.md,
  },
  rowRule: {
    height: 1,
    backgroundColor: Colors.border,
  },
  emptyText: {
    color: Colors.textMuted,
    fontSize: FontSize.sm,
    lineHeight: 20,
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