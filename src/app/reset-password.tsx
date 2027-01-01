import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { Text } from '@/components/text';

import { Button, PasswordField, Screen } from '@/components/ui';
import { Colors, FontSize, Spacing } from '@/constants/theme';
import { useAuth } from '@/lib/auth-context';
import { friendlyError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

export default function ResetPasswordScreen() {
  const { session, initializing } = useAuth();
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleUpdatePassword() {
    if (!password || !confirmPassword) {
      Alert.alert(
        'Missing information',
        'Enter and confirm your new password.'
      );
      return;
    }

    if (password.length < 6) {
      Alert.alert(
        'Password too short',
        'Your password must be at least 6 characters.'
      );
      return;
    }

    if (password !== confirmPassword) {
      Alert.alert(
        'Passwords do not match',
        'Make sure both passwords are the same.'
      );
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.updateUser({
      password,
    });

    setLoading(false);

    if (error) {
      Alert.alert('Password reset failed', friendlyError(error, 'Could not update your password. Try again.'));
      return;
    }

    Alert.alert(
      'Password updated',
      'Log in with your new password.',
      [
        {
          text: 'Log in',
          onPress: async () => {
            await supabase.auth.signOut();
            router.replace('/login');
          },
        },
      ]
    );
  }

  return (
    <Screen>
      <KeyboardAvoidingView
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        {initializing ? null : !session ? (
          <>
            <Text style={styles.title}>Link expired</Text>
            <Text style={styles.description}>
              This reset link is invalid or has expired.
            </Text>
            <Button
              label="Request new link"
              onPress={() => router.replace('/forgot-password')}
            />
            <Button
              label="Back to login"
              variant="ghost"
              onPress={() => router.replace('/login')}
            />
          </>
        ) : (
          <>
            <Text style={styles.title}>New password</Text>

            <PasswordField
              placeholder="New password"
              value={password}
              onChangeText={setPassword}
            />

            <PasswordField
              placeholder="Confirm new password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
            />

            <Button
              label="Update password"
              loading={loading}
              onPress={handleUpdatePassword}
            />

            <Button
              label="Back to login"
              variant="ghost"
              onPress={() => router.replace('/login')}
            />
          </>
        )}
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    padding: Spacing.lg,
    gap: Spacing.md,
  },

  title: {
    color: Colors.text,
    fontSize: FontSize.xxl,
    fontWeight: '800',
  },

  description: {
    color: Colors.textSecondary,
    fontSize: FontSize.md,
    lineHeight: 22,
    marginBottom: Spacing.sm,
  },
});