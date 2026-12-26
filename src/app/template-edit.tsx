import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { ExercisePicker } from '@/components/exercise-picker';
import { Button, Card, Header, LoadingState, Screen, TextField } from '@/components/ui';
import { Colors, FontSize, Spacing } from '@/constants/theme';
import { loadTemplate } from '@/hooks/use-templates';
import { useAuth } from '@/lib/auth-context';
import { showUpgrade, TEMPLATE_LIMIT_MESSAGE } from '@/lib/premium';
import { supabase } from '@/lib/supabase';
import { Template } from '@/lib/types';

type TemplateExercise = Template['exercises'][number];

export default function TemplateEditScreen() {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const userId = session?.user.id;
  const { templateId } = useLocalSearchParams<{ templateId?: string }>();
  const isNew = !templateId;

  const [loading, setLoading] = useState(!isNew);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState('');
  const [exercises, setExercises] = useState<TemplateExercise[]>([]);
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    if (isNew) return;
    let active = true;
    loadTemplate(Number(templateId)).then((template) => {
      if (!active) return;
      if (!template) {
        Alert.alert('Error', 'Template not found.', [{ text: 'OK', onPress: () => router.back() }]);
        return;
      }
      setName(template.name);
      setExercises(template.exercises);
      setLoading(false);
    });
    return () => {
      active = false;
    };
  }, [isNew, templateId]);

  function addExercise(exercise: TemplateExercise) {
    setPickerOpen(false);
    setExercises((current) =>
      current.some((e) => e.id === exercise.id) ? current : [...current, exercise]
    );
  }

  function move(index: number, by: -1 | 1) {
    setExercises((current) => {
      const target = index + by;
      if (target < 0 || target >= current.length) return current;
      const next = [...current];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  }

  async function save() {
    if (!userId || saving) return;

    const trimmed = name.trim().replace(/\s+/g, ' ');
    if (trimmed.length < 1 || trimmed.length > 60) {
      Alert.alert('Name needed', 'Give the template a name, up to 60 characters.');
      return;
    }
    if (exercises.length === 0) {
      Alert.alert('No exercises', 'Add at least one exercise.');
      return;
    }

    setSaving(true);

    let id = Number(templateId);
    if (isNew) {
      const { data, error } = await supabase
        .from('workout_templates')
        .insert({ user_id: userId, name: trimmed })
        .select('id')
        .single();
      if (error || !data) {
        setSaving(false);
        // 42501 = blocked by the database's free-plan template limit.
        if (error?.code === '42501') showUpgrade(TEMPLATE_LIMIT_MESSAGE);
        else Alert.alert('Could not save', error?.message ?? 'Try again.');
        return;
      }
      id = data.id;
    } else {
      const { error } = await supabase
        .from('workout_templates')
        .update({ name: trimmed })
        .eq('id', id);
      if (error) {
        setSaving(false);
        Alert.alert('Could not save', error.message);
        return;
      }
    }

    // Replace the exercise list in one go; simpler than diffing for a handful of rows.
    const { error: clearError } = await supabase
      .from('workout_template_exercises')
      .delete()
      .eq('template_id', id);
    const { error: insertError } = clearError
      ? { error: clearError }
      : await supabase.from('workout_template_exercises').insert(
          exercises.map((e, position) => ({ template_id: id, exercise_id: e.id, position }))
        );

    setSaving(false);

    if (insertError) {
      Alert.alert('Could not save exercises', insertError.message);
      return;
    }
    router.back();
  }

  function confirmDelete() {
    Alert.alert('Delete template?', `Delete "${name}"? Your logged workouts are not affected.`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const { error } = await supabase
            .from('workout_templates')
            .delete()
            .eq('id', Number(templateId));
          if (error) {
            Alert.alert('Error', error.message);
            return;
          }
          router.back();
        },
      },
    ]);
  }

  return (
    <Screen style={{ paddingTop: insets.top + Spacing.md, paddingHorizontal: Spacing.lg }}>
      <Header
        title={isNew ? 'NEW TEMPLATE' : 'EDIT TEMPLATE'}
        right={
          !isNew && (
            <Pressable onPress={confirmDelete} hitSlop={10} accessibilityRole="button">
              <Text style={styles.delete}>Delete</Text>
            </Pressable>
          )
        }
      />

      {loading ? (
        <LoadingState />
      ) : (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.xxl, gap: Spacing.md }}>
          <View style={styles.field}>
            <Text style={styles.label}>NAME</Text>
            <TextField
              value={name}
              onChangeText={setName}
              placeholder="Push Day"
              maxLength={60}
              autoCapitalize="words"
            />
          </View>

          <View style={styles.field}>
            <Text style={styles.label}>EXERCISES</Text>
            {exercises.length === 0 ? (
              <Text style={styles.empty}>No exercises yet.</Text>
            ) : (
              <Card style={styles.list}>
                {exercises.map((exercise, index) => (
                  <View
                    key={exercise.id}
                    style={[styles.row, index > 0 && styles.rowBorder]}>
                    <View style={styles.rowText}>
                      <Text style={styles.exerciseName} numberOfLines={1}>
                        {exercise.name}
                      </Text>
                      <Text style={styles.muscle}>{exercise.muscle_group}</Text>
                    </View>
                    <Pressable
                      onPress={() => move(index, -1)}
                      disabled={index === 0}
                      hitSlop={6}
                      accessibilityLabel={`Move ${exercise.name} up`}>
                      <Text style={[styles.icon, index === 0 && styles.iconDisabled]}>↑</Text>
                    </Pressable>
                    <Pressable
                      onPress={() => move(index, 1)}
                      disabled={index === exercises.length - 1}
                      hitSlop={6}
                      accessibilityLabel={`Move ${exercise.name} down`}>
                      <Text
                        style={[
                          styles.icon,
                          index === exercises.length - 1 && styles.iconDisabled,
                        ]}>
                        ↓
                      </Text>
                    </Pressable>
                    <Pressable
                      onPress={() =>
                        setExercises((current) => current.filter((e) => e.id !== exercise.id))
                      }
                      hitSlop={6}
                      accessibilityLabel={`Remove ${exercise.name}`}>
                      <Text style={styles.icon}>×</Text>
                    </Pressable>
                  </View>
                ))}
              </Card>
            )}
          </View>

          <Button label="+ ADD EXERCISE" variant="secondary" onPress={() => setPickerOpen(true)} />
          <Button label="SAVE TEMPLATE" loading={saving} onPress={save} />
        </ScrollView>
      )}

      <ExercisePicker
        visible={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={addExercise}
      />
    </Screen>
  );
}

const styles = StyleSheet.create({
  delete: { color: Colors.danger, fontSize: FontSize.sm, fontWeight: '600' },
  field: { gap: Spacing.sm },
  label: { color: Colors.textMuted, fontSize: FontSize.xs, fontWeight: '700' },
  empty: { color: Colors.textMuted, fontSize: FontSize.sm },
  list: { paddingVertical: 0 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: Spacing.md,
    paddingVertical: Spacing.md,
  },
  rowBorder: { borderTopWidth: 1, borderTopColor: Colors.border },
  rowText: { flex: 1 },
  exerciseName: { color: Colors.text, fontSize: FontSize.md, fontWeight: '600' },
  muscle: { color: Colors.textSecondary, fontSize: FontSize.xs, marginTop: 2 },
  icon: { color: Colors.textSecondary, fontSize: FontSize.xl, paddingHorizontal: 2 },
  iconDisabled: { opacity: 0.25 },
});
