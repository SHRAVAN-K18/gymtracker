import { Href, router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/components/text';

import { AuthBrand } from '@/components/auth-brand';
import { Button, PasswordField, Screen, TextField } from '@/components/ui';
import { Colors, FontSize, Spacing } from '@/constants/theme';
import { friendlyError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';

export default function SignupScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  async function handleSignup() {
    setFormError(null);
    if (!name.trim() || !email.trim() || !password) {
      setFormError('Fill in your name, email and a password.');
      return;
    }

    if (password.length < 6) {
      setFormError('Your password needs at least 6 characters.');
      return;
    }

    setLoading(true);

    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      options: { data: { full_name: name.trim() } },
    });

    setLoading(false);

    if (error) {
      setFormError(friendlyError(error, 'Could not create your account. Try again.'));
      return;
    }

    if (!data.session) {
      // Email confirmation is enabled on this Supabase project.
      Alert.alert(
        'Check your email',
        'We sent you a confirmation link. Confirm your email, then log in.',
        [{ text: 'OK', onPress: () => router.replace('/login') }]
      );
      return;
    }

    router.replace('/home');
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

        <Text style={styles.title}>Create your account</Text>

        <View style={styles.form}>
          <TextField placeholder="Name" value={name} onChangeText={setName} />
          <TextField
            placeholder="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoComplete="email"
            keyboardType="email-address"
          />
          <PasswordField
            placeholder="Password (min. 6 characters)"
            value={password}
            onChangeText={setPassword}
            autoComplete="password-new"
          />
        </View>

        {formError && (
          <Text style={styles.error} accessibilityLiveRegion="polite">
            {formError}
          </Text>
        )}

        <Button label="Create account" loading={loading} onPress={handleSignup} />

        <Text style={styles.agree}>
          By creating an account you agree to the{' '}
          <Text style={styles.agreeLink} onPress={() => router.push('/legal?doc=terms' as Href)}>
            Terms
          </Text>{' '}
          and{' '}
          <Text style={styles.agreeLink} onPress={() => router.push('/legal?doc=privacy' as Href)}>
            Privacy Policy
          </Text>
          .
        </Text>

        <Button label="Already have an account? Log in" variant="ghost" onPress={() => router.back()} />
        </ScrollView>
      </KeyboardAvoidingView>
    </Screen>
  );
}

const styles = StyleSheet.create({
  agree: {
    color: Colors.textMuted,
    fontSize: FontSize.xs,
    lineHeight: 18,
    textAlign: 'center',
    marginTop: Spacing.sm,
  },
  agreeLink: {
    color: Colors.textSecondary,
    textDecorationLine: 'underline',
  },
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
