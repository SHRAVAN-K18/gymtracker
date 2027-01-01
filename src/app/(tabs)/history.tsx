import { Href, router, useFocusEffect } from 'expo-router';
import { useCallback, useMemo, useRef, useState } from 'react';
import { Alert, Pressable, SectionList, StyleSheet, View } from 'react-native';
import { Text } from '@/components/text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState, Header, LoadingState, Screen } from '@/components/ui';
import { Colors, Fonts, FontSize, Radius, Spacing } from '@/constants/theme';
import { useWorkoutHistory } from '@/hooks/use-workout-history';
import { friendlyError } from '@/lib/errors';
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

  const sections = useMemo(
    () => groupByMonth(sessions).map((g) => ({ key: g.key, title: g.title, data: g.sessions })),
    [sessions]
  );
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
              Alert.alert('Could not delete', friendlyError(error, 'Could not delete this workout. Try again.'));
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
      <Header title="History" back={false} />

      {loading && sessions.length === 0 ? (
        <LoadingState />
      ) : sessions.length === 0 ? (
        <EmptyState
          label="No workouts logged yet. Your finished workouts show up here, grouped by month."
          actionLabel="Start a workout"
          onAction={() => router.navigate('/home' as Href)}
        />
      ) : (
        // A virtualised list: only the months on screen are drawn.
        <SectionList
          sections={sections}
          keyExtractor={(session) => String(session.id)}
          showsVerticalScrollIndicator={false}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={{ paddingBottom: Spacing.xl }}
          renderSectionHeader={({ section }) => (
            <View style={styles.monthHeader}>
              <Text style={styles.monthTitle} accessibilityRole="header">
                {section.title}
              </Text>
              <Text style={styles.monthCount}>
                {section.data.length} {section.data.length === 1 ? 'workout' : 'workouts'}
              </Text>
            </View>
          )}
          renderSectionFooter={() => <View style={styles.groupGap} />}
          renderItem={({ item: session }) => (
            <SessionCard
              session={session}
              open={isOpen(session.id)}
              onToggle={() => toggle(session.id)}
              onEdit={() => editSession(session)}
              onDelete={() => confirmDelete(session)}
            />
          )}
        />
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
  const heaviest = Math.max(...session.workout_sets.map((set) => Number(set.weight)));
  const day = new Date(session.workout_date + 'T00:00:00');

  return (
    <View style={styles.card}>
      <Pressable
        style={styles.cardHeader}
        onPress={onToggle}
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        accessibilityLabel={`${formatDate(session.workout_date)}, ${exerciseNames.length} exercises, ${totalSets} sets`}>
        <Text style={styles.dayNumber} maxFontSizeMultiplier={1.2}>
          {day.getDate()}
        </Text>
        <View style={styles.cardHeaderText}>
          <Text style={styles.date}>{formatDay(session.workout_date)}</Text>
          <Text style={styles.summary}>
            {exerciseNames.length} {exerciseNames.length === 1 ? 'exercise' : 'exercises'},{' '}
            {totalSets} {totalSets === 1 ? 'set' : 'sets'}
          </Text>
        </View>
        <Text style={styles.heaviest}>{heaviest} kg</Text>
        <View style={[styles.chevron, open && styles.chevronOpen]} />
      </Pressable>

      {open && (
        <View style={styles.cardBody}>
          {exerciseNames.map((name) => (
            <View key={name} style={styles.exerciseBlock}>
              <Text style={styles.exerciseName}>{name}</Text>
              {groups[name].map((set, index) => (
                <Text key={index} style={styles.setLine}>
                  {set.weight} kg × {set.reps}
                </Text>
              ))}
            </View>
          ))}

          <View style={styles.actions}>
            <Pressable style={styles.actionButton} onPress={onEdit} accessibilityRole="button">
              <Text style={styles.actionText}>Edit</Text>
            </Pressable>
            <Pressable
              style={[styles.actionButton, styles.deleteButton]}
              onPress={onDelete}
              accessibilityRole="button"
              accessibilityLabel="Delete workout">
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

// Just the weekday: the day number is already shown large.
function formatDay(dateStr: string) {
  const text = formatDate(dateStr);
  if (text === 'Today' || text === 'Yesterday') return text;
  return new Date(dateStr + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'long' });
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
  groupGap: {
    height: Spacing.lg,
  },
  monthHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'baseline',
    marginBottom: Spacing.xs,
  },
  monthTitle: { color: Colors.text, fontFamily: Fonts.heading, fontSize: FontSize.xl, },
  monthCount: {
    color: Colors.textMuted,
    fontSize: FontSize.sm,
  },
  card: {
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  cardHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    minHeight: 84,
  },
  cardHeaderText: {
    flex: 1,
  },
  dayNumber: {
    color: Colors.text,
    fontFamily: Fonts.number,
    fontSize: 52,
    lineHeight: 56,
    letterSpacing: -2,
    width: 66,
  },
  heaviest: {
    color: Colors.text,
    fontFamily: Fonts.number,
    fontSize: FontSize.lg,
  },
  date: {
    color: Colors.text,
    fontSize: FontSize.lg,
    fontWeight: '700',
  },
  summary: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    marginTop: 2,
  },
  // Drawn chevron: points right when closed, down when open.
  chevron: {
    width: 9,
    height: 9,
    marginRight: 4,
    borderRightWidth: 2,
    borderTopWidth: 2,
    borderColor: Colors.textMuted,
    transform: [{ rotate: '45deg' }],
  },
  chevronOpen: {
    transform: [{ rotate: '135deg' }],
  },
  cardBody: {
    paddingLeft: 82,
    paddingBottom: Spacing.lg,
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
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radius.pill,
    minHeight: 44,
    justifyContent: 'center',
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