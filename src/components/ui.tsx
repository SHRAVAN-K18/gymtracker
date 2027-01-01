import {
  ActivityIndicator,
  Pressable,
  PressableProps,
  StyleSheet,
  TextInput,
  TextInputProps,
  View,
  ViewProps,
} from 'react-native';
import { Text } from '@/components/text';

import { router } from 'expo-router';
import { useState } from 'react';

import { Colors, Fonts, FontSize, Radius, Spacing } from '@/constants/theme';

// Full-screen page.
export function Screen({ style, children, ...props }: ViewProps) {
  return (
    <View style={[styles.screen, style]} {...props}>
      {children}
    </View>
  );
}

export function Card({ style, ...props }: ViewProps) {
  return <View style={[styles.card, style]} {...props} />;
}

type ButtonProps = PressableProps & {
  label: string;
  // 'inverse' is the main button on a white sheet.
  variant?: 'primary' | 'secondary' | 'ghost' | 'inverse';
  loading?: boolean;
};

export function Button({
  label,
  variant = 'primary',
  loading,
  disabled,
  style,
  ...props
}: ButtonProps) {
  const isDisabled = disabled || loading;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.button,
        variant === 'primary' && styles.buttonPrimary,
        variant === 'secondary' && styles.buttonSecondary,
        variant === 'ghost' && styles.buttonGhost,
        variant === 'inverse' && styles.buttonInverse,
        isDisabled && styles.buttonDisabled,
        pressed && !isDisabled && styles.buttonPressed,
        style as object,
      ]}
      disabled={isDisabled}
      {...props}>
      {loading ? (
        <ActivityIndicator color={variant === 'primary' ? Colors.primaryText : Colors.text} />
      ) : (
        <Text
          style={[
            styles.buttonText,
            variant === 'primary' && styles.buttonTextPrimary,
            variant !== 'primary' && styles.buttonTextSecondary,
          ]}>
          {label}
        </Text>
      )}
    </Pressable>
  );
}

export function TextField({ style, ...props }: TextInputProps) {
  return (
    <TextInput
      placeholderTextColor={Colors.textMuted}
      style={[styles.input, style]}
      {...props}
    />
  );
}

// Password box with an eye button that shows or hides what you typed.
export function PasswordField({ style, ...props }: Omit<TextInputProps, 'secureTextEntry'>) {
  const [visible, setVisible] = useState(false);
  return (
    <View>
      <TextField
        {...props}
        secureTextEntry={!visible}
        autoCapitalize="none"
        autoCorrect={false}
        style={[styles.passwordInput, style]}
      />
      <Pressable
        onPress={() => setVisible((v) => !v)}
        style={styles.eyeButton}
        hitSlop={8}
        accessibilityRole="button"
        accessibilityLabel={visible ? 'Hide password' : 'Show password'}>
        <EyeIcon crossed={visible} />
      </Pressable>
    </View>
  );
}

// An eye drawn from plain Views (no icon package): an almond outline, a pupil,
// and a slash when crossed. Open eye = tap to show, crossed = tap to hide.
function EyeIcon({ crossed }: { crossed: boolean }) {
  const color = Colors.textSecondary;
  return (
    <View style={styles.eyeBox}>
      <View style={[styles.eyeOutline, { borderColor: color }]} />
      <View style={[styles.eyePupil, { backgroundColor: color }]} />
      {crossed && <View style={[styles.eyeSlash, { backgroundColor: color }]} />}
    </View>
  );
}

export function ScreenTitle({ children }: { children: React.ReactNode }) {
  return <Text style={styles.screenTitle}>{children}</Text>;
}

// Title row at the top of every screen. Tab screens pass back={false}.
export function Header({
  title,
  right,
  back = true,
}: {
  title: string;
  right?: React.ReactNode;
  back?: boolean;
}) {
  return (
    <View style={styles.header}>
      {back && (
        <Pressable
          onPress={() => router.back()}
          style={styles.headerBack}
          accessibilityRole="button"
          accessibilityLabel="Go back">
          <View style={styles.backChevron} />
        </Pressable>
      )}
      <Text style={[styles.headerTitle, !back && styles.headerTitleLarge]} numberOfLines={1}>
        {title}
      </Text>
      {right}
    </View>
  );
}

export function Subtitle({ children }: { children: React.ReactNode }) {
  return <Text style={styles.subtitle}>{children}</Text>;
}

export function EmptyState({
  label,
  actionLabel,
  onAction,
}: {
  label: string;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.emptyState}>
      <Text style={styles.emptyStateText}>{label}</Text>
      {actionLabel && onAction && (
        <Button label={actionLabel} onPress={onAction} style={styles.emptyStateAction} />
      )}
    </View>
  );
}

