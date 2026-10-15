import { Href, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SlideContent } from '@/components/progress-carousel';
import { SwipeCarousel } from '@/components/swipe-carousel';
import { EmptyState, LoadingState, Screen } from '@/components/ui';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { Group, loadGroups } from '@/lib/progress-data';

const noop = () => {};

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
            Swipe a graph for the next exercise. Tap a graph to open it, or tap a muscle group to
            see all its exercises.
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
  const totalPrs = slides.reduce((sum, s) => sum + s.prs, 0);

  function openGroup() {
    router.push(`/muscle-group?group=${encodeURIComponent(group.muscleGroup)}` as Href);
  }

  function openExercise(index: number) {
    const slide = slides[index];
    router.push(
      `/exercise-progress?exerciseId=${slide.exerciseId}&name=${encodeURIComponent(
        slide.name
      )}` as Href
    );
  }

  return (
    <View style={styles.card}>
      <Pressable style={styles.topRow} onPress={openGroup}>
        <View>
          <Text style={styles.groupTitle}>{group.muscleGroup.toUpperCase()}</Text>
          <Text style={styles.groupMeta}>
            {count} {count === 1 ? 'exercise' : 'exercises'} · {totalPrs}{' '}
            {totalPrs === 1 ? 'PR' : 'PRs'}
          </Text>
        </View>
        <Text style={styles.open}>All exercises ›</Text>
      </Pressable>

      <SwipeCarousel
        count={count}
        // Slightly different timing per card so they don't all switch at the same instant.
        intervalMs={4500 + order * 400}
        onPressItem={openExercise}
        renderItem={(i, width) => {
          const slide = slides[i];
          return (
            <View>
              <SlideContent
                slide={slide}
                chartWidth={width}
                onLayoutWidth={noop}
                showMuscle={false}
              />
              {slide.bestWeight > 0 && (
                <Text style={styles.recordLine}>
                  🏆 Best set {slide.bestWeight} kg × {slide.bestReps}
                  {slide.prs > 0 ? ` · ${slide.prs} ${slide.prs === 1 ? 'PR' : 'PRs'}` : ''}
                </Text>
              )}
            </View>
          );
        }}
      />
    </View>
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
});