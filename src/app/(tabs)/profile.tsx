import Constants from 'expo-constants';

import { Href, router, useFocusEffect } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Image,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';
import { Text } from '@/components/text';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Button, Card, Chevron, Header, LoadingState, Screen, TextField } from '@/components/ui';
import { Colors, Fonts, FontSize, Radius, Spacing } from '@/constants/theme';
import { useProfile } from '@/hooks/use-profile';
import { deleteAccount } from '@/lib/account';
import { useAuth } from '@/lib/auth-context';
import { friendlyError } from '@/lib/errors';
import { PAYMENTS_LIVE } from '@/lib/premium';
import { usePremium } from '@/lib/premium-context';
import { supabase } from '@/lib/supabase';

const SUPPORT_EMAIL = 'starlift.support@gmail.com';
const GOALS = ['Build muscle', 'Lose fat', 'Get stronger', 'Stay active'];
const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

// Returns null for an empty field, undefined for an invalid one, otherwise the number.
function parseRange(raw: string, min: number, max: number): number | null | undefined {
  const text = raw.trim().replace(',', '.');
  if (text === '') return null;
  const value = Number(text);
  if (!Number.isFinite(value) || value < min || value > max) return undefined;
  return value;
}

export default function ProfileScreen() {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const userId = session?.user.id;
  const email = session?.user.email ?? '';
  const { profile, loading, reload } = useProfile();
  const { isPremium } = usePremium();
  const firstFocus = useRef(true);

  // Pick up a new body weight after coming back from the log.
  useFocusEffect(
    useCallback(() => {
      if (firstFocus.current) {
        firstFocus.current = false;
        return;
      }
      reload();
    }, [reload])
  );

  const [initialized, setInitialized] = useState(false);
  const [name, setName] = useState('');
  const [height, setHeight] = useState('');
  const [goal, setGoal] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [deleting, setDeleting] = useState(false);

  // Fill the form once, when the profile first arrives.
  useEffect(() => {
    if (loading || initialized) return;
    const metadataName = session?.user.user_metadata?.full_name as string | undefined;
    setName(profile?.full_name ?? metadataName ?? '');
    setHeight(profile?.height_cm != null ? String(profile.height_cm) : '');
    setGoal(profile?.goal ?? null);
    setInitialized(true);
  }, [loading, initialized, profile, session]);

  const initial = (name || email || 'G').trim().charAt(0).toUpperCase();

  async function pickPhoto() {
    if (!userId || uploading) return;
        let ImagePicker: typeof import('expo-image-picker');
    try {
      ImagePicker = require('expo-image-picker');
    } catch {
      Alert.alert('Update needed', 'Install the latest version of the app to change your photo.');
      return;
    }

    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [1, 1],
      quality: 0.5,
    });
    if (result.canceled) return;

    const asset = result.assets[0];
    setUploading(true);

    try {
      const response = await fetch(asset.uri);
      const data = await response.arrayBuffer();
      if (data.byteLength > MAX_PHOTO_BYTES) {
        throw new Error('That image is too large. Choose one under 5 MB.');
      }

      const path = `${userId}/avatar`;
      const { error: uploadError } = await supabase.storage
        .from('avatars')
        .upload(path, data, { contentType: asset.mimeType ?? 'image/jpeg', upsert: true });
      if (uploadError) throw uploadError;

      const { data: publicData } = supabase.storage.from('avatars').getPublicUrl(path);
      // The version suffix forces the app to show the new photo instead of a cached one.
      const url = `${publicData.publicUrl}?v=${Date.now()}`;

      const { error: dbError } = await supabase
        .from('profiles')
        .upsert({ id: userId, avatar_url: url });
      if (dbError) throw dbError;

      await reload();
    } catch (error) {
      Alert.alert(
        'Could not update photo',
        error instanceof Error ? error.message : 'Please try again.'
      );
    } finally {
      setUploading(false);
    }
  }

  function confirmRemovePhoto() {
    Alert.alert('Remove photo?', 'Your profile will go back to showing your initial.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Remove',
        style: 'destructive',
        onPress: async () => {
          if (!userId) return;
          setUploading(true);
          await supabase.storage.from('avatars').remove([`${userId}/avatar`]);
          const { error } = await supabase
            .from('profiles')
            .update({ avatar_url: null })
            .eq('id', userId);
          setUploading(false);

          if (error) {
            Alert.alert('Could not remove photo', friendlyError(error));
            return;
          }
          reload();
        },
      },
    ]);
  }

  async function saveProfile() {
    if (!userId || saving) return;
    setFormError(null);

    const trimmedName = name.trim().replace(/\s+/g, ' ');
    if (trimmedName.length < 2 || trimmedName.length > 60) {
      setFormError('Your name must be 2 to 60 characters.');
      return;
    }

    const heightValue = parseRange(height, 50, 260);
    if (heightValue === undefined) {
      setFormError('Enter your height in cm, between 50 and 260.');
      return;
    }

    setSaving(true);

    const { error } = await supabase.from('profiles').upsert({
      id: userId,
      full_name: trimmedName,
      height_cm: heightValue,
      goal,
    });

    if (!error) {
      // Keep the name stored on the login account in sync with the profile.
      await supabase.auth.updateUser({ data: { full_name: trimmedName } });
    }

    setSaving(false);

    if (error) {
      setFormError(friendlyError(error, 'Could not save your profile. Try again.'));
      return;
    }

    setName(trimmedName);
    setSaved(true);
    reload();
  }
  async function sendEmail(kind: 'support' | 'suggestion') {
    const subject = kind === 'support' ? 'StarLift support' : 'StarLift suggestion';
    const body =
      '\n\n---\n' +
      `App version: ${Constants.expoConfig?.version ?? 'unknown'}\n` +
      `Platform: ${Platform.OS} ${Platform.Version}\n` +
      `Account: ${email}`;
    const url = `mailto:${SUPPORT_EMAIL}?subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(body)}`;

    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert('No email app found', `You can write to us at ${SUPPORT_EMAIL}`);
    }
  }

  function confirmLogout() {
    Alert.alert('Log out?', 'You will need to log in again to see your workouts.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Log out', style: 'destructive', onPress: () => supabase.auth.signOut() },
    ]);
  }

  async function runDelete() {
    setDeleting(true);
    try {
      // On success the session ends and the app returns to the login screen.
      await deleteAccount();
    } catch (error) {
      setDeleting(false);
      Alert.alert(
        'Account not deleted',
        error instanceof Error ? error.message : 'Please try again.'
      );
    }
  }

  function confirmDeleteAccount() {
    if (deleting) return;
    Alert.alert(
      'Delete your account?',
      'This permanently deletes your profile, photo, workouts, templates and body weight log. ' +
        'Any Premium subscription is cancelled straight away, and its remaining time is lost.',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Continue',
          style: 'destructive',
          onPress: () =>
            Alert.alert('Are you sure?', `${email} will be deleted. This cannot be undone.`, [
              { text: 'Keep my account', style: 'cancel' },
              { text: 'Delete forever', style: 'destructive', onPress: runDelete },
            ]),
        },
      ]
    );
  }

  return (
    <Screen style={{ paddingTop: insets.top + Spacing.md, paddingHorizontal: Spacing.lg }}>
      <Header title="Profile" back={false} />

      {loading || !initialized ? (
        <LoadingState />
      ) : (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: Spacing.xl, gap: Spacing.md }}>
          <View style={styles.photoBlock}>
            <Pressable
              onPress={pickPhoto}
              disabled={uploading}
              accessibilityRole="button"
              accessibilityLabel="Change profile photo">
              <View style={styles.avatar}>
                {profile?.avatar_url ? (
                  <Image source={{ uri: profile.avatar_url }} style={styles.avatarImage} />
                ) : (
                  <Text style={styles.avatarInitial}>{initial}</Text>
                )}
                {uploading && (
                  <View style={styles.avatarOverlay}>
                    <Text style={styles.avatarOverlayText}>Uploading…</Text>
                  </View>
                )}
              </View>
            </Pressable>

            <Text style={styles.identityName} numberOfLines={1}>
              {name.trim() || 'Your profile'}
            </Text>
            <Text style={styles.identityEmail} numberOfLines={1}>
              {email}
            </Text>

            <View style={styles.photoActions}>
              <Pressable
                onPress={pickPhoto}
                disabled={uploading}
                style={styles.photoButton}
                accessibilityRole="button">
                <Text style={styles.photoLink}>
                  {profile?.avatar_url ? 'Change photo' : 'Add photo'}
                </Text>
              </Pressable>
              {profile?.avatar_url && (
                <Pressable
                  onPress={confirmRemovePhoto}
                  disabled={uploading}
                  style={styles.photoButton}
                  accessibilityRole="button">
                  <Text style={styles.removeLink}>Remove photo</Text>
                </Pressable>
              )}
            </View>
          </View>

          <Text style={styles.sectionTitle} accessibilityRole="header">
            Your details
          </Text>
          <Card style={styles.form}>
            <Text style={styles.label}>Name</Text>
            <TextField
              value={name}
              onChangeText={(value) => {
                setName(value);
                setSaved(false);
              }}
              placeholder="Your name"
              maxLength={60}
              autoCapitalize="words"
            />

            <View style={styles.twoColumns}>
              <View style={styles.column}>
                <Text style={styles.label}>Height (cm)</Text>
                <TextField
                  value={height}
                  onChangeText={(value) => {
                    setHeight(value);
                    setSaved(false);
                  }}
                  placeholder="175"
                  keyboardType="decimal-pad"
                  maxLength={5}
                />
              </View>
              {/* Weight lives in the body weight log, so there's one place to change it. */}
              <View style={styles.column}>
                <Text style={styles.label}>Weight (kg)</Text>
                <Pressable
                  onPress={() => router.push('/body-weight' as Href)}
                  style={styles.readOnly}
                  accessibilityRole="button"
                  accessibilityLabel={
                    profile?.weight_kg != null
                      ? `Weight ${profile.weight_kg} kilograms. Open body weight log`
                      : 'Log your weight'
                  }>
                  <Text style={styles.readOnlyText}>
                    {profile?.weight_kg != null ? `${profile.weight_kg}` : 'Log'}
                  </Text>
                  <Chevron />
                </Pressable>
              </View>
            </View>

            <Text style={styles.label}>Goal</Text>
            <View style={styles.chips}>
              {GOALS.map((item) => (
                <Pressable
                  key={item}
                  onPress={() => {
                    setGoal(goal === item ? null : item);
                    setSaved(false);
                  }}
                  accessibilityRole="radio"
                  accessibilityState={{ selected: goal === item }}
                  style={[styles.chip, goal === item && styles.chipActive]}>
                  <Text style={[styles.chipText, goal === item && styles.chipTextActive]}>
                    {item}
                  </Text>
                </Pressable>
              ))}
            </View>

            {formError && <Text style={styles.formError}>{formError}</Text>}
            <Button
              label={saved ? 'Saved' : 'Save changes'}
              loading={saving}
              onPress={saveProfile}
            />
          </Card>

          {PAYMENTS_LIVE && (
            <Text style={styles.sectionTitle} accessibilityRole="header">
              Membership
            </Text>
          )}
          {PAYMENTS_LIVE && (
            <Card style={styles.supportCard}>
              <Pressable
                style={styles.supportRow}
                onPress={() => router.push('/premium' as Href)}
                accessibilityRole="button">
                <Text style={styles.supportTitle}>{isPremium ? 'Your Premium plan' : 'StarLift Premium'}</Text>
                <Chevron />
              </Pressable>
            </Card>
          )}

          <Text style={styles.sectionTitle} accessibilityRole="header">
            Help
          </Text>
          <Card style={styles.supportCard}>
            <Pressable
              style={styles.supportRow}
              onPress={() => sendEmail('support')}
              accessibilityRole="button">
              <Text style={styles.supportTitle}>Contact support</Text>
              <Chevron />
            </Pressable>
            <View style={styles.rule} />
            <Pressable
              style={styles.supportRow}
              onPress={() => sendEmail('suggestion')}
              accessibilityRole="button">
              <Text style={styles.supportTitle}>Send a suggestion</Text>
              <Chevron />
            </Pressable>
          </Card>

          <Card style={[styles.supportCard, styles.logoutCard]}>
            <Pressable style={styles.supportRow} onPress={confirmLogout} accessibilityRole="button">
              <Text style={styles.logoutText}>Log out</Text>
            </Pressable>
          </Card>

          <Pressable
            onPress={confirmDeleteAccount}
            disabled={deleting}
            hitSlop={8}
            accessibilityRole="button"
            style={styles.deleteRow}>
            <Text style={styles.deleteText}>
              {deleting ? 'Deleting account…' : 'Delete account'}
            </Text>
          </Pressable>

          <Text style={styles.version}>
            StarLift v{Constants.expoConfig?.version ?? '1.0.0'}
          </Text>
        </ScrollView>
      )}
    </Screen>
  );
}

