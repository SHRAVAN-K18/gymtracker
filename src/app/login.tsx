import { router } from 'expo-router';
import { useState } from 'react';
import {
  Alert,
  Image,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { Button, PasswordField, Screen, TextField } from '@/components/ui';
import { Colors, FontSize, Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';

export default function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);

  async function handleLogin() {
    if (!email.trim() || !password) {
      Alert.alert('Missing information', 'Enter your email and password.');
      return;
    }

    setLoading(true);

    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });

    setLoading(false);

    if (error) {
      Alert.alert('Login failed', error.message);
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
        style={styles.container}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.brand}>
          <Image
            source={require('../../assets/images/logo-mark.png')}
            style={styles.logo}
            accessibilityIgnoresInvertColors
            accessible={false}
          />
          <Text style={styles.appName} accessibilityRole="header">
            STARLIFT
          </Text>
          <Text style={styles.tagline}>Log your lifts. Watch your progress.</Text>
        </View>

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
          label="FORGOT PASSWORD?"
          variant="ghost"
          onPress={handleForgotPassword}
        />

        <Button
          label="LOG IN"
          loading={loading}
          onPress={handleLogin}
        />

        <Button
          label="Don't have an account? Sign up"
          variant="ghost"
          onPress={() => router.push('/signup')}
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

  brand: {
    alignItems: 'center',
    marginBottom: Spacing.lg,
  },

  logo: {
    width: 104,
    height: 104,
    marginBottom: Spacing.md,
  },

  appName: {
    color: Colors.text,
    fontSize: FontSize.xxl,
    fontWeight: '800',
    letterSpacing: 6,
  },

  tagline: {
    color: Colors.textSecondary,
    fontSize: FontSize.sm,
    marginTop: Spacing.xs,
  },

  title: {
    color: Colors.text,
    fontSize: FontSize.lg,
    fontWeight: '700',
    marginBottom: Spacing.xs,
  },

  form: {
    gap: Spacing.sm,
    marginBottom: Spacing.sm,
  },
});