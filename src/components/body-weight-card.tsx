import { Href, router, useFocusEffect } from 'expo-router';
import { useCallback, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/components/text';

import { formatNumber, shortDate } from '@/components/exercise-graph';
import { LineChart } from '@/components/line-chart';
import { Colors, Fonts, FontSize, Radius, Spacing } from '@/constants/theme';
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
        <Text style={styles.link}>Log</Text>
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
    borderRadius: Radius.lg,
    padding: Spacing.lg,
  },
  pressed: { opacity: 0.85 },
  topRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  title: { color: Colors.text, fontFamily: Fonts.heading, fontSize: FontSize.xl },
  link: { color: Colors.link, fontFamily: Fonts.heading, fontSize: 16, },
  empty: { color: Colors.textMuted, fontSize: FontSize.sm, marginTop: Spacing.sm },
  valueRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    gap: Spacing.sm,
    marginTop: Spacing.sm,
  },
  value: { color: Colors.text, fontFamily: Fonts.number, fontSize: 56, letterSpacing: -2, fontVariant: ['tabular-nums'] },
  change: { color: Colors.textSecondary, fontSize: FontSize.xs },
  chart: { height: CHART_HEIGHT, marginTop: Spacing.sm },
});
