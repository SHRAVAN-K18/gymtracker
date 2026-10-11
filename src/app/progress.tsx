import { Href, router, useFocusEffect } from 'expo-router';
import { useCallback, useState } from 'react';
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState, LoadingState, Screen } from '@/components/ui';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';

type RecordRow = {
  exercise_id: number;
  exercise_name: string;
  muscle_group: string;
  best_weight: number;
  best_reps: number;
  est_1rm: number;
  achieved_on: string;
};

export default function ProgressScreen() {
  const insets = useSafeAreaInsets();
  const [records, setRecords] = useState<RecordRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;

      (async () => {
        const { data, error: rpcError } = await supabase.rpc('personal_records');
        if (!active) return;

        if (rpcError) {
          setError(rpcError.message);
        } else {
          setError(null);
          const rows = ((data ?? []) as RecordRow[]).map((r) => ({
            ...r,
            best_weight: Number(r.best_weight),
            best_reps: Number(r.best_reps),
            est_1rm: Number(r.est_1rm),
          }));
          rows.sort((a, b) => (a.achieved_on < b.achieved_on ? 1 : -1));
          setRecords(rows);
        }
        setLoading(false);
      })();

      return () => {
        active = false;
      };
    }, [])
  );

  function open(record: RecordRow) {
    router.push(
      `/exercise-progress?exerciseId=${record.exercise_id}&name=${encodeURIComponent(
        record.exercise_name
      )}` as Href
    );
  }

  return (
    <Screen style={{ paddingTop: insets.top + Spacing.md, paddingHorizontal: Spacing.lg }}>
      <View style={styles.header}>
        <Pressable onPress={() => router.back()} hitSlop={12}>
          <Text style={styles.back}>‹</Text>
        </Pressable>
        <Text style={styles.title}>PROGRESS</Text>
      </View>

      {loading ? (
        <LoadingState />
      ) : error ? (
        <EmptyState label={`Could not load records: ${error}`} />
      ) : (
        <FlatList
          data={records}
          keyExtractor={(item) => item.exercise_id.toString()}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: insets.bottom + Spacing.xxl }}
          ListHeaderComponent={
            records.length > 0 ? (
              <Text style={styles.sectionTitle}>Personal records · tap an exercise for its chart</Text>
            ) : null
          }
          renderItem={({ item }) => (
            <Pressable style={styles.card} onPress={() => open(item)}>
              <View style={styles.cardText}>
                <Text style={styles.name}>{item.exercise_name}</Text>
                <Text style={styles.muscle}>{item.muscle_group}</Text>
                <Text style={styles.record}>
                  🏆 {item.best_weight} kg × {item.best_reps} · est. 1RM {item.est_1rm} kg
                </Text>
                <Text style={styles.date}>{formatDate(item.achieved_on)}</Text>
              </View>
              <Text style={styles.arrow}>›</Text>
            </Pressable>
          )}
          ListEmptyComponent={
            <EmptyState label="Log a few workouts and your records will show up here." />
          }
        />
      )}
    </Screen>
  );
}

function formatDate(dateStr: string) {
  return new Date(dateStr + 'T00:00:00').toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
    year: 'numeric',
  });
}

const styles = StyleSheet.create({
  header: { flexDirection: 'row', alignItems: 'center', marginBottom: Spacing.md },
  back: { color: Colors.text, fontSize: 34, marginRight: Spacing.sm },
  title: { color: Colors.text, fontSize: FontSize.xl, fontWeight: '800' },
  sectionTitle: {
    color: Colors.textSecondary,
    fontSize: FontSize.xs,
    marginBottom: Spacing.sm,
  },
  card: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: Spacing.md,
    marginBottom: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
  },
  cardText: { flex: 1 },
  name: { color: Colors.text, fontSize: FontSize.md, fontWeight: '700' },
  muscle: { color: Colors.textMuted, fontSize: FontSize.xs, marginTop: 2 },
  record: { color: Colors.text, fontSize: FontSize.sm, marginTop: Spacing.sm },
  date: { color: Colors.textSecondary, fontSize: FontSize.xs, marginTop: 2 },
  arrow: { color: Colors.textSecondary, fontSize: 24 },
});