import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Card, EmptyState, LoadingState, Screen } from '@/components/ui';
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
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Text style={styles.title} numberOfLines={1}>
          {name}
        </Text>
      </View>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <EmptyState label={`Could not load progress: ${error}`} />
      ) : points.length === 0 || !stats ? (
        <EmptyState label="No sets logged for this exercise yet." />
      ) : (
        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.xxl, gap: Spacing.md }}>
          <View style={styles.statsRow}>
            <Card style={styles.statCard}>
              <Text style={styles.statValue}>{formatNumber(stats.best)}</Text>
              <Text style={styles.statLabel}>Best est. 1RM (kg)</Text>
            </Card>
            <Card style={styles.statCard}>
              <Text style={styles.statValue}>{stats.sessions}</Text>
              <Text style={styles.statLabel}>Sessions</Text>
            </Card>
            <Card style={styles.statCard}>
              <Text style={styles.statValue}>{stats.prs}</Text>
              <Text style={styles.statLabel}>PRs</Text>
            </Card>
          </View>

          {stats.change !== null && stats.sessions > 1 && (
            <Text style={styles.change}>
              {stats.change >= 0 ? '▲' : '▼'} {Math.abs(stats.change).toFixed(1)}% est. 1RM since your
              first session
            </Text>
          )}

          <View style={styles.chips}>
            {METRICS.map((m) => (
              <Pressable
                key={m.key}
                onPress={() => setMetric(m.key)}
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
              {recent.length === 1 ? 'session' : 'sessions'}
            </Text>
            <BarChart points={recent} metric={metric} />
            <Text style={styles.legend}>Green bars are personal records.</Text>
          </Card>

          <Text style={styles.sectionTitle}>Session history</Text>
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
                {p.is_pr && <Text style={styles.prBadge}>🏆 PR</Text>}
              </View>
            </View>
          ))}

          <Text style={styles.footnote}>
            Est. 1RM uses the Epley formula: weight × (1 + reps ÷ 30). It is most accurate for sets of
            12 reps or fewer. Your first session is the baseline and is never counted as a PR.
          </Text>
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
              <Text style={styles.barValue}>{formatNumber(p[metric])}</Text>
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
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.md },
  back: { color: Colors.text, fontSize: 34, marginRight: Spacing.sm },
  title: { flex: 1, color: Colors.text, fontSize: FontSize.xl, fontWeight: '800' },
  statsRow: { flexDirection: 'row', gap: Spacing.sm },
  statCard: { flex: 1, alignItems: 'center', paddingHorizontal: Spacing.sm },
  statValue: { color: Colors.text, fontSize: FontSize.xl, fontWeight: '800' },
  statLabel: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    marginTop: Spacing.xs,
    textAlign: 'center',
  },
  change: { color: Colors.success, fontSize: FontSize.sm, fontWeight: '600' },
  chips: { flexDirection: 'row', gap: Spacing.sm },
  chip: {
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.pill,
    paddingHorizontal: 14,
    paddingVertical: 8,
  },
  chipActive: { backgroundColor: Colors.accent, borderColor: Colors.accent },
  chipText: { color: Colors.textSecondary, fontSize: FontSize.sm },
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
  barValue: { color: Colors.text, fontSize: 9, marginBottom: 3 },
  bar: { width: '65%', backgroundColor: Colors.textSecondary, borderRadius: 4 },
  barPr: { backgroundColor: Colors.success },
  barDate: { color: Colors.textMuted, fontSize: 9, marginTop: 2 },
  legend: { color: Colors.textMuted, fontSize: FontSize.xs, marginTop: Spacing.md },
  sectionTitle: {
    color: Colors.text,
    fontSize: FontSize.lg,
    fontWeight: '700',
    marginTop: Spacing.sm,
  },
  row: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: Spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowText: { flex: 1 },
  rowDate: { color: Colors.text, fontSize: FontSize.md, fontWeight: '600' },
  rowDetail: { color: Colors.textSecondary, fontSize: FontSize.xs, marginTop: 2 },
  rowRight: { alignItems: 'flex-end' },
  rowValue: { color: Colors.text, fontSize: FontSize.md, fontWeight: '700' },
  prBadge: { color: Colors.success, fontSize: FontSize.xs, fontWeight: '700', marginTop: 2 },
  footnote: { color: Colors.textMuted, fontSize: FontSize.xs, lineHeight: 18 },
});