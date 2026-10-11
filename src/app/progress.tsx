import { Href, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Animated, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Slide, SlideContent } from '@/components/progress-carousel';
import { EmptyState, LoadingState, Screen } from '@/components/ui';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';

type OverviewRow = {
  exercise_id: number;
  exercise_name: string;
  muscle_group: string;
  session_date: string;
  sid: number;
  est_1rm: number;
  is_pr: boolean;
};

type RecordRow = {
  exercise_id: number;
  best_weight: number;
  best_reps: number;
};

type GroupSlide = Slide & {
  sessions: number;
  prs: number;
  bestWeight: number;
  bestReps: number;
};

type Group = { muscleGroup: string; slides: GroupSlide[] };

const GROUP_ORDER = [
  'Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Legs',
  'Glutes', 'Abs', 'Calves', 'Forearms', 'Full Body',
];
const CYCLE_MS = 4500; // time each graph stays on screen
const MAX_POINTS = 12; // sessions shown per graph

function groupRank(name: string) {
  const index = GROUP_ORDER.indexOf(name);
  return index === -1 ? GROUP_ORDER.length : index;
}

async function loadGroups(): Promise<Group[]> {
  const [overview, records] = await Promise.all([
    supabase.rpc('progress_overview'),
    supabase.rpc('personal_records'),
  ]);

  if (overview.error) throw new Error(overview.error.message);

  // Best set per exercise. Optional: the page still works if this call fails.
  const bestByExercise = new Map<number, RecordRow>();
  for (const r of (records.data ?? []) as RecordRow[]) {
    bestByExercise.set(Number(r.exercise_id), r);
  }

  const byExercise = new Map<number, GroupSlide>();
  for (const row of (overview.data ?? []) as OverviewRow[]) {
    const id = Number(row.exercise_id);
    let slide = byExercise.get(id);

    if (!slide) {
      const record = bestByExercise.get(id);
      slide = {
        exerciseId: id,
        name: row.exercise_name,
        muscleGroup: row.muscle_group,
        points: [],
        sessions: 0,
        prs: 0,
        bestWeight: Number(record?.best_weight ?? 0),
        bestReps: Number(record?.best_reps ?? 0),
      };
      byExercise.set(id, slide);
    }

    slide.points.push({
      session_date: row.session_date,
      sid: Number(row.sid),
      est_1rm: Number(row.est_1rm),
      is_pr: Boolean(row.is_pr),
    });
    slide.sessions += 1;
    if (row.is_pr) slide.prs += 1;
  }

  const groups = new Map<string, GroupSlide[]>();
  for (const slide of byExercise.values()) {
    // Skip exercises logged at 0 kg: their graph would be a flat line.
    if (Math.max(...slide.points.map((p) => p.est_1rm)) <= 0) continue;

    slide.points = slide.points.slice(-MAX_POINTS);
    const list = groups.get(slide.muscleGroup) ?? [];
    list.push(slide);
    groups.set(slide.muscleGroup, list);
  }

  return Array.from(groups.entries())
    .map(([muscleGroup, slides]) => ({
      muscleGroup,
      slides: slides.sort((a, b) => b.sessions - a.sessions || a.name.localeCompare(b.name)),
    }))
    .sort(
      (a, b) =>
        groupRank(a.muscleGroup) - groupRank(b.muscleGroup) ||
        a.muscleGroup.localeCompare(b.muscleGroup)
    );
}

export default function ProgressScreen() {
  const insets = useSafeAreaInsets();
  const [groups, setGroups] = useState<Group[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Reload whenever the page comes into focus, e.g. after finishing a workout.
  useFocusEffect(
    useCallback(() => {
      let active = true;

      loadGroups()
        .then((result) => {
          if (!active) return;
          setGroups(result);
          setError(null);
          setLoaded(true);
        })
        .catch((err) => {
          if (!active) return;
          setError(err instanceof Error ? err.message : 'Something went wrong.');
          setLoaded(true);
        });

      return () => {
        active = false;
      };
    }, [])
  );

  return (
    <Screen style={{ paddingTop: insets.top + Spacing.md, paddingHorizontal: Spacing.lg }}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Text style={styles.title}>PROGRESS</Text>
      </View>

      {!loaded ? (
        <LoadingState />
      ) : error ? (
        <EmptyState label={`Could not load progress: ${error}`} />
      ) : groups.length === 0 ? (
        <EmptyState label="Log the same exercise on a few days and its graph will show up here." />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.xxl, gap: Spacing.md }}>
          <Text style={styles.hint}>
            Each card cycles through that muscle group's exercises. Tap a graph to open it.
          </Text>

          {groups.map((group, index) => (
            <GroupCard key={group.muscleGroup} group={group} order={index} />
          ))}
        </ScrollView>
      )}
    </Screen>
  );
}

