import { router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet } from 'react-native';
import { Text } from '@/components/text';

import { Button, Screen, TextField } from '@/components/ui';
import { Colors, FontSize, Spacing } from '@/constants/theme';
import { friendlyError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

export default function ForgotPasswordScreen() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleResetPassword() {
    const cleanEmail = email.trim();

    setFormError(null);
    if (!cleanEmail) {
      setFormError('Enter your email address.');
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.resetPasswordForEmail(
      cleanEmail,
      {
        redirectTo: 'gymtracker://reset-password',
      }
    );

    setLoading(false);

    if (error) {
      setFormError(friendlyError(error, 'Could not send the link. Try again.'));
      return;
    }

    Alert.alert(
      'Check your email',
      'We sent you a password reset link. Open it to create a new password.',
      [
        {
          text: 'OK',
          onPress: () => router.replace('/login'),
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
        <Text style={styles.title}>Reset password</Text>

        <Text style={styles.description}>
          We'll email you a link to set a new password.
        </Text>

        <TextField
          placeholder="Email"
          value={email}
          onChangeText={setEmail}
          autoCapitalize="none"
          autoComplete="email"
          keyboardType="email-address"
        />

        {formError && (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {formError}
          </Text>
        )}

        <Button
          label="Send reset link"
          loading={loading}
          onPress={handleResetPassword}
        />

        <Button
          label="Back to login"
          variant="ghost"
          onPress={() => router.replace('/login')}
        />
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

  error: {
    color: Colors.danger,
    fontSize: FontSize.sm,
  },
  description: {
    color: Colors.textSecondary,
    fontSize: FontSize.md,
    lineHeight: 22,
    marginBottom: Spacing.sm,
  },
});