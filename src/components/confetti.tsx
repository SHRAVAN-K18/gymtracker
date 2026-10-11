import { useEffect, useState } from 'react';
import { Animated, Easing, StyleSheet, useWindowDimensions, View } from 'react-native';

// White, silver and soft gold keep the burst premium and match the black/white UI.
const COLORS = ['#FFFFFF', '#FFFFFF', '#E6E6E6', '#B3B3B3', '#F5C542', '#FFE08A'];
const SAMPLES = 32;
const DRAG_X = 1.7;
const DRAG_Y = 1.8;
const TERMINAL_VELOCITY = 260; // px/s: how fast pieces drift down after the pop

// Two pops per side: a big one, then a smaller follow-up.
const WAVES = [
  { perSide: 20, delay: 0, duration: 3200 },
  { perSide: 10, delay: 280, duration: 3000 },
];

type Particle = {
  key: string;
  wave: number;
  width: number;
  height: number;
  round: boolean;
  color: string;
  translateX: number[];
  translateY: number[];
  rotate: string[];
  scaleY: number[];
  opacity: number[];
};

const rand = (min: number, max: number) => min + Math.random() * (max - min);

function createParticle(
  key: string,
  side: 'left' | 'right',
  wave: number,
  screenWidth: number,
  screenHeight: number
): Particle {
  const dir = side === 'left' ? 1 : -1;
  const x0 = side === 'left' ? -12 : screenWidth + 12;
  const y0 = screenHeight * rand(0.58, 0.7);

  const upSpeed = rand(850, 1300);
  const sideSpeed = screenWidth * rand(0.65, 1.2);
  const sway = rand(5, 14);
  const swayFreq = rand(4, 8);
  const swayPhase = rand(0, Math.PI * 2);
  const spin = rand(200, 700) * (Math.random() < 0.5 ? -1 : 1);
  const flipFreq = rand(6, 12);
  const flipPhase = rand(0, Math.PI * 2);
  const seconds = WAVES[wave].duration / 1000;

  const translateX: number[] = [];
  const translateY: number[] = [];
  const rotate: string[] = [];
  const scaleY: number[] = [];
  const opacity: number[] = [];

  for (let i = 0; i <= SAMPLES; i++) {
    const p = i / SAMPLES;
    const t = p * seconds;

    // Horizontal: fast start, air drag slows it, plus a small flutter.
    const travel = (sideSpeed * (1 - Math.exp(-DRAG_X * t))) / DRAG_X;
    translateX.push(x0 + dir * travel + Math.sin(swayFreq * t + swayPhase) * sway * p);

    // Vertical: shot upward, drag turns the fall into a slow float.
    translateY.push(
      y0 +
        TERMINAL_VELOCITY * t +
        ((-upSpeed - TERMINAL_VELOCITY) * (1 - Math.exp(-DRAG_Y * t))) / DRAG_Y
    );

    rotate.push(`${(spin * t).toFixed(1)}deg`);
    scaleY.push(0.15 + 0.85 * Math.abs(Math.cos(flipFreq * t + flipPhase)));
    opacity.push(i === 0 ? 0 : p < 0.7 ? 1 : 1 - (p - 0.7) / 0.3);
  }

  const round = Math.random() < 0.18;
  const width = round ? rand(6, 9) : rand(6, 10);

  return {
    key,
    wave,
    width,
    height: round ? width : rand(11, 18),
    round,
    color: COLORS[Math.floor(Math.random() * COLORS.length)],
    translateX,
    translateY,
    rotate,
    scaleY,
    opacity,
  };
}

export function Confetti() {
  const { width, height } = useWindowDimensions();

  const [particles] = useState(() => {
    const list: Particle[] = [];
    WAVES.forEach((wave, w) => {
      (['left', 'right'] as const).forEach((side) => {
        for (let i = 0; i < wave.perSide; i++) {
          list.push(createParticle(`${w}-${side}-${i}`, side, w, width, height));
        }
      });
    });
    return list;
  });

  const [progress] = useState(() => WAVES.map(() => new Animated.Value(0)));

  useEffect(() => {
    const animations = WAVES.map((wave, w) =>
      Animated.timing(progress[w], {
        toValue: 1,
        duration: wave.duration,
        delay: wave.delay,
        easing: Easing.linear,
        useNativeDriver: true,
      })
    );
    Animated.parallel(animations).start();
    return () => animations.forEach((animation) => animation.stop());
  }, [progress]);

  const inputRange = Array.from({ length: SAMPLES + 1 }, (_, i) => i / SAMPLES);

  return (
    <View pointerEvents="none" style={StyleSheet.absoluteFill}>
      {particles.map((p) => {
        const value = progress[p.wave];
        return (
          <Animated.View
            key={p.key}
            style={{
              position: 'absolute',
              left: 0,
              top: 0,
              width: p.width,
              height: p.height,
              borderRadius: p.round ? p.width / 2 : 1.5,
              backgroundColor: p.color,
              opacity: value.interpolate({ inputRange, outputRange: p.opacity }),
              transform: [
                { translateX: value.interpolate({ inputRange, outputRange: p.translateX }) },
                { translateY: value.interpolate({ inputRange, outputRange: p.translateY }) },
                { rotate: value.interpolate({ inputRange, outputRange: p.rotate }) },
                { scaleY: value.interpolate({ inputRange, outputRange: p.scaleY }) },
              ],
            }}
          />
        );
      })}
    </View>
  );
}