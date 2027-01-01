import { router } from 'expo-router';
import { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/text';

import { AuthBrand } from '@/components/auth-brand';
import { Button, PasswordField, Screen, TextField } from '@/components/ui';
import { Colors, FontSize, Spacing } from '@/constants/theme';
import { friendlyError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleLogin() {
    setFormError(null);
    if (!email.trim() || !password) {
      setFormError('Enter your email and password.');
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    setLoading(false);

    if (error) {
      setFormError(friendlyError(error, 'Could not log in. Try again.'));
      return;
    }

    router.replace('/home');
  }

  function handleForgotPassword() {
    router.push('/forgot-password');
  }

  return (
    <Screen>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView
          contentContainerStyle={styles.container}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
        <AuthBrand />

        <Text style={styles.title}>Welcome back</Text>

        <View style={styles.form}>
          <TextField
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
          />

          <PasswordField
            placeholder="Password"
            value={password}
            onChangeText={setPassword}
            autoComplete="password"
          />
        </View>

        <Button
          label="Forgot password?"
          variant="ghost"
          onPress={handleForgotPassword}
        />

        {formError && (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {formError}
          </Text>
        )}

        <Button
          label="Log in"
          loading={loading}
          onPress={handleLogin}
        />

        <Button
          label="Don't have an account? Sign up"
          variant="ghost"
          onPress={() => router.push('/signup')}
        />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  container: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: Spacing.lg,
    gap: Spacing.md,
  },


  title: {
    color: Colors.text,
    fontSize: FontSize.lg,
    fontWeight: '700',
    textAlign: 'center',
    marginBottom: Spacing.xs,
  },

  error: {
    color: Colors.danger,
    fontSize: FontSize.sm,
    textAlign: 'center',
  },

  form: {
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
});