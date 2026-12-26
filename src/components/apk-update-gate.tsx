import { Directory, File, Paths } from 'expo-file-system';
import * as IntentLauncher from 'expo-intent-launcher';
import * as Updates from 'expo-updates';
import { useCallback, useEffect, useRef, useState } from 'react';
import { AppState, Linking, Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';

import { supabase } from '@/lib/supabase';

// One row in Supabase, written by `app release`. It always describes the NEWEST
// APK, so an install of any age jumps straight to the latest version.
type Config = {
  latest_version: string;
  min_version: string;
  apk_url: string;
  message: string | null;
};

type Phase =
  | { kind: 'idle' }
  | { kind: 'downloading'; progress: number | null }
  | { kind: 'ready'; file: File }
  | { kind: 'error'; message: string };

const APK_MIME = 'application/vnd.android.package-archive';
const FLAG_GRANT_READ_URI_PERMISSION = 1;
const FLAG_ACTIVITY_NEW_TASK = 0x10000000;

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

const updatesDir = () => new Directory(Paths.cache, 'apk-updates');

// Drop APKs left over from earlier updates so they don't pile up in cache.
function clearOldApks(keep?: string) {
  try {
    const dir = updatesDir();
    if (!dir.exists) return;
    for (const entry of dir.list()) {
      if (entry instanceof File && entry.name !== keep) entry.delete();
    }
  } catch {}
}

async function openInstaller(file: File) {
  // Android shows its own "Do you want to update this app?" screen. The first
  // time, it also asks the user to allow installs from GymTracker.
  await IntentLauncher.startActivityAsync('android.intent.action.VIEW', {
    data: file.contentUri,
    type: APK_MIME,
    flags: FLAG_GRANT_READ_URI_PERMISSION | FLAG_ACTIVITY_NEW_TASK,
  });
}

export function ApkUpdateGate() {
  const [config, setConfig] = useState<Config | null>(null);
  const [dismissed, setDismissed] = useState(false);
  const [phase, setPhase] = useState<Phase>({ kind: 'idle' });
  const busy = useRef(false);

  // Fixed inside the APK at build time (it equals the app version). It is null
  // in Expo Go and dev builds, so nothing shows there.
  const current = Updates.runtimeVersion;

  const check = useCallback(async () => {
    if (!current) return;
    const { data } = await supabase
      .from('app_config')
      .select('latest_version, min_version, apk_url, message')
      .eq('id', 1)
      .maybeSingle();
    if (!data) return;
    setConfig(data as Config);
    if (!isOlder(current, data.latest_version)) clearOldApks();
  }, [current]);

  useEffect(() => {
    check();
    const subscription = AppState.addEventListener('change', (state) => {
      if (state === 'active') check();
    });
    return () => subscription.remove();
  }, [check]);

  const update = useCallback(async () => {
    if (!config || busy.current) return;

    if (Platform.OS !== 'android') {
      Linking.openURL(config.apk_url).catch(() => {});
      return;
    }

    if (phase.kind === 'ready') {
      try {
        await openInstaller(phase.file);
      } catch {
        setPhase({ kind: 'error', message: 'Could not open the installer.' });
      }
      return;
    }

    busy.current = true;
    setPhase({ kind: 'downloading', progress: null });
    try {
      const dir = updatesDir();
      if (!dir.exists) dir.create({ intermediates: true });
      const name = `gymtracker-${config.latest_version}.apk`;
      clearOldApks();
      const target = new File(dir, name);

      // The ?v= makes sure a CDN never hands back a cached older APK.
      const sep = config.apk_url.includes('?') ? '&' : '?';
      const url = `${config.apk_url}${sep}v=${encodeURIComponent(config.latest_version)}`;

      const task = File.createDownloadTask(url, target, {
        onProgress: ({ bytesWritten, totalBytes }) => {
          setPhase({
            kind: 'downloading',
            progress: totalBytes > 0 ? bytesWritten / totalBytes : null,
          });
        },
      });
      const file = await task.downloadAsync();
      if (!file) throw new Error('Download stopped');

      setPhase({ kind: 'ready', file });
      await openInstaller(file);
    } catch {
      setPhase({
        kind: 'error',
        message: 'Download failed. Check your connection and try again.',
      });
    } finally {
      busy.current = false;
    }
  }, [config, phase]);

  if (!current || !config) return null;

  const forced = isOlder(current, config.min_version);
  const available = isOlder(current, config.latest_version);
  if (!forced && (!available || dismissed)) return null;

  const downloading = phase.kind === 'downloading';
  const percent =
    phase.kind === 'downloading' && phase.progress !== null
      ? Math.round(phase.progress * 100)
      : null;

  let buttonLabel = 'UPDATE NOW';
  if (downloading) buttonLabel = percent === null ? 'DOWNLOADING…' : `DOWNLOADING ${percent}%`;
  else if (phase.kind === 'ready') buttonLabel = 'INSTALL';
  else if (phase.kind === 'error') buttonLabel = 'TRY AGAIN';

  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent>
      <View style={styles.overlay}>
        <View style={styles.card}>
          <Text style={styles.eyebrow}>{forced ? 'UPDATE REQUIRED' : 'NEW UPDATE OUT'}</Text>
          <Text style={styles.title}>Version {config.latest_version}</Text>
          <Text style={styles.body}>
            {config.message || 'A new version of GymTracker is available.'}
          </Text>

          {downloading && (
            <View style={styles.track}>
              <View style={[styles.fill, { width: `${percent ?? 5}%` }]} />
            </View>
          )}

          <Text style={styles.note}>
            {phase.kind === 'error'
              ? phase.message
              : phase.kind === 'ready'
                ? 'Tap Install on the next screen. Your workouts stay safe.'
                : 'It downloads here and installs over this app. Your workouts stay safe.'}
          </Text>

          <Pressable
            disabled={downloading}
            style={({ pressed }) => [
              styles.button,
              (pressed || downloading) && styles.pressed,
            ]}
            onPress={update}>
            <Text style={styles.buttonText}>{buttonLabel}</Text>
          </Pressable>

          {!forced && !downloading && (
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
  track: {
    height: 6,
    borderRadius: 3,
    backgroundColor: 'rgba(255,255,255,0.15)',
    marginTop: 20,
    overflow: 'hidden',
  },
  fill: { height: '100%', backgroundColor: WHITE, borderRadius: 3 },
  note: {
    color: WHITE,
    opacity: 0.55,
    fontSize: 12,
    textAlign: 'center',
    marginTop: 12,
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
