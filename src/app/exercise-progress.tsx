import { useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Card, EmptyState, Header, LoadingState, Screen } from '@/components/ui';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';

type Point = {
  session_date: string;
  sid: number;
  best_weight: number;
  best_reps: number;
  est_1rm: number;
  volume: number;
  total_sets: number;
  is_pr: boolean;
};

type Metric = 'est_1rm' | 'volume' | 'best_weight';

const METRICS: { key: Metric; label: string; unit: string }[] = [
  { key: 'est_1rm', label: 'Est. 1RM', unit: 'kg' },
  { key: 'volume', label: 'Volume', unit: 'kg' },
  { key: 'best_weight', label: 'Top weight', unit: 'kg' },
];

export default function ExerciseProgressScreen() {
  const insets = useSafeAreaInsets();
  const { exerciseId, name } = useLocalSearchParams<{ exerciseId: string; name: string }>();

  const [points, setPoints] = useState<Point[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [metric, setMetric] = useState<Metric>('est_1rm');

  useEffect(() => {
    let active = true;

    (async () => {
      const { data, error: rpcError } = await supabase.rpc('exercise_progress', {
        p_exercise_id: Number(exerciseId),
      });
      if (!active) return;

      if (rpcError) {
        setError(rpcError.message);
      } else {
        setPoints(
          ((data ?? []) as Point[]).map((p) => ({
            ...p,
            sid: Number(p.sid),
            best_weight: Number(p.best_weight),
            best_reps: Number(p.best_reps),
            est_1rm: Number(p.est_1rm),
            volume: Number(p.volume),
            total_sets: Number(p.total_sets),
          }))
        );
      }
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [exerciseId]);

  const stats = useMemo(() => {
    if (points.length === 0) return null;
    const first = points[0].est_1rm;
    const last = points[points.length - 1].est_1rm;
    return {
      best: Math.max(...points.map((p) => p.est_1rm)),
      sessions: points.length,
      prs: points.filter((p) => p.is_pr).length,
      change: first > 0 ? ((last - first) / first) * 100 : null,
    };
  }, [points]);

  const activeMetric = METRICS.find((m) => m.key === metric)!;
  const recent = points.slice(-10);

  return (
    <Screen style={{ paddingTop: insets.top + Spacing.md, paddingHorizontal: Spacing.lg }}>
      <Header title={name ?? ''} />

      {loading ? (
        <LoadingState />
      ) : error ? (
        <EmptyState label="Couldn’t load this exercise. Check your connection and try again." />
      ) : points.length === 0 || !stats ? (
        <EmptyState label="No sets logged for this exercise yet." />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.xxl, gap: Spacing.md }}>
          {/* The one number that matters most, then the rest as a plain line. */}
          <View>
            <Text style={styles.bestValue}>{formatNumber(stats.best)} kg</Text>
            <Text style={styles.bestLabel}>Best estimated 1-rep max</Text>
            <Text style={styles.bestMeta}>
              {stats.sessions} {stats.sessions === 1 ? 'session' : 'sessions'} · {stats.prs}{' '}
              {stats.prs === 1 ? 'PR' : 'PRs'}
              {stats.change !== null && stats.sessions > 1 && (
                <Text style={[styles.change, stats.change < 0 && styles.changeDown]}>
                  {'  '}
                  {stats.change >= 0 ? '▲' : '▼'} {Math.abs(stats.change).toFixed(1)}% since first
                  session
                </Text>
              )}
            </Text>
          </View>

          <View style={styles.chips}>

            {METRICS.map((m) => (
              <Pressable
                key={m.key}
                onPress={() => setMetric(m.key)}
                accessibilityRole="radio"
                accessibilityState={{ selected: metric === m.key }}
                style={[styles.chip, metric === m.key && styles.chipActive]}>
                <Text style={[styles.chipText, metric === m.key && styles.chipTextActive]}>
                  {m.label}
                </Text>
              </Pressable>
            ))}
          </View>

          <Card>
            <Text style={styles.chartTitle}>
              {activeMetric.label} ({activeMetric.unit}) · last {recent.length}{' '}
              {recent.length === 1 ? 'session' : 'sessions'} · gold = PR
            </Text>
            <BarChart points={recent} metric={metric} />
          </Card>

          <Text style={styles.sectionTitle}>Sessions</Text>
          {[...points].reverse().map((p) => (
            <View key={p.sid} style={styles.row}>
              <View style={styles.rowText}>
                <Text style={styles.rowDate}>{formatDate(p.session_date)}</Text>
                <Text style={styles.rowDetail}>
                  Top set {p.best_weight} kg × {p.best_reps} · {p.total_sets}{' '}
                  {p.total_sets === 1 ? 'set' : 'sets'}
                </Text>
              </View>
              <View style={styles.rowRight}>
                <Text style={styles.rowValue}>{formatNumber(p.est_1rm)} kg</Text>
                {p.is_pr && <Text style={styles.prBadge}>PR</Text>}
              </View>
            </View>
          ))}

          <Text style={styles.footnote}>Est. 1RM = weight × (1 + reps ÷ 30)</Text>
        </ScrollView>
      )}
    </Screen>
  );
}

function BarChart({ points, metric }: { points: Point[]; metric: Metric }) {
  const values = points.map((p) => p[metric]);
  const max = Math.max(...values);
  const min = Math.min(...values);
  const span = max - min;
  // Start the scale below the lowest value so small gains are visible.
  const low = span === 0 ? 0 : Math.max(0, min - span * 0.5);
  const range = max - low || 1;

  return (
    <View style={styles.chart}>
      {points.map((p) => {
        const ratio = (p[metric] - low) / range;
        const barHeight = 10 + ratio * 110;
        const date = new Date(p.session_date + 'T00:00:00');

        return (
          <View key={p.sid} style={styles.barColumn}>
            <View style={styles.barArea}>
              <Text style={styles.barValue} numberOfLines={1}>
                {formatNumber(Math.round(p[metric]))}
              </Text>
              <View style={[styles.bar, { height: barHeight }, p.is_pr && styles.barPr]} />
            </View>
            <Text style={styles.barDate}>{date.getDate()}</Text>
            <Text style={styles.barDate}>
              {date.toLocaleDateString(undefined, { month: 'short' })}
            </Text>
          </View>
        );
      })}
    </View>
  );
}

function formatNumber(n: number) {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

function formatDate(dateStr: string) {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

const styles = StyleSheet.create({
  bestValue: { color: Colors.text, fontSize: 84, lineHeight: 88, letterSpacing: -3.4, fontWeight: '700' },
  bestLabel: { color: Colors.textSecondary, fontSize: FontSize.sm, marginTop: 2 },
  bestMeta: { color: Colors.textSecondary, fontSize: FontSize.sm, marginTop: Spacing.sm },
  change: { color: Colors.success, fontSize: FontSize.sm, fontWeight: '600' },
  changeDown: { color: Colors.danger },
  chips: { flexDirection: 'row', gap: Spacing.sm },
  chip: {
    minHeight: 40,
    justifyContent: 'center',
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radius.pill,
    paddingHorizontal: 16,
  },
  chipActive: { backgroundColor: Colors.accent },
  chipText: { color: Colors.text, fontSize: FontSize.sm, fontWeight: '600' },
  chipTextActive: { color: Colors.accentText, fontWeight: '700' },
  chartTitle: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    fontWeight: '700',
    marginBottom: Spacing.md,
  },
  chart: { flexDirection: 'row', gap: 4 },
  barColumn: { flex: 1, alignItems: 'center' },
  barArea: { height: 145, justifyContent: 'flex-end', alignItems: 'center', width: '100%' },
  barValue: { color: Colors.text, fontSize: 11, marginBottom: 3 },
  bar: { width: '65%', backgroundColor: Colors.textSecondary, borderRadius: 4 },
  barPr: { backgroundColor: Colors.record },
  barDate: { color: Colors.textMuted, fontSize: 11, marginTop: 2 },
  sectionTitle: {
    color: Colors.text,
    fontSize: FontSize.lg,
    fontWeight: '700',
    marginTop: Spacing.sm,
  },
  row: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowText: { flex: 1 },
  rowDate: { color: Colors.text, fontSize: FontSize.md, fontWeight: '600' },
  rowDetail: { color: Colors.textSecondary, fontSize: FontSize.xs, marginTop: 2 },
  rowRight: { alignItems: 'flex-end' },
  rowValue: { color: Colors.text, fontSize: FontSize.md, fontWeight: '700' },
  prBadge: { color: Colors.record, fontSize: FontSize.xs, fontWeight: '700', marginTop: 2 },
  footnote: { color: Colors.textMuted, fontSize: FontSize.xs, textAlign: 'center' },
});