import { ReactNode, useEffect, useRef, useState } from 'react';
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
};

export function SwipeCarousel({ count, renderItem, onPressItem }: Props) {
  const scrollRef = useRef<ScrollView>(null);
  const [index, setIndex] = useState(0);
  const [width, setWidth] = useState(0);

  // Start from the first slide whenever the list changes.
  useEffect(() => {
    setIndex(0);
    scrollRef.current?.scrollTo({ x: 0, animated: false });
  }, [count]);

  function handleScroll(event: NativeSyntheticEvent<NativeScrollEvent>) {
    if (width === 0) return;
    const page = Math.round(event.nativeEvent.contentOffset.x / width);
    setIndex(Math.max(0, Math.min(count - 1, page)));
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
            onMomentumScrollEnd={handleScroll}>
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
  dotActive: { backgroundColor: Colors.text },
});