export function LoadingState() {
  return (
    <View style={styles.loadingState}>
      <ActivityIndicator size="large" color={Colors.text} />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: Colors.background,
  },
  card: {
    backgroundColor: Colors.surface,
    borderRadius: Radius.lg,
    padding: Spacing.lg,
  },
  button: {
    borderRadius: Radius.pill,
    minHeight: 60,
    paddingVertical: 16,
    paddingHorizontal: Spacing.lg,
    alignItems: 'center',
    justifyContent: 'center',
    flexDirection: 'row',
  },
  buttonPrimary: {
    backgroundColor: Colors.primary,
  },
  buttonSecondary: {
    backgroundColor: Colors.surfaceElevated,
  },
  buttonInverse: {
    backgroundColor: Colors.primaryText,
  },
  buttonGhost: {
    backgroundColor: 'transparent',
    minHeight: 44,
    paddingVertical: 10,
  },
  buttonDisabled: {
    opacity: 0.5,
  },
  buttonPressed: {
    opacity: 0.8,
  },
  buttonText: {
    includeFontPadding: false,
    marginBottom: 3,
    fontFamily: Fonts.heading,
    fontSize: FontSize.xl,
   
  },
  buttonTextPrimary: {
    color: Colors.primaryText,
  },
  buttonTextSecondary: {
    color: Colors.text,
  },
  input: {
    backgroundColor: Colors.surfaceElevated,
    color: Colors.text,
    minHeight: 52,
    paddingHorizontal: 16,
    paddingVertical: 14,
    borderRadius: Radius.md,
    fontSize: FontSize.md,
    fontFamily: Fonts.body,
  },
  passwordInput: {
    paddingRight: 52,
  },
  eyeButton: {
    position: 'absolute',
    right: 0,
    top: 0,
    bottom: 0,
    width: 52,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyeBox: {
    width: 22,
    height: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  eyeOutline: {
    position: 'absolute',
    width: 13,
    height: 13,
    borderWidth: 2,
    borderTopLeftRadius: 13,
    borderBottomRightRadius: 13,
    transform: [{ rotate: '45deg' }],
  },
  eyePupil: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  eyeSlash: {
    position: 'absolute',
    width: 22,
    height: 2,
    borderRadius: 1,
    transform: [{ rotate: '-45deg' }],
  },
  screenTitle: {
    color: Colors.text,
    fontFamily: Fonts.display,
    fontSize: 44,
    lineHeight: 50,
    letterSpacing: -1.3,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },
  headerBack: {
    width: 44,
    height: 44,
    marginLeft: -Spacing.sm,
    marginRight: Spacing.xs,
    alignItems: 'center',
    justifyContent: 'center',
  },
  // A left-pointing chevron: two borders of a square, turned 45 degrees.
  backChevron: {
    width: 13,
    height: 13,
    borderLeftWidth: 2.5,
    borderBottomWidth: 2.5,
    borderColor: Colors.text,
    transform: [{ rotate: '45deg' }],
    marginLeft: 4,
  },
  headerTitle: {
    flex: 1,
    color: Colors.text,
    fontFamily: Fonts.heading,
    fontSize: FontSize.xxl,
    lineHeight: 34,
    letterSpacing: -0.5,
  },
  headerTitleLarge: {
    fontFamily: Fonts.display,
    fontSize: 44,
    lineHeight: 50,
    letterSpacing: -1.3,
  },
  subtitle: {
    color: Colors.textSecondary,
    fontSize: FontSize.md,
  },
  emptyState: {
    paddingVertical: Spacing.xxl,
    alignItems: 'center',
  },
  emptyStateText: {
    color: Colors.textSecondary,
    fontSize: FontSize.md,
    lineHeight: 22,
    textAlign: 'center',
  },
  emptyStateAction: {
    marginTop: Spacing.md,
    alignSelf: 'stretch',
  },
  loadingState: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
});

// Small drawn icons (no icon package), so arrows and marks match everywhere.
export function Chevron({
  direction = 'right',
  color = Colors.textMuted,
  size = 9,
}: {
  direction?: 'right' | 'left' | 'down' | 'up';
  color?: string;
  size?: number;
}) {
  const rotate = direction === 'right' ? '45deg' : direction === 'left' ? '-135deg' : direction === 'up' ? '-45deg' : '135deg';
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={{
        width: size,
        height: size,
        borderRightWidth: 2,
        borderTopWidth: 2,
        borderColor: color,
        transform: [{ rotate }],
      }}
    />
  );
}

export function CheckMark({ color = Colors.accent }: { color?: string }) {
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={{
        width: 7,
        height: 13,
        marginBottom: 3,
        borderRightWidth: 2.5,
        borderBottomWidth: 2.5,
        borderColor: color,
        transform: [{ rotate: '45deg' }],
      }}
    />
  );
}

export function CloseMark({ color = Colors.textSecondary }: { color?: string }) {
  const bar = { position: 'absolute' as const, width: 14, height: 2, borderRadius: 1, backgroundColor: color };
  return (
    <View
      accessibilityElementsHidden
      importantForAccessibility="no"
      style={{ width: 14, height: 14, alignItems: 'center', justifyContent: 'center' }}>
      <View style={[bar, { transform: [{ rotate: '45deg' }] }]} />
      <View style={[bar, { transform: [{ rotate: '-45deg' }] }]} />
    </View>
  );
}