function GroupCard({ group, order }: { group: Group; order: number }) {
  const { slides } = group;
  const count = slides.length;

  const [index, setIndex] = useState(0);
  const [chartWidth, setChartWidth] = useState(0);
  const [fade] = useState(() => new Animated.Value(1));

  // Cycle this group's graphs while the page is visible. The interval differs slightly per
  // card so the cards don't all switch at the same instant.
  useFocusEffect(
    useCallback(() => {
      if (count < 2) return;

      const timer = setInterval(() => {
        Animated.timing(fade, { toValue: 0, duration: 220, useNativeDriver: true }).start(
          ({ finished }) => {
            if (!finished) return;
            setIndex((current) => (current + 1) % count);
            Animated.timing(fade, { toValue: 1, duration: 320, useNativeDriver: true }).start();
          }
        );
      }, CYCLE_MS + order * 400);

      return () => {
        clearInterval(timer);
        fade.stopAnimation();
        fade.setValue(1);
      };
    }, [count, fade, order])
  );

  const slide = slides[index % count];
  const totalPrs = slides.reduce((sum, s) => sum + s.prs, 0);

  function openExercise() {
    router.push(
      `/exercise-progress?exerciseId=${slide.exerciseId}&name=${encodeURIComponent(
        slide.name
      )}` as Href
    );
  }

  return (
    <Pressable
      onPress={openExercise}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
      <View style={styles.topRow}>
        <View>
          <Text style={styles.groupTitle}>{group.muscleGroup.toUpperCase()}</Text>
          <Text style={styles.groupMeta}>
            {count} {count === 1 ? 'exercise' : 'exercises'} · {totalPrs}{' '}
            {totalPrs === 1 ? 'PR' : 'PRs'}
          </Text>
        </View>
        <Text style={styles.open}>Open ›</Text>
      </View>

      <Animated.View style={{ opacity: fade }}>
        <SlideContent slide={slide} chartWidth={chartWidth} onLayoutWidth={setChartWidth} />

        {slide.bestWeight > 0 && (
          <Text style={styles.recordLine}>
            🏆 Best set {slide.bestWeight} kg × {slide.bestReps}
            {slide.prs > 0 ? ` · ${slide.prs} ${slide.prs === 1 ? 'PR' : 'PRs'}` : ''}
          </Text>
        )}
      </Animated.View>

      {count > 1 && (
        <View style={styles.dots}>
          {slides.map((s, i) => (
            <View
              key={s.exerciseId}
              style={[styles.dot, i === index % count && styles.dotActive]}
            />
          ))}
        </View>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.md },
  back: { color: Colors.text, fontSize: 34, marginRight: Spacing.sm },
  title: { color: Colors.text, fontSize: FontSize.xl, fontWeight: '800' },
  hint: { color: Colors.textMuted, fontSize: FontSize.xs },
  card: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    padding: Spacing.md,
  },
  cardPressed: { opacity: 0.85 },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.md,
  },
  groupTitle: {
    color: Colors.text,
    fontSize: FontSize.lg,
    fontWeight: '800',
    letterSpacing: 1,
  },
  groupMeta: { color: Colors.textSecondary, fontSize: FontSize.xs, marginTop: 2 },
  open: { color: Colors.text, fontSize: FontSize.xs, fontWeight: '700' },
  recordLine: { color: Colors.textSecondary, fontSize: FontSize.xs, marginTop: Spacing.sm },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: Spacing.md,
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.border },
  dotActive: { width: 18, backgroundColor: Colors.text },
});