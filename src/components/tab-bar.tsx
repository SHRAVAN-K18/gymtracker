import type { BottomTabBarProps } from 'expo-router/tabs';
import { ComponentType } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { HistoryIcon, HomeIcon, ProfileIcon, ProgressIcon } from '@/components/tab-icons';
import { Colors, FontSize, Spacing } from '@/constants/theme';

const ICONS: Record<string, ComponentType<{ color: string }>> = {
  home: HomeIcon,
  history: HistoryIcon,
  progress: ProgressIcon,
  profile: ProfileIcon,
};

// Bottom navigation. Tabs are peers, so switching is instant: the active tab is
// shown by a green icon and label, with no sliding or bouncing highlight.
export function TabBar({ state, descriptors, navigation, insets }: BottomTabBarProps) {
  return (
    <View
      style={[styles.bar, { paddingBottom: Math.max(insets.bottom, Spacing.sm) }]}
      accessibilityRole="tablist">
      {state.routes.map((route, index) => {
        const focused = state.index === index;
        const { options } = descriptors[route.key];
        const label = typeof options.title === 'string' ? options.title : route.name;
        const Icon = ICONS[route.name] ?? HomeIcon;

        function onPress() {
          const event = navigation.emit({ type: 'tabPress', target: route.key, canPreventDefault: true });
          if (!focused && !event.defaultPrevented) navigation.navigate(route.name, route.params);
        }

        return (
          <Pressable
            key={route.key}
            onPress={onPress}
            onLongPress={() => navigation.emit({ type: 'tabLongPress', target: route.key })}
            style={({ pressed }) => [styles.item, pressed && !focused && styles.pressed]}
            accessibilityRole="tab"
            accessibilityState={{ selected: focused }}
            accessibilityLabel={label}>
            <View style={styles.iconSlot}>
              <Icon color={focused ? Colors.accent : Colors.textMuted} />
            </View>
            <Text style={[styles.label, focused && styles.labelActive]} numberOfLines={1}>
              {label}
            </Text>
            <View style={[styles.marker, focused && styles.markerActive]} />
          </Pressable>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: {
    flexDirection: 'row',
    backgroundColor: '#111111',
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: Colors.border,
    paddingTop: Spacing.sm,
    paddingHorizontal: Spacing.sm,
  },
  item: {
    flex: 1,
    minHeight: 48,
    alignItems: 'center',
    gap: 4,
  },
  iconSlot: {
    minHeight: 28,
    alignItems: 'center',
    justifyContent: 'center',
  },
  pressed: { opacity: 0.6 },
  label: {
    color: Colors.textMuted,
    fontSize: FontSize.xs,
    fontWeight: '600',
  },
  labelActive: {
    color: Colors.accent,
    fontWeight: '700',
  },
  // A short bar under the active label, so the state doesn't rely on colour alone.
  marker: {
    width: 16,
    height: 2,
    borderRadius: 1,
    backgroundColor: 'transparent',
  },
  markerActive: {
    backgroundColor: Colors.accent,
  },
});
