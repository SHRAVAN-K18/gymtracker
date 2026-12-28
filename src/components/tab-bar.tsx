import type { BottomTabBarProps } from 'expo-router/tabs';
import { ComponentType, useEffect, useState } from 'react';
import { Animated, Pressable, StyleSheet, Text, View } from 'react-native';

import { HistoryIcon, HomeIcon, PremiumIcon, ProfileIcon, ProgressIcon } from '@/components/tab-icons';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { PAYMENTS_LIVE } from '@/lib/premium';

const ICONS: Record<string, ComponentType<{ color: string }>> = {
  home: HomeIcon,
  history: HistoryIcon,
  progress: ProgressIcon,
  premium: PremiumIcon,
  profile: ProfileIcon,
};

// Bottom navigation: icon in a pill that turns white when its tab is active,
// matching the white primary buttons used across the app.
export function TabBar({ state, descriptors, navigation, insets }: BottomTabBarProps) {
  return (
    <View style={[styles.bar, { paddingBottom: Math.max(insets.bottom, Spacing.sm) }]}>
      {state.routes.map((route, index) => {
        if (route.name === 'premium' && !PAYMENTS_LIVE) return null;
        const focused = state.index === index;
        const { options } = descriptors[route.key];
        const label = typeof options.title === 'string' ? options.title : route.name;
        const Icon = ICONS[route.name] ?? HomeIcon;

        function onPress() {
          const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
        }

        return (
          <TabItem
            key={route.key}
            label={label}
            focused={focused}
            Icon={Icon}
            onPress={onPress}
            onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
          />
        );
      })}
    </View>
  );
}

function TabItem({
  label,
  focused,
  Icon,
  onPress,
  onLongPress,
}: {
  label: string;
  focused: boolean;
  Icon: ComponentType<{ color: string }>;
  onPress: () => void;
  onLongPress: () => void;
}) {
  // 0 = inactive, 1 = active. Drives the pill fading and growing in.
  const [progress] = useState(() => new Animated.Value(focused ? 1 : 0));

  useEffect(() => {
    Animated.spring(progress, {
      toValue: focused ? 1 : 0,
      useNativeDriver: true,
      speed: 20,
      bounciness: 6,
    }).start();
  }, [focused, progress]);

  return (
    <Pressable
      onPress={onPress}
      onLongPress={onLongPress}
      style={styles.item}
      accessibilityRole="tab"
      accessibilityState={{ selected: focused }}
      accessibilityLabel={label}>
      {({ pressed }) => (
        <>
          <View style={styles.iconSlot}>
            <Animated.View
              style={[
                styles.pill,
                {
                  opacity: progress,
                  transform: [
                    { scaleX: progress.interpolate({ inputRange: [0, 1], outputRange: [0.6, 1] }) },
                  ],
                },
              ]}
            />
            <View style={pressed && !focused && styles.pressed}>
              <Icon color={focused ? Colors.accentText : Colors.textMuted} />
            </View>
          </View>
          <Text style={[styles.label, focused && styles.labelActive]} numberOfLines={1}>
            {label}
          </Text>
        </>
      )}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: Colors.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: Spacing.sm,
    paddingHorizontal: Spacing.sm,
  },
  item: {
    flex: 1,
    alignItems: 'center',
    gap: 4,
  },
  iconSlot: {
    width: 56,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pill: {
    position: 'absolute', top: 0, left: 0, right: 0, bottom: 0,
    borderRadius: Radius.pill,
    backgroundColor: Colors.accent,
  },
  pressed: { opacity: 0.6 },
  label: {
    color: Colors.textMuted,
    fontSize: FontSize.xs,
    fontWeight: '600',
  },
  labelActive: {
    color: Colors.text,
    fontWeight: '700',
  },
});
