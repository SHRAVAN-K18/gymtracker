import { Href, router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState, LoadingState, Screen } from '@/components/ui';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { useWorkoutHistory } from '@/hooks/use-workout-history';
import { supabase } from '@/lib/supabase';
import { WorkoutSession } from '@/lib/types';

type MonthGroup = { key: string; title: string; sessions: WorkoutSession[] };

export default function HistoryScreen() {
  const insets = useSafeAreaInsets();
  const { sessions, loading, reload } = useWorkoutHistory(500);
  const [expanded, setExpanded] = useState<Record<number, boolean>>({});
  const firstFocus = useRef(true);

  // Refresh when coming back from the edit screen (skip the initial focus).
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      reload();
    }, [reload])
  );

  const groups = useMemo(() => groupByMonth(sessions), [sessions]);
  const latestId = sessions[0]?.id;

  function isOpen(id: number) {
    return expanded[id] ?? id === latestId;
  }

  function toggle(id: number) {
    setExpanded((current) => ({ ...current, [id]: !(current[id] ?? id === latestId) }));
  }

  function confirmDelete(session: WorkoutSession) {
    Alert.alert(
      'Delete workout?',
      `This permanently removes your workout from ${formatLong(session.workout_date)}.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            const { data, error } = await supabase
              .from('workout_sessions')
              .delete()
              .eq('id', session.id)
              .select('id');

            if (error || !data || data.length === 0) {
              Alert.alert('Error', error?.message ?? 'Could not delete this workout.');
              return;
            }
            reload();
          },
        },
      ]
    );
  }

  function editSession(session: WorkoutSession) {
    router.push(`/edit-workout?sessionId=${session.id}` as Href);
  }

  return (
    <Screen style={{ paddingTop: insets.top + Spacing.md, paddingHorizontal: Spacing.lg }}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Text style={styles.title}>WORKOUT HISTORY</Text>
      </View>

      {loading && sessions.length === 0 ? (
        <LoadingState />
      ) : sessions.length === 0 ? (
        <EmptyState label="No workouts logged yet." />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.xxl }}>
          {groups.map((group) => (
            <View key={group.key} style={styles.group}>
              <View style={styles.monthHeader}>
                <Text style={styles.monthTitle}>{group.title}</Text>
                <Text style={styles.monthCount}>
                  {group.sessions.length} {group.sessions.length === 1 ? 'workout' : 'workouts'}
                </Text>
              </View>

              {group.sessions.map((session) => (
                <SessionCard
                  key={session.id}
                  session={session}
                  open={isOpen(session.id)}
                  onToggle={() => toggle(session.id)}
                  onEdit={() => editSession(session)}
                  onDelete={() => confirmDelete(session)}
                />
              ))}
            </View>
          ))}
        </ScrollView>
      )}
    </Screen>
  );
}

function SessionCard({
  session,
  open,
  onToggle,
  onEdit,
  onDelete,
}: {
  session: WorkoutSession;
  open: boolean;
  onToggle: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const groups = groupByExercise(session);
  const exerciseNames = Object.keys(groups);
  const totalSets = session.workout_sets.length;

  return (
    <View style={styles.card}>
      <Pressable style={styles.cardHeader} onPress={onToggle}>
        <View style={styles.cardHeaderText}>
          <Text style={styles.date}>{formatDate(session.workout_date)}</Text>
          <Text style={styles.summary}>
            {exerciseNames.length} {exerciseNames.length === 1 ? 'exercise' : 'exercises'} ·{' '}
            {totalSets} {totalSets === 1 ? 'set' : 'sets'}
          </Text>
        </View>
        <Text style={styles.chevron}>{open ? '▾' : '▸'}</Text>
      </Pressable>

      {open && (
        <View style={styles.cardBody}>
          {exerciseNames.map((name) => (
            <View key={name} style={styles.exerciseBlock}>
              <Text style={styles.exerciseName}>{name}</Text>
              {groups[name].map((set, index) => (
                <Text key={index} style={styles.setLine}>
                  {set.weight} KG × {set.reps}
                </Text>
              ))}
            </View>
          ))}

          <View style={styles.actions}>
            <Pressable style={styles.actionButton} onPress={onEdit}>
              <Text style={styles.actionText}>Edit</Text>
            </Pressable>
            <Pressable style={[styles.actionButton, styles.deleteButton]} onPress={onDelete}>
              <Text style={[styles.actionText, styles.deleteText]}>Delete</Text>
            </Pressable>
          </View>
        </View>
      )}
    </View>
  );
}

function groupByMonth(sessions: WorkoutSession[]): MonthGroup[] {
  const groups: MonthGroup[] = [];
  for (const session of sessions) {
    const key = session.workout_date.slice(0, 7); // YYYY-MM
    let group = groups[groups.length - 1];
    if (!group || group.key !== key) {
      const [year, month] = key.split('-').map(Number);
      group = {
        key,
        title: new Date(year, month - 1, 1).toLocaleDateString(undefined, {
          month: 'long',
          year: 'numeric',
        }),
        sessions: [],
      };
      groups.push(group);
    }
    group.sessions.push(session);
  }
  return groups;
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

function formatDate(dateStr: string) {
  const date = new Date(dateStr + 'T00:00:00');
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffDays = Math.round((today.getTime() - date.getTime()) / 86400000);

  if (diffDays === 0) return 'Today';
  if (diffDays === 1) return 'Yesterday';
  return date.toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' });
}

function formatLong(dateStr: string) {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString(undefined, {
    weekday: 'long',
    month: 'long',
    day: 'numeric',
    year: 'numeric',
  });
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
  group: {
    marginBottom: Spacing.lg,
  },
  monthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: Spacing.sm,
    paddingBottom: Spacing.xs,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  monthTitle: {
    color: Colors.text,
    fontSize: FontSize.lg,
    fontWeight: '800',
  },
  monthCount: {
    color: Colors.textMuted,
    fontSize: FontSize.xs,
  },
  card: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    marginBottom: Spacing.sm,
    overflow: 'hidden',
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: Spacing.md,
  },
  cardHeaderText: {
    flex: 1,
  },
  date: {
    color: Colors.text,
    fontSize: FontSize.md,
    fontWeight: '700',
  },
  summary: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    marginTop: 2,
  },
  chevron: {
    color: Colors.textSecondary,
    fontSize: FontSize.lg,
    marginLeft: Spacing.sm,
  },
  cardBody: {
    paddingHorizontal: Spacing.md,
    paddingBottom: Spacing.md,
    borderTopWidth: 1,
    borderTopColor: Colors.border,
    paddingTop: Spacing.md,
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
  actions: {
    flexDirection: 'row',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  actionButton: {
    flex: 1,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.sm,
    paddingVertical: 10,
    alignItems: 'center',
  },
  actionText: {
    color: Colors.text,
    fontSize: FontSize.sm,
    fontWeight: '700',
  },
  deleteButton: {
    borderColor: Colors.danger,
  },
  deleteText: {
    color: Colors.danger,
  },
});