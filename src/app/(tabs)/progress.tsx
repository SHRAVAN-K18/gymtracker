import { Href, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { BodyWeightCard } from '@/components/body-weight-card';
import { ExerciseGraph } from '@/components/exercise-graph';
import { SwipeCarousel } from '@/components/swipe-carousel';
import { EmptyState, Header, LoadingState, Screen } from '@/components/ui';
import { Colors, Fonts, FontSize, Radius, Spacing } from '@/constants/theme';
import { Group, loadGroups } from '@/lib/progress-data';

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
      <Header title="Progress" back={false} />

      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: Spacing.xl, gap: Spacing.md }}>
        <BodyWeightCard />

        <Text style={styles.sectionTitle}>Lifts</Text>
        {!loaded ? (
          <View style={styles.loading}>
            <LoadingState />
          </View>
        ) : error ? (
          <EmptyState label="Couldn’t load your progress. Check your connection and open this tab again." />
        ) : groups.length === 0 ? (
          <Text style={styles.emptyText}>
            Log the same exercise on a few different days to see its graph here.
          </Text>
        ) : (
          groups.map((group) => <GroupCard key={group.muscleGroup} group={group} />)
        )}
      </ScrollView>
    </Screen>
  );
}

function GroupCard({ group }: { group: Group }) {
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
          <Text style={styles.groupTitle}>{group.muscleGroup}</Text>
          <Text style={styles.groupMeta}>
            {count} {count === 1 ? 'exercise' : 'exercises'} · {totalPrs}{' '}
            {totalPrs === 1 ? 'PR' : 'PRs'}
          </Text>
        </View>
        <Text style={styles.open}>See all</Text>
      </Pressable>

      <SwipeCarousel
        count={count}
        onPressItem={openExercise}
        renderItem={(i, width) => {
          const slide = slides[i];
          return (
            <View>
              <ExerciseGraph slide={slide} chartWidth={width} showMuscle={false} />
              {slide.bestWeight > 0 && (
                <Text style={styles.recordLine}>
                  Best set {slide.bestWeight} kg × {slide.bestReps}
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
  loading: { height: 160 },
  sectionTitle: { color: Colors.text, fontFamily: Fonts.heading, fontSize: FontSize.xl, marginTop: Spacing.sm },
  emptyText: { color: Colors.textMuted, fontSize: FontSize.sm, lineHeight: 20 },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    marginBottom: Spacing.md,
  },
  groupTitle: { color: Colors.text, fontFamily: Fonts.heading, fontSize: FontSize.xxl, letterSpacing: -0.5 },
  groupMeta: { color: Colors.textSecondary, fontSize: FontSize.xs, marginTop: 2 },
  open: { color: Colors.link, fontFamily: Fonts.heading, fontSize: 16, },
  recordLine: { color: Colors.textSecondary, fontSize: FontSize.xs, marginTop: Spacing.sm },
});