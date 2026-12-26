import { Href, router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { formatNumber, shortDate } from '@/components/exercise-graph';
import { LineChart } from '@/components/line-chart';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { useBodyWeights } from '@/hooks/use-body-weights';

const CHART_HEIGHT = 90;

// Progress tab summary: latest body weight, change over the shown range, small graph.
export function BodyWeightCard() {
  const { entries, loading, reload } = useBodyWeights(30);
  const [width, setWidth] = useState(0);
  const firstFocus = useRef(true);

  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      reload();
    }, [reload])
  );

  const latest = entries[entries.length - 1];
  const first = entries[0];
  const change = latest && first && entries.length > 1 ? latest.weight_kg - first.weight_kg : null;

  return (
    <Pressable
      onPress={() => router.push('/body-weight' as Href)}
      style={({ pressed }) => [styles.card, pressed && styles.pressed]}
      accessibilityRole="button"
      accessibilityLabel="Open body weight log">
      <View style={styles.topRow}>
        <Text style={styles.title}>Body weight</Text>
        <Text style={styles.link}>{latest ? 'Log ›' : '+ Log'}</Text>
      </View>

      {loading ? (
        <View style={{ height: CHART_HEIGHT }} />
      ) : !latest ? (
        <Text style={styles.empty}>Track your weight to see how it changes over time.</Text>
      ) : (
        <>
          <View style={styles.valueRow}>
            <Text style={styles.value}>{formatNumber(latest.weight_kg)} kg</Text>
            {change !== null && (
              <Text style={styles.change}>
                {change > 0 ? '+' : ''}
                {formatNumber(Math.round(change * 10) / 10)} kg since {shortDate(first.log_date)}
              </Text>
            )}
          </View>
          {entries.length > 1 && (
            <View
              style={styles.chart}
              onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))}>
              {width > 0 && (
                <LineChart
                  points={entries.map((e) => ({ key: e.id, value: e.weight_kg }))}
                  width={width}
                  height={CHART_HEIGHT}
                />
              )}
            </View>
          )}
        </>
      )}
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
  pressed: { opacity: 0.85 },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: { color: Colors.text, fontSize: FontSize.lg, fontWeight: '700' },
  link: { color: Colors.textSecondary, fontSize: FontSize.sm, fontWeight: '600' },
  empty: { color: Colors.textMuted, fontSize: FontSize.sm, marginTop: Spacing.sm },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  value: { color: Colors.text, fontSize: FontSize.xxl, fontWeight: '800' },
  change: { color: Colors.textSecondary, fontSize: FontSize.xs },
  chart: { height: CHART_HEIGHT, marginTop: Spacing.sm },
});
