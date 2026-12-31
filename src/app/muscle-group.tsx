import { Href, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ExerciseGraph } from '@/components/exercise-graph';
import { EmptyState, Header, LoadingState, Screen } from '@/components/ui';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { loadGroups, Slide } from '@/lib/progress-data';

export default function MuscleGroupScreen() {
  const insets = useSafeAreaInsets();
  const { group } = useLocalSearchParams<{ group: string }>();

  const [slides, setSlides] = useState<Slide[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      loadGroups()
        .then((groups) => {
          if (!active) return;
          setSlides(groups.find((g) => g.muscleGroup === group)?.slides ?? []);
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
    }, [group])
  );

  return (
    <Screen style={{ paddingTop: insets.top + Spacing.md, paddingHorizontal: Spacing.lg }}>
      <Header title={String(group ?? '')} />

      {!loaded ? (
        <LoadingState />
      ) : error ? (
        <EmptyState label="Couldn’t load these graphs. Check your connection and try again." />
      ) : slides.length === 0 ? (
        <EmptyState label="No graphs for this muscle group yet." />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.xxl, gap: Spacing.md }}>
          {slides.map((slide) => (
            <ExerciseGraphCard key={slide.exerciseId} slide={slide} />
          ))}
        </ScrollView>
      )}
    </Screen>
  );
}

function ExerciseGraphCard({ slide }: { slide: Slide }) {
  const [chartWidth, setChartWidth] = useState(0);

  function open() {
    router.push(
      `/exercise-progress?exerciseId=${slide.exerciseId}&name=${encodeURIComponent(
        slide.name
      )}` as Href
    );
  }

  return (
    <Pressable
      onPress={open}
      style={({ pressed }) => [styles.card, pressed && styles.cardPressed]}>
      <ExerciseGraph
        slide={slide}
        chartWidth={chartWidth}
        onLayoutWidth={setChartWidth}
        showMuscle={false}
      />
      <View style={styles.footerRow}>
        {slide.bestWeight > 0 ? (
          <Text style={styles.recordLine}>
            Best set {slide.bestWeight} kg × {slide.bestReps}
            {slide.prs > 0 ? ` · ${slide.prs} ${slide.prs === 1 ? 'PR' : 'PRs'}` : ''}
          </Text>
        ) : (
          <View />
        )}
        <Text style={styles.open}>Details ›</Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: Spacing.md,
  },
  cardPressed: { opacity: 0.85 },
  footerRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: Spacing.sm,
  },
  recordLine: { color: Colors.textSecondary, fontSize: FontSize.xs },
  open: { color: Colors.textSecondary, fontSize: FontSize.xs, fontWeight: '600' },
});