import { useCallback, useEffect, useState } from 'react';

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

/** Counts consecutive-day streak of training, ending today or yesterday. */
export function calculateStreak(sessions: WorkoutSession[]): number {
  const uniqueDates = Array.from(new Set(sessions.map((s) => s.workout_date))).sort(
    (a, b) => (a < b ? 1 : -1)
  );

  if (uniqueDates.length === 0) return 0;

  const oneDay = 24 * 60 * 60 * 1000;
  const today = new Date();
  today.setHours(0, 0, 0, 0);

  let streak = 0;
  let cursor = today;

  const mostRecent = new Date(uniqueDates[0]);
  const dayGap = Math.round((today.getTime() - mostRecent.getTime()) / oneDay);
  if (dayGap > 1) return 0;

  for (const dateStr of uniqueDates) {
    const date = new Date(dateStr);
    const gap = Math.round((cursor.getTime() - date.getTime()) / oneDay);

    if (gap === 0 || gap === 1) {
      streak += 1;
      cursor = date;
    } else {
      break;
    }
  }

  return streak;
}
