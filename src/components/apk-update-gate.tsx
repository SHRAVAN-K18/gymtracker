import * as Updates from 'expo-updates';
import { useCallback, useEffect, useState } from 'react';
import { AppState, Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native';

import { supabase } from '@/lib/supabase';

type Config = {
  latest_version: string;
  min_version: string;
  apk_url: string;
  message: string | null;
};

function isOlder(a: string, b: string) {
  const pa = a.split('.').map((n) => parseInt(n, 10) || 0);
  const pb = b.split('.').map((n) => parseInt(n, 10) || 0);
  for (let i = 0; i < 3; i++) {
    const x = pa[i] ?? 0;
    const y = pb[i] ?? 0;
    if (x !== y) return x < y;
  }
  return false;
}

export function ApkUpdateGate() {
  const [config, setConfig] = useState<Config | null>(null);
  const [dismissed, setDismissed] = useState(false);

  // Fixed inside the APK at build time. It is null in Expo Go, so nothing shows there.
  const current = Updates.runtimeVersion;

  const check = useCallback(async () => {
    if (!current) return;
    const { data } = await supabase
      .from('app_config')
      .select('latest_version, min_version, apk_url, message')
      .eq('id', 1)
      .maybeSingle();
    if (data) setConfig(data as Config);
  }, [current]);

  useEffect(() => {
    check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => subscription.remove();
  }, [check]);

  if (!current || !config) return null;

  const forced = isOlder(current, config.min_version);
  const available = isOlder(current, config.latest_version);
  if (!forced && (!available || dismissed)) return null;

  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.eyebrow}>
            {forced ? 'UPDATE REQUIRED' : 'UPDATE AVAILABLE'}
          </Text>
          <Text style={styles.title}>New version {config.latest_version}</Text>
          <Text style={styles.body}>
            {config.message || 'A new version of GymTracker is available.'}
          </Text>
          <Text style={styles.note}>
            Download it and install it over this app. Your data stays safe.
          </Text>

          <Pressable
            style={({ pressed }) => [styles.button, pressed && styles.pressed]}
            onPress={() => Linking.openURL(config.apk_url).catch(() => {})}>
            <Text style={styles.buttonText}>DOWNLOAD UPDATE</Text>
          </Pressable>

          {!forced && (
            <Pressable onPress={() => setDismissed(true)} hitSlop={10} style={styles.later}>
              <Text style={styles.laterText}>Later</Text>
            </Pressable>
          )}
        </View>
      </View>
    </Modal>
  );
}

const WHITE = '#FFFFFF';
const BLACK = '#000000';

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.88)',
    justifyContent: 'center',
    padding: 24,
  },
  card: {
    width: '100%',
    maxWidth: 380,
    alignSelf: 'center',
    backgroundColor: BLACK,
    borderWidth: 1,
    borderColor: WHITE,
    borderRadius: 20,
    padding: 24,
  },
  eyebrow: {
    color: WHITE,
    opacity: 0.7,
    fontSize: 12,
    fontWeight: '700',
    letterSpacing: 2,
    textAlign: 'center',
  },
  title: {
    color: WHITE,
    fontSize: 26,
    fontWeight: '800',
    textAlign: 'center',
    marginTop: 10,
  },
  body: {
    color: WHITE,
    opacity: 0.8,
    fontSize: 15,
    textAlign: 'center',
    marginTop: 12,
  },
  note: {
    color: WHITE,
    opacity: 0.55,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 8,
  },
  button: {
    marginTop: 24,
    backgroundColor: WHITE,
    borderRadius: 12,
    paddingVertical: 16,
    alignItems: 'center',
  },
  pressed: { opacity: 0.85 },
  buttonText: { color: BLACK, fontSize: 16, fontWeight: '800', letterSpacing: 1 },
  later: { alignItems: 'center', marginTop: 16 },
  laterText: { color: WHITE, opacity: 0.7, fontSize: 14 },
});