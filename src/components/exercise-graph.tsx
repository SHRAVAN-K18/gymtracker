import { StyleSheet, View } from 'react-native';
import { Text } from '@/components/text';

import { LineChart } from '@/components/line-chart';
import { Colors, Fonts, FontSize, Spacing } from '@/constants/theme';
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
      <Text style={styles.exerciseName} numberOfLines={1}>
        {slide.name}
      </Text>
      {showMuscle && <Text style={styles.muscle}>{slide.muscleGroup}</Text>}

      <View style={styles.valueRow}>
        <Text style={styles.value} numberOfLines={1} maxFontSizeMultiplier={1.2}>
          {formatNumber(last.est_1rm)}
        </Text>
        <View style={styles.valueNotes}>
          <Text style={styles.changeMuted}>kg est. 1RM</Text>
          {showChange && (
            <Text style={[styles.change, change < 0 && styles.changeDown]}>
              {change === 0
                ? 'No change yet'
                : `${change > 0 ? 'Up' : 'Down'} ${Math.abs(change).toFixed(1)}%`}
            </Text>
          )}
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
  exerciseName: { color: Colors.text, fontSize: FontSize.lg, fontWeight: '600' },
  muscle: { color: Colors.textSecondary, fontSize: FontSize.sm, marginTop: 2 },
  valueRow: { flexDirection: 'row', alignItems: 'flex-end', gap: Spacing.sm + 4, marginBottom: Spacing.sm },
  value: { color: Colors.text, fontFamily: Fonts.number, fontSize: 84, lineHeight: 88, letterSpacing: -3.4 },
  valueNotes: { paddingBottom: 14 },
  change: { color: Colors.text, fontSize: FontSize.md, fontWeight: '700' },
  changeDown: { color: Colors.danger },
  changeMuted: { color: Colors.textSecondary, fontSize: FontSize.sm },
  chartArea: { height: CHART_HEIGHT, width: '100%' },
  axisRow: { flexDirection: 'row', justifyContent: 'space-between', marginTop: Spacing.sm },
  axisText: { color: Colors.textMuted, fontSize: FontSize.xs },
});
