import { Href, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { SwipeCarousel } from '@/components/swipe-carousel';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { loadGroups, Point, Slide } from '@/lib/progress-data';

const MAX_SLIDES = 5; // exercises cycled on the home card
const CHART_HEIGHT = 140;
const noop = () => {};

// Home card: the 8 most recently trained exercises, then the ones with the most sessions.
async function loadHomeSlides(): Promise<Slide[]> {
  const groups = await loadGroups();
  const lastDate = (s: Slide) => s.points[s.points.length - 1].session_date;

  return groups
    .flatMap((g) => g.slides)
    .sort((a, b) => (lastDate(a) < lastDate(b) ? 1 : -1))
    .slice(0, 8)
    .sort((a, b) => b.points.length - a.points.length)
    .slice(0, MAX_SLIDES);
}

export function ProgressCarousel() {
  const [slides, setSlides] = useState<Slide[]>([]);
  const [loaded, setLoaded] = useState(false);

  // Reload whenever the home screen comes into focus (e.g. after finishing a workout).
  useFocusEffect(
    useCallback(() => {
      let active = true;
      loadHomeSlides()
        .then((result) => {
          if (!active) return;
          setSlides(result);
          setLoaded(true);
        })
        .catch(() => {
          if (!active) return;
          setSlides([]);
          setLoaded(true);
        });
      return () => {
        active = false;
      };
    }, [])
  );

  const openProgress = () => router.push('/progress' as Href);

  return (
    <View style={styles.card}>
      <Pressable style={styles.topRow} onPress={openProgress}>
        <Text style={styles.eyebrow}>PROGRESS & RECORDS</Text>
        <Text style={styles.viewAll}>View all ›</Text>
      </Pressable>

      {!loaded ? (
        <View style={styles.placeholder}>
          <Text style={styles.placeholderText}>Loading your progress…</Text>
        </View>
      ) : slides.length === 0 ? (
        <Pressable style={styles.placeholder} onPress={openProgress}>
          <Text style={styles.placeholderTitle}>Your strength graph lives here</Text>
          <Text style={styles.placeholderText}>
            Log the same exercise on a few different days and its graph will appear.
          </Text>
        </Pressable>
      ) : (
        <SwipeCarousel
          count={slides.length}
          onPressItem={openProgress}
          renderItem={(i, width) => (
            <SlideContent slide={slides[i]} chartWidth={width} onLayoutWidth={noop} />
          )}
        />
      )}
    </View>
  );
}

export function SlideContent({
  slide,
  chartWidth,
  onLayoutWidth,
  showMuscle = true,
}: {
  slide: Slide;
  chartWidth: number;
  onLayoutWidth: (width: number) => void;
  showMuscle?: boolean;
}) {
  const { points } = slide;
  const first = points[0];
  const last = points[points.length - 1];
  const change = first.est_1rm > 0 ? ((last.est_1rm - first.est_1rm) / first.est_1rm) * 100 : null;
  const showChange = change !== null && points.length > 1;

  return (
    <View>
      <View style={styles.titleRow}>
        <View style={styles.titleText}>
          <Text style={styles.exerciseName} numberOfLines={1}>
            {slide.name}
          </Text>
          {showMuscle && <Text style={styles.muscle}>{slide.muscleGroup}</Text>}
        </View>

        <View style={styles.valueBlock}>
          <Text style={styles.value}>{formatNumber(last.est_1rm)} kg</Text>
          {showChange ? (
            <Text style={[styles.change, change < 0 && styles.changeDown]}>
              {change >= 0 ? '▲' : '▼'} {Math.abs(change).toFixed(1)}%
            </Text>
          ) : (
            <Text style={styles.changeMuted}>Est. 1RM</Text>
          )}
        </View>
      </View>

      <View
        style={styles.chartArea}
        onLayout={(event) => onLayoutWidth(event.nativeEvent.layout.width)}>
        {chartWidth > 0 && <LineChart points={points} width={chartWidth} height={CHART_HEIGHT} />}
      </View>

      <View style={styles.axisRow}>
        <Text style={styles.axisText}>{shortDate(first.session_date)}</Text>
        <Text style={styles.axisText}>
          {points.length} {points.length === 1 ? 'session' : 'sessions'} · est. 1RM
        </Text>
        <Text style={styles.axisText}>{shortDate(last.session_date)}</Text>
      </View>
    </View>
  );
}

function LineChart({ points, width, height }: { points: Point[]; width: number; height: number }) {
  const padX = 10;
  const padTop = 12;
  const padBottom = 12;

  const values = points.map((p) => p.est_1rm);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;

  // Pad the scale so small gains are visible and a flat line sits in the middle.
  const low = span === 0 ? min - 1 : min - span * 0.25;
  const high = span === 0 ? max + 1 : max + span * 0.2;

  const xAt = (i: number) =>
    points.length === 1 ? width / 2 : padX + (i * (width - padX * 2)) / (points.length - 1);
  const yAt = (value: number) =>
    padTop + (1 - (value - low) / (high - low)) * (height - padTop - padBottom);

  const coords = points.map((p, i) => ({ x: xAt(i), y: yAt(p.est_1rm), point: p }));

  return (
    <View style={{ width, height }}>
      {[0.25, 0.5, 0.75].map((fraction) => (
        <View key={fraction} style={[styles.gridLine, { top: height * fraction }]} />
      ))}

      {coords.slice(0, -1).map((from, i) => {
        const to = coords[i + 1];
        const dx = to.x - from.x;
        const dy = to.y - from.y;
        const length = Math.sqrt(dx * dx + dy * dy);
        const angle = (Math.atan2(dy, dx) * 180) / Math.PI;

        return (
          <View
            key={`seg-${from.point.sid}`}
            style={[
              styles.segment,
              {
                width: length,
                left: (from.x + to.x) / 2 - length / 2,
                top: (from.y + to.y) / 2 - 1,
                transform: [{ rotate: `${angle}deg` }],
              },
            ]}
          />
        );
      })}

      {coords.map(({ x, y, point }, i) => {
        const isLast = i === coords.length - 1;
        const size = isLast ? 12 : point.is_pr ? 9 : 6;

        return (
          <View
            key={`dot-${point.sid}`}
            style={[
              styles.chartDot,
              {
                width: size,
                height: size,
                borderRadius: size / 2,
                left: x - size / 2,
                top: y - size / 2,
              },
              point.is_pr && styles.chartDotPr,
              isLast && styles.chartDotLast,
            ]}
          />
        );
      })}
    </View>
  );
}

function formatNumber(n: number) {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function shortDate(dateStr: string) {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    marginTop: Spacing.lg,
  },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: Spacing.md,
  },
  eyebrow: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    fontWeight: '700',
    letterSpacing: 1,
  },
  viewAll: { color: Colors.text, fontSize: FontSize.xs, fontWeight: '700' },
  placeholder: {
    height: CHART_HEIGHT + 70,
    justifyContent: 'center',
    alignItems: 'center',
    gap: Spacing.xs,
    paddingHorizontal: Spacing.md,
  },
  placeholderTitle: {
    color: Colors.text,
    fontSize: FontSize.md,
    fontWeight: '700',
    textAlign: 'center',
  },
  placeholderText: { color: Colors.textMuted, fontSize: FontSize.sm, textAlign: 'center' },
  titleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.sm },
  titleText: { flex: 1, paddingRight: Spacing.sm },
  exerciseName: { color: Colors.text, fontSize: FontSize.xl, fontWeight: '800' },
  muscle: { color: Colors.textSecondary, fontSize: FontSize.xs, marginTop: 2 },
  valueBlock: { alignItems: 'flex-end' },
  value: { color: Colors.text, fontSize: FontSize.xl, fontWeight: '800' },
  change: { color: Colors.success, fontSize: FontSize.xs, fontWeight: '700', marginTop: 2 },
  changeDown: { color: Colors.danger },
  changeMuted: { color: Colors.textMuted, fontSize: FontSize.xs, marginTop: 2 },
  chartArea: { height: CHART_HEIGHT, width: '100%' },
  gridLine: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: 1,
    backgroundColor: Colors.border,
  },
  segment: {
    position: 'absolute',
    height: 2,
    borderRadius: 1,
    backgroundColor: Colors.text,
  },
  chartDot: { position: 'absolute', backgroundColor: Colors.textSecondary },
  chartDotPr: { backgroundColor: Colors.success },
  chartDotLast: {
    backgroundColor: Colors.text,
    borderWidth: 2,
    borderColor: Colors.surface,
  },
  axisRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: Spacing.sm },
  axisText: { color: Colors.textMuted, fontSize: 10 },
});