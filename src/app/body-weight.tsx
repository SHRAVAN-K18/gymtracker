import { useEffect, useState } from 'react';
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { formatNumber } from '@/components/exercise-graph';
import { LineChart } from '@/components/line-chart';
import { Button, Card, EmptyState, Header, LoadingState, Screen, TextField } from '@/components/ui';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { useBodyWeights } from '@/hooks/use-body-weights';
import { useAuth } from '@/lib/auth-context';
import { toKey } from '@/lib/dates';
import { friendlyError } from '@/lib/errors';
import { supabase } from '@/lib/supabase';
import { BodyWeight } from '@/lib/types';

const CHART_HEIGHT = 160;

export default function BodyWeightScreen() {
  const insets = useSafeAreaInsets();
  const { session } = useAuth();
  const userId = session?.user.id;
  const { entries, loading, error, reload } = useBodyWeights();

  const [weight, setWeight] = useState('');
  const [saving, setSaving] = useState(false);
  const [chartWidth, setChartWidth] = useState(0);
  const [prefilled, setPrefilled] = useState(false);

  const todayKey = toKey(new Date());
  const todayEntry = entries.find((e) => e.log_date === todayKey);

  // If today is already logged, start the field with that value so saving edits it.
  useEffect(() => {
    if (loading || prefilled) return;
    if (todayEntry) setWeight(String(todayEntry.weight_kg));
    setPrefilled(true);
  }, [loading, prefilled, todayEntry]);

  async function save() {
    if (!userId || saving) return;

    const value = Number(weight.trim().replace(',', '.'));
    if (!Number.isFinite(value) || value < 20 || value > 400) {
      Alert.alert('Invalid weight', 'Enter your weight in kg, between 20 and 400.');
      return;
    }

    setSaving(true);
    const { error: saveError } = await supabase
      .from('body_weights')
      .upsert(
        { user_id: userId, log_date: todayKey, weight_kg: value },
        { onConflict: 'user_id,log_date' }
      );

    if (!saveError) {
      // Keep the weight on the profile page current too.
      await supabase.from('profiles').update({ weight_kg: value }).eq('id', userId);
    }
    setSaving(false);

    if (saveError) {
      Alert.alert('Could not save', friendlyError(saveError));
      return;
    }
    reload();
  }

  function confirmDelete(entry: BodyWeight) {
    Alert.alert('Delete entry?', `Remove ${entry.weight_kg} kg from ${formatDate(entry.log_date)}?`, [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: async () => {
          const { error: deleteError } = await supabase
            .from('body_weights')
            .delete()
            .eq('id', entry.id);
          if (deleteError) {
            Alert.alert('Could not delete', friendlyError(deleteError));
            return;
          }
          if (entry.log_date === todayKey) setWeight('');
          reload();
        },
      },
    ]);
  }

  return (
    <Screen style={{ paddingTop: insets.top + Spacing.md, paddingHorizontal: Spacing.lg }}>
      <Header title="Body weight" />

      {loading ? (
        <LoadingState />
      ) : error ? (
        <EmptyState label="Couldn’t load your entries. Check your connection and try again." />
      ) : (
        <ScrollView
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.xxl, gap: Spacing.md }}>
          <Card style={styles.form}>
            <Text style={styles.label}>TODAY (KG)</Text>
            <View style={styles.formRow}>
              <TextField
                style={styles.input}
                value={weight}
                onChangeText={setWeight}
                placeholder={entries.length ? String(entries[entries.length - 1].weight_kg) : '70'}
                keyboardType="decimal-pad"
                maxLength={5}
              />
              <Button
                label={todayEntry ? 'Update' : 'Save'}
                loading={saving}
                onPress={save}
                style={styles.saveButton}
              />
            </View>
          </Card>

          {entries.length > 1 && (
            <Card>
              <View onLayout={(event) => setChartWidth(Math.round(event.nativeEvent.layout.width))}>
                {chartWidth > 0 && (
                  <LineChart
                    points={entries.map((e) => ({ key: e.id, value: e.weight_kg }))}
                    width={chartWidth}
                    height={CHART_HEIGHT}
                  />
                )}
              </View>
            </Card>
          )}

          {entries.length === 0 ? (
            <Text style={styles.empty}>No entries yet. Weigh in at the same time of day for the most useful graph.</Text>
          ) : (
            <View style={styles.list}>
              {[...entries].reverse().map((entry, index, list) => {
                const previous = list[index + 1];
                const diff = previous ? entry.weight_kg - previous.weight_kg : null;
                return (
                  <Pressable
                    key={entry.id}
                    style={styles.row}
                    onPress={() => confirmDelete(entry)}
                    onLongPress={() => confirmDelete(entry)}
                    accessibilityRole="button"
                    accessibilityHint="Opens a prompt to delete this entry">
                    <Text style={styles.rowDate}>{formatDate(entry.log_date)}</Text>
                    {diff !== null && diff !== 0 && (
                      <Text style={styles.rowDiff}>
                        {diff > 0 ? '+' : ''}
                        {formatNumber(Math.round(diff * 10) / 10)}
                      </Text>
                    )}
                    <Text style={styles.rowValue}>{formatNumber(entry.weight_kg)} kg</Text>
                  </Pressable>
                );
              })}
              <Text style={styles.hint}>Tap an entry to delete it.</Text>
            </View>
          )}
        </ScrollView>
      )}
    </Screen>
  );
}

function formatDate(dateStr: string) {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString(undefined, {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
  });
}

const styles = StyleSheet.create({
  form: { gap: Spacing.sm },
  label: { color: Colors.textMuted, fontSize: FontSize.xs, fontWeight: '700' },
  formRow: { flexDirection: 'row', gap: Spacing.sm },
  input: { flex: 1 },
  saveButton: { paddingHorizontal: Spacing.lg },
  empty: { color: Colors.textMuted, fontSize: FontSize.sm, lineHeight: 20 },
  list: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    paddingHorizontal: Spacing.md,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingVertical: Spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: Colors.border,
  },
  rowDate: { flex: 1, color: Colors.text, fontSize: FontSize.md },
  rowDiff: { color: Colors.textMuted, fontSize: FontSize.xs, marginRight: Spacing.md },
  rowValue: { color: Colors.text, fontSize: FontSize.md, fontWeight: '700' },
  hint: {
    color: Colors.textMuted,
    fontSize: FontSize.xs,
    textAlign: 'center',
    paddingVertical: Spacing.sm,
  },
});