const AVATAR = 104;

const styles = StyleSheet.create({
  photoBlock: { alignItems: 'center', marginBottom: Spacing.sm },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    backgroundColor: Colors.surfaceElevated,
    borderWidth: 3,
    borderColor: Colors.accent,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarImage: { width: AVATAR, height: AVATAR },
  avatarInitial: { color: Colors.text, fontSize: 40, fontWeight: '800' },
  identityName: { color: Colors.text, fontFamily: Fonts.display, fontSize: 36, marginTop: Spacing.md },
  identityEmail: { color: Colors.textMuted, fontSize: FontSize.md - 1, marginTop: 2 },
  photoButton: { minHeight: 44, justifyContent: 'center' },
  sectionTitle: { color: Colors.text, fontFamily: Fonts.heading, fontSize: FontSize.xl, marginTop: Spacing.sm, marginBottom: -Spacing.xs },
  logoutCard: { marginTop: Spacing.sm },
  logoutText: { flex: 1, color: Colors.danger, fontSize: FontSize.md, fontWeight: '600' },
  avatarOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.65)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  avatarOverlayText: { color: Colors.text, fontSize: FontSize.xs, fontWeight: '700' },
  photoActions: { flexDirection: 'row', gap: Spacing.lg, marginTop: Spacing.xs },
  photoLink: { color: Colors.link, fontSize: FontSize.md - 1, fontWeight: '600' },
  removeLink: { color: Colors.textMuted, fontSize: FontSize.md - 1, fontWeight: '600' },
  form: { gap: Spacing.sm },
  label: {
    color: Colors.textMuted,
    fontSize: FontSize.sm,
    fontWeight: '600',
    marginTop: Spacing.xs,
  },
  readOnly: {
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radius.md,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  readOnlyText: { color: Colors.textSecondary, fontSize: FontSize.md },
  formError: { color: Colors.danger, fontSize: FontSize.sm },
  twoColumns: { flexDirection: 'row', gap: Spacing.sm },
  column: { flex: 1, gap: Spacing.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: Spacing.sm, marginBottom: Spacing.sm },
  chip: {
    minHeight: 40,
    justifyContent: 'center',
    backgroundColor: Colors.surfaceElevated,
    borderRadius: Radius.pill,
    paddingHorizontal: 16,
  },
  chipActive: { backgroundColor: Colors.accent },
  chipText: { color: Colors.text, fontSize: FontSize.sm, fontWeight: '600' },
  chipTextActive: { color: Colors.accentText, fontWeight: '700' },
  supportCard: { paddingVertical: Spacing.xs },
  supportRow: { flexDirection: 'row', alignItems: 'center', minHeight: 52 },
  supportTitle: { flex: 1, color: Colors.text, fontSize: FontSize.md, fontWeight: '600' },
  arrow: { color: Colors.textSecondary, fontSize: 24 },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: Colors.border },
  deleteRow: { alignSelf: 'center', paddingVertical: Spacing.sm },
  deleteText: { color: Colors.danger, fontSize: FontSize.sm, fontWeight: '600' },
  version: { color: Colors.textMuted, fontSize: FontSize.xs, textAlign: 'center' },
});