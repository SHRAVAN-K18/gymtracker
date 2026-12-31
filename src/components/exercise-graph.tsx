import { StyleSheet, Text, View } from 'react-native';

import { LineChart } from '@/components/line-chart';
import { Colors, FontSize, Spacing } from '@/constants/theme';
import { Slide } from '@/lib/progress-data';

const CHART_HEIGHT = 140;

// Name, current est. 1RM, change since the first session, and the graph.
export function ExerciseGraph({
  slide,
  chartWidth,
  onLayoutWidth,
  showMuscle = true,
}: {
  slide: Slide;
  chartWidth: number;
  onLayoutWidth?: (width: number) => void;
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
          <Text style={styles.changeMuted}>
            est. 1RM
            {showChange && (
              <Text style={[styles.change, change < 0 && styles.changeDown]}>
                {'  '}
                {change >= 0 ? '▲' : '▼'} {Math.abs(change).toFixed(1)}%
              </Text>
            )}
          </Text>
        </View>
      </View>

      <View
        style={styles.chartArea}
        onLayout={(event) => onLayoutWidth?.(event.nativeEvent.layout.width)}>
        {chartWidth > 0 && (
          <LineChart
            points={points.map((p) => ({ key: p.sid, value: p.est_1rm, highlight: p.is_pr }))}
            width={chartWidth}
            height={CHART_HEIGHT}
          />
        )}
      </View>

      <View style={styles.axisRow}>
        <Text style={styles.axisText}>{shortDate(first.session_date)}</Text>
        <Text style={styles.axisText}>
          {points.length} {points.length === 1 ? 'session' : 'sessions'}
        </Text>
        <Text style={styles.axisText}>{shortDate(last.session_date)}</Text>
      </View>
    </View>
  );
}

export function formatNumber(n: number) {
  if (n >= 1000) return `${(n / 1000).toFixed(1)}k`;
  return Number.isInteger(n) ? String(n) : n.toFixed(1);
}

export function shortDate(dateStr: string) {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
}

const styles = StyleSheet.create({
  titleRow: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.sm },
  titleText: { flex: 1, paddingRight: Spacing.sm },
  exerciseName: { color: Colors.text, fontSize: FontSize.xl, fontWeight: '800' },
  muscle: { color: Colors.textSecondary, fontSize: FontSize.xs, marginTop: 2 },
  valueBlock: { alignItems: 'flex-end' },
  value: { color: Colors.text, fontSize: FontSize.xl, fontWeight: '800' },
  change: { color: Colors.success, fontWeight: '700' },
  changeDown: { color: Colors.danger },
  changeMuted: { color: Colors.textMuted, fontSize: FontSize.xs, marginTop: 2 },
  chartArea: { height: CHART_HEIGHT, width: '100%' },
  axisRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: Spacing.sm },
  axisText: { color: Colors.textMuted, fontSize: 11 },
});
