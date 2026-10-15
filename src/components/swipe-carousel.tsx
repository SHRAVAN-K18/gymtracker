import { useFocusEffect } from 'expo-router';
import { ReactNode, useCallback, useEffect, useRef, useState } from 'react';
import {
  NativeScrollEvent,
  NativeSyntheticEvent,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { Colors, Spacing } from '@/constants/theme';

type Props = {
  count: number;
  renderItem: (index: number, width: number) => ReactNode;
  onPressItem: (index: number) => void;
  intervalMs?: number;
};

const PAUSE_AFTER_TOUCH_MS = 8000;
const PROGRAMMATIC_SCROLL_MS = 600;

export function SwipeCarousel({ count, renderItem, onPressItem, intervalMs = 4500 }: Props) {
  const scrollRef = useRef<ScrollView>(null);
  const indexRef = useRef(0);
  const pausedUntil = useRef(0);
  const ignoreScrollUntil = useRef(0);
  const [index, setIndex] = useState(0);
  const [width, setWidth] = useState(0);

  // Start from the first slide whenever the list changes.
  useEffect(() => {
    indexRef.current = 0;
    setIndex(0);
    scrollRef.current?.scrollTo({ x: 0, animated: false });
  }, [count]);

  useEffect(() => {
    if (width > 0) scrollRef.current?.scrollTo({ x: indexRef.current * width, animated: false });
  }, [width]);

  // Auto-cycle while the screen is visible. Pauses after the user touches the carousel.
  useFocusEffect(
    useCallback(() => {
      if (count < 2 || width === 0) return;

      const timer = setInterval(() => {
        if (Date.now() < pausedUntil.current) return;

        const next = (indexRef.current + 1) % count;
        indexRef.current = next;
        setIndex(next);
        ignoreScrollUntil.current = Date.now() + PROGRAMMATIC_SCROLL_MS;
        // Wrapping back to the first slide jumps instead of rewinding through every slide.
        scrollRef.current?.scrollTo({ x: next * width, animated: next !== 0 });
      }, intervalMs);

      return () => clearInterval(timer);
    }, [count, width, intervalMs])
  );

  function pauseAutoCycle() {
    pausedUntil.current = Date.now() + PAUSE_AFTER_TOUCH_MS;
  }

  function handleScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    if (width === 0 || Date.now() < ignoreScrollUntil.current) return;

    const page = Math.max(
      0,
      Math.min(count - 1, Math.round(event.nativeEvent.contentOffset.x / width))
    );
    if (page !== indexRef.current) {
      indexRef.current = page;
      setIndex(page);
    }
  }

  if (count === 0) return null;

  return (
    <View>
      <View onLayout={(event) => setWidth(Math.round(event.nativeEvent.layout.width))}>
        {width > 0 && (
          <ScrollView
            ref={scrollRef}
            horizontal
            pagingEnabled
            decelerationRate="fast"
            showsHorizontalScrollIndicator={false}
            scrollEventThrottle={16}
            onScroll={handleScroll}
            onScrollBeginDrag={() => {
              ignoreScrollUntil.current = 0;
              pauseAutoCycle();
            }}
            onScrollEndDrag={pauseAutoCycle}
            onMomentumScrollEnd={pauseAutoCycle}>
            {Array.from({ length: count }, (_, i) => (
              <Pressable
                key={i}
                style={({ pressed }) => [{ width }, pressed && styles.pressed]}
                onPress={() => onPressItem(i)}>
                {renderItem(i, width)}
              </Pressable>
            ))}
          </ScrollView>
        )}
      </View>

      {count > 1 && (
        <View style={styles.dots}>
          {Array.from({ length: count }, (_, i) => (
            <View key={i} style={[styles.dot, i === index && styles.dotActive]} />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  pressed: { opacity: 0.85 },
  dots: {
    flexDirection: 'row',
    justifyContent: 'center',
    gap: 6,
    marginTop: Spacing.md,
  },
  dot: { width: 6, height: 6, borderRadius: 3, backgroundColor: Colors.border },
  dotActive: { width: 18, backgroundColor: Colors.text },
});