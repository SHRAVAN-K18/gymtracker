import { Href, router, useFocusEffect, useLocalSearchParams } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { SlideContent } from '@/components/progress-carousel';
import { EmptyState, LoadingState, Screen } from '@/components/ui';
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

  const totalPrs = slides.reduce((sum, s) => sum + s.prs, 0);

  return (
    <Screen style={{ paddingTop: insets.top + Spacing.md, paddingHorizontal: Spacing.lg }}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <View style={styles.headerText}>
          <Text style={styles.title}>{String(group ?? '').toUpperCase()}</Text>
          {loaded && slides.length > 0 && (
            <Text style={styles.meta}>
              {slides.length} {slides.length === 1 ? 'exercise' : 'exercises'} · {totalPrs}{' '}
              {totalPrs === 1 ? 'PR' : 'PRs'}
            </Text>
          )}
        </View>
      </View>

      {!loaded ? (
        <LoadingState />
      ) : error ? (
        <EmptyState label={`Could not load progress: ${error}`} />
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
      <SlideContent
        slide={slide}
        chartWidth={chartWidth}
        onLayoutWidth={setChartWidth}
        showMuscle={false}
      />
      <View style={styles.footerRow}>
        {slide.bestWeight > 0 ? (
          <Text style={styles.recordLine}>
            🏆 Best set {slide.bestWeight} kg × {slide.bestReps}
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
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.md },
  back: { color: Colors.text, fontSize: 34, marginRight: Spacing.sm },
  headerText: { flex: 1 },
  title: { color: Colors.text, fontSize: FontSize.xl, fontWeight: '800' },
  meta: { color: Colors.textSecondary, fontSize: FontSize.xs, marginTop: 2 },
  card: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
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
  open: { color: Colors.text, fontSize: FontSize.xs, fontWeight: '700' },
});