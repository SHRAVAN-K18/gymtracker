import { memo, useEffect, useState } from 'react';
import { AccessibilityInfo, Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';

// Quiet night-sky backdrop: faint stars, a few twinkling, and an occasional
// shooting star. White at low opacity so it never competes with content.
// All animation runs on the native driver, and nothing here takes touches.

const STAR_COUNT = 48;
const TWINKLE_COUNT = 12;
const SHOOTING_STARS = 2;

const rand = (min: number, max: number) => min + Math.random() * (max - min);

// Same star layout on every screen, so the sky stays put when you navigate.
function seeded(seed: number) {
  let t = seed;
  return () => {
    t = (t + 0x6d2b79f5) | 0;
    let r = Math.imul(t ^ (t >>> 15), 1 | t);
    r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r;
    return ((r ^ (r >>> 14)) >>> 0) / 4294967296;
  };
}

const STARS = (() => {
  const next = seeded(7);
  return Array.from({ length: STAR_COUNT }, (_, i) => ({
    key: i,
    x: next(),
    y: next(),
    size: next() < 0.8 ? 1.5 : 2.5,
    opacity: 0.12 + next() * 0.26,
    twinkle: i < TWINKLE_COUNT,
  }));
})();

function useReduceMotion() {
  const [reduce, setReduce] = useState(false);
  useEffect(() => {
    AccessibilityInfo.isReduceMotionEnabled().then(setReduce);
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setReduce);
    return () => sub.remove();
  }, []);
  return reduce;
}

export const StarField = memo(function StarField() {
  const { width, height } = useWindowDimensions();
  const reduceMotion = useReduceMotion();

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {STARS.map((star) => (
        <Star
          key={star.key}
          left={star.x * width}
          top={star.y * height}
          size={star.size}
          opacity={star.opacity}
          twinkle={star.twinkle && !reduceMotion}
        />
      ))}
      {!reduceMotion &&
        Array.from({ length: SHOOTING_STARS }, (_, i) => (
          <ShootingStar key={i} width={width} height={height} firstDelay={1500 + i * 4000} />
        ))}
    </View>
  );
});

function Star({
  left,
  top,
  size,
  opacity,
  twinkle,
}: {
  left: number;
  top: number;
  size: number;
  opacity: number;
  twinkle: boolean;
}) {
  const [value] = useState(() => new Animated.Value(opacity));

  useEffect(() => {
    if (!twinkle) return;
    const duration = rand(1800, 3200);
    const loop = Animated.loop(
      Animated.sequence([
        Animated.delay(rand(0, 3000)),
        Animated.timing(value, {
          toValue: Math.min(opacity * 2.4, 0.8),
          duration,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
        Animated.timing(value, {
          toValue: opacity * 0.4,
          duration,
          easing: Easing.inOut(Easing.quad),
          useNativeDriver: true,
        }),
      ])
    );
    loop.start();
    return () => loop.stop();
  }, [twinkle, opacity, value]);

  return (
    <Animated.View
      style={[
        styles.star,
        { left, top, width: size, height: size, borderRadius: size / 2, opacity: value },
      ]}
    />
  );
}

type Streak = { x: number; y: number; length: number; distance: number; duration: number };

function makeStreak(width: number, height: number): Streak {
  return {
    // Start somewhere along the top-right and travel down-left.
    x: rand(width * 0.35, width * 1.1),
    y: rand(-height * 0.05, height * 0.45),
    length: rand(70, 130),
    distance: rand(width * 0.45, width * 0.8),
    duration: rand(900, 1400),
  };
}

const ANGLE = 145; // degrees: pointing down and to the left
const TRAIL_SEGMENTS = 10;

function ShootingStar({
  width,
  height,
  firstDelay,
}: {
  width: number;
  height: number;
  firstDelay: number;
}) {
  const [progress] = useState(() => new Animated.Value(0));
  const [streak, setStreak] = useState(() => makeStreak(width, height));
  const [run, setRun] = useState(0);

  useEffect(() => {
    let cancelled = false;
    progress.setValue(0);
    const animation = Animated.sequence([
      Animated.delay(run === 0 ? firstDelay : rand(3500, 9000)),
      Animated.timing(progress, {
        toValue: 1,
        duration: streak.duration,
        easing: Easing.out(Easing.quad),
        useNativeDriver: true,
      }),
    ]);
    animation.start(({ finished }) => {
      if (!finished || cancelled) return;
      // New random path for the next pass.
      setStreak(makeStreak(width, height));
      setRun((n) => n + 1);
    });
    return () => {
      cancelled = true;
      animation.stop();
    };
    // streak changes together with run, so run alone drives restarts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [run]);

  const travel = progress.interpolate({ inputRange: [0, 1], outputRange: [0, streak.distance] });
  const opacity = progress.interpolate({
    inputRange: [0, 0.15, 0.7, 1],
    outputRange: [0, 0.9, 0.6, 0],
  });

  return (
    <Animated.View
      style={[
        styles.streak,
        {
          left: streak.x,
          top: streak.y,
          width: streak.length,
          opacity,
          // Rotate first, then slide along the rotated axis.
          transform: [{ rotate: `${ANGLE}deg` }, { translateX: travel }],
          transformOrigin: 'right center',
        },
      ]}>
      {/* Tail fades in toward the bright head on the right. */}
      {Array.from({ length: TRAIL_SEGMENTS }, (_, i) => (
        <View
          key={i}
          style={[styles.trailSegment, { opacity: ((i + 1) / TRAIL_SEGMENTS) ** 2 * 0.7 }]}
        />
      ))}
      <View style={styles.head} />
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  star: {
    position: 'absolute',
    backgroundColor: '#FFFFFF',
  },
  streak: {
    position: 'absolute',
    height: 3,
    flexDirection: 'row',
    alignItems: 'center',
  },
  trailSegment: {
    flex: 1,
    height: 1.2,
    backgroundColor: '#FFFFFF',
  },
  head: {
    width: 3,
    height: 3,
    borderRadius: 1.5,
    backgroundColor: '#FFFFFF',
  },
});
