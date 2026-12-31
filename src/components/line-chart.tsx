import { StyleSheet, View } from 'react-native';

import { Colors } from '@/constants/theme';

export type ChartPoint = {
  key: string | number;
  value: number;
  // Drawn green, e.g. a personal record.
  highlight?: boolean;
};

// Line graph drawn with plain Views, so it needs no chart library.
export function LineChart({
  points,
  width,
  height,
}: {
  points: ChartPoint[];
  width: number;
  height: number;
}) {
  const padX = 10;
  const padTop = 12;
  const padBottom = 12;

  const values = points.map((p) => p.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min;

  // Pad the scale so small changes are visible and a flat line sits in the middle.
  const low = span === 0 ? min - 1 : min - span * 0.25;
  const high = span === 0 ? max + 1 : max + span * 0.2;

  const xAt = (i: number) =>
    points.length === 1 ? width / 2 : padX + (i * (width - padX * 2)) / (points.length - 1);
  const yAt = (value: number) =>
    padTop + (1 - (value - low) / (high - low)) * (height - padTop - padBottom);

  const coords = points.map((p, i) => ({ x: xAt(i), y: yAt(p.value), point: p }));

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
            key={`seg-${from.point.key}`}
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
        const size = isLast ? 12 : point.highlight ? 9 : 6;

        return (
          <View
            key={`dot-${point.key}`}
            style={[
              styles.dot,
              {
                width: size,
                height: size,
                borderRadius: size / 2,
                left: x - size / 2,
                top: y - size / 2,
              },
              point.highlight && styles.dotHighlight,
              isLast && styles.dotLast,
            ]}
          />
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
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
    backgroundColor: Colors.accent,
  },
  dot: { position: 'absolute', backgroundColor: Colors.textSecondary },
  dotHighlight: { backgroundColor: Colors.success },
  dotLast: {
    backgroundColor: Colors.accent,
    borderWidth: 2,
    borderColor: Colors.surface,
  },
});
