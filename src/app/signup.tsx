import { Href, router } from 'expo-router';
import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, StyleSheet, Text, View } from 'react-native';

import { Button, Screen, TextField } from '@/components/ui';
import { Colors, FontSize, Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';

export default function SignupScreen() {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleSignup() {
    if (!name.trim() || !email.trim() || !password) {
      Alert.alert('Missing information', 'Fill in all fields.');
      return;
    }

    if (password.length < 6) {
      Alert.alert('Password too short', 'Password must be at least 6 characters.');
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
      Alert.alert('Signup failed', error.message);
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
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <Text style={styles.title}>CREATE ACCOUNT</Text>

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
          <TextField
            placeholder="Password (min. 6 characters)"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            autoComplete="password-new"
          />
        </View>

        <Button label="CREATE ACCOUNT" loading={loading} onPress={handleSignup} />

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
    marginBottom: Spacing.sm,
  },
  form: {
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
});
