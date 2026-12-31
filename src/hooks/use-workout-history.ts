import { useCallback, useEffect, useState } from 'react';

import { toKey } from '@/lib/dates';
import { supabase } from '@/lib/supabase';
import { WorkoutSession } from '@/lib/types';

/**
 * Loads the current user's workout sessions (most recent first), each with
 * its sets and the related exercise name/muscle group already joined in.
 */
export function useWorkoutHistory(limit = 30) {
  const [sessions, setSessions] = useState<WorkoutSession[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      setSessions([]);
      setLoading(false);
      return;
    }

    const { data, error: queryError } = await supabase
      .from('workout_sessions')
      .select(
        `id, user_id, workout_date, created_at,
         workout_sets ( id, session_id, exercise_id, set_number, weight, reps,
           exercise:exercises ( id, name, muscle_group ) )`
      )
      .eq('user_id', user.id)
      .order('workout_date', { ascending: false })
      .order('created_at', { ascending: false })
      .limit(limit);

    if (queryError) {
      setError(queryError.message);
      setLoading(false);
      return;
    }

    // Only keep sessions that actually have logged sets.
    const withSets = ((data as unknown as WorkoutSession[]) || []).filter(
      (session) => session.workout_sets?.length > 0
    );

    setSessions(withSets);
    setLoading(false);
  }, [limit]);

  useEffect(() => {
    load();
  }, [load]);

  return { sessions, loading, error, reload: load };
}

// Monday of the week a YYYY-MM-DD date falls in, as YYYY-MM-DD (local time).
function weekStart(dateStr: string) {
  const date = new Date(dateStr + 'T00:00:00');
  date.setDate(date.getDate() - ((date.getDay() + 6) % 7));
  return toKey(date);
}

/**
 * Consecutive weeks (Monday to Sunday) with at least one workout. Rest days never
 * break it. The current week counts once you train; until then the streak runs
 * up to last week, so it doesn't reset on a Monday morning.
 */
export function calculateWeekStreak(sessions: WorkoutSession[]): number {
  const trainedWeeks = new Set(sessions.map((s) => weekStart(s.workout_date)));
  if (trainedWeeks.size === 0) return 0;

  const cursor = new Date(weekStart(toKey(new Date())) + 'T00:00:00');
  if (!trainedWeeks.has(toKey(cursor))) cursor.setDate(cursor.getDate() - 7);

  let streak = 0;
  while (trainedWeeks.has(toKey(cursor))) {
    streak += 1;
    cursor.setDate(cursor.getDate() - 7);
  }
  return streak;
}
