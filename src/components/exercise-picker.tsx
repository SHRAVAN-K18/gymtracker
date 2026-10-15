import { useEffect, useMemo, useState } from 'react';
import { FlatList, Modal, Pressable, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { EmptyState, LoadingState, TextField } from '@/components/ui';
import { Colors, FontSize, Radius, Spacing } from '@/constants/theme';
import { supabase } from '@/lib/supabase';
import { Exercise } from '@/lib/types';

type Props = {
  visible: boolean;
  onClose: () => void;
  onSelect: (exercise: Exercise) => void;
};

export function ExercisePicker({ visible, onClose, onSelect }: Props) {
  const insets = useSafeAreaInsets();
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState('');

  useEffect(() => {
    if (!visible) {
      setSearch('');
      return;
    }
    if (exercises.length > 0) return;

    let active = true;
    (async () => {
      setLoading(true);
      const { data } = await supabase
        .from('exercises')
        .select('id, name, muscle_group, created_by')
        .order('name');
      if (!active) return;
      setExercises((data ?? []) as Exercise[]);
      setLoading(false);
    })();

    return () => {
      active = false;
    };
  }, [visible, exercises.length]);

  const filtered = useMemo(() => {
    const query = search.toLowerCase().trim();
    if (!query) return exercises;
    return exercises.filter(
      (e) => e.name.toLowerCase().includes(query) || e.muscle_group.toLowerCase().includes(query)
    );
  }, [search, exercises]);

  return (
    <Modal visible={visible} animationType="slide" statusBarTranslucent onRequestClose={onClose}>
      <View
        style={[
          styles.container,
          { paddingTop: insets.top + Spacing.md, paddingBottom: insets.bottom + Spacing.md },
        ]}>
        <View style={styles.header}>
          <Text style={styles.title}>ADD EXERCISE</Text>
          <Pressable onPress={onClose} hitSlop={12}>
            <Text style={styles.close}>Close</Text>
          </Pressable>
        </View>

        <TextField
          placeholder="Search exercises or muscle group..."
          value={search}
          onChangeText={setSearch}
          style={styles.search}
        />

        {loading ? (
          <LoadingState />
        ) : (
          <FlatList
            data={filtered}
            keyExtractor={(item) => item.id.toString()}
            keyboardShouldPersistTaps="handled"
            showsVerticalScrollIndicator={false}
            renderItem={({ item }) => (
              <Pressable style={styles.row} onPress={() => onSelect(item)}>
                <View style={styles.rowText}>
                  <Text style={styles.name}>{item.name}</Text>
                  <Text style={styles.muscle}>
                    {item.muscle_group}
                    {item.created_by ? ' · Custom' : ''}
                  </Text>
                </View>
                <Text style={styles.arrow}>＋</Text>
              </Pressable>
            )}
            ListEmptyComponent={<EmptyState label="No exercises found." />}
          />
        )}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: Colors.background,
    paddingHorizontal: Spacing.lg,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: Spacing.md,
  },
  title: { color: Colors.text, fontSize: FontSize.xl, fontWeight: '800' },
  close: { color: Colors.text, fontSize: FontSize.sm, fontWeight: '700' },
  search: { marginBottom: Spacing.md },
  row: {
    backgroundColor: Colors.surface,
    borderWidth: 1,
    borderColor: Colors.border,
    borderRadius: Radius.md,
    padding: 16,
    marginBottom: Spacing.sm,
    flexDirection: 'row',
    alignItems: 'center',
  },
  rowText: { flex: 1 },
  name: { color: Colors.text, fontSize: FontSize.md, fontWeight: '600' },
  muscle: { color: Colors.textSecondary, fontSize: FontSize.xs, marginTop: 4 },
  arrow: { color: Colors.textSecondary, fontSize: 20 },
});