import { StyleSheet, View } from 'react-native';

// Tab bar icons built from plain Views, so no icon font or native package is needed.
// Each one is drawn inside a 22x22 box.

type IconProps = { color: string };

const SIZE = 22;
const STROKE = 2;

export function HomeIcon({ color }: IconProps) {
  // A dumbbell: two plates on each end of a bar. Home is where you start a workout.
  return (
    <View style={[styles.box, styles.dumbbell]}>
      <View style={[styles.plateOuter, { backgroundColor: color }]} />
      <View style={[styles.plateInner, { backgroundColor: color }]} />
      <View style={[styles.handle, { backgroundColor: color }]} />
      <View style={[styles.plateInner, { backgroundColor: color }]} />
      <View style={[styles.plateOuter, { backgroundColor: color }]} />
    </View>
  );
}

export function HistoryIcon({ color }: IconProps) {
  // Clock face with two hands.
  return (
    <View style={styles.box}>
      <View style={[styles.ring, { borderColor: color }]} />
      <View style={[styles.hand, styles.handHour, { backgroundColor: color }]} />
      <View style={[styles.hand, styles.handMinute, { backgroundColor: color }]} />
    </View>
  );
}

export function ProgressIcon({ color }: IconProps) {
  // Three rising bars.
  return (
    <View style={[styles.box, styles.bars]}>
      {[8, 13, 19].map((height) => (
        <View key={height} style={[styles.bar, { height, backgroundColor: color }]} />
      ))}
    </View>
  );
}

export function ProfileIcon({ color }: IconProps) {
  // Head and shoulders.
  return (
    <View style={[styles.box, styles.person]}>
      <View style={[styles.head, { borderColor: color }]} />
      <View style={[styles.shoulders, { borderColor: color }]} />
    </View>
  );
}

const styles = StyleSheet.create({
  box: { width: SIZE, height: SIZE },
  dumbbell: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 1,
  },
  plateOuter: { width: 3, height: 10, borderRadius: 1 },
  plateInner: { width: 3, height: 16, borderRadius: 1 },
  handle: { width: 6, height: STROKE },
  ring: {
    position: 'absolute',
    top: 1,
    left: 1,
    width: SIZE - 2,
    height: SIZE - 2,
    borderRadius: (SIZE - 2) / 2,
    borderWidth: STROKE,
  },
  hand: {
    position: 'absolute',
    width: STROKE,
    borderRadius: 1,
    left: SIZE / 2 - STROKE / 2,
  },
  // Minute hand points straight up from the centre.
  handMinute: { height: 7, top: SIZE / 2 - 7 },
  // Hour hand points right from the centre.
  handHour: {
    width: 5,
    height: STROKE,
    top: SIZE / 2 - STROKE / 2,
    left: SIZE / 2 - STROKE / 2,
  },
  bars: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    paddingHorizontal: 2,
    paddingBottom: 1,
  },
  bar: { width: 4, borderRadius: 1.5 },
  person: { alignItems: 'center' },
  head: {
    width: 9,
    height: 9,
    borderRadius: 4.5,
    borderWidth: STROKE,
    marginTop: 1,
  },
  shoulders: {
    width: 18,
    height: 9,
    borderTopLeftRadius: 9,
    borderTopRightRadius: 9,
    borderWidth: STROKE,
    borderBottomWidth: 0,
    marginTop: 2,
  },
});
