import { useCallback, useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';
import { BodyWeight } from '@/lib/types';

/** The user's body weight entries, oldest first. */
export function useBodyWeights(limit = 365) {
  const [entries, setEntries] = useState<BodyWeight[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const reload = useCallback(async () => {
    const { data, error: queryError } = await supabase
      .from('body_weights')
      .select('id, log_date, weight_kg')
      .order('log_date', { ascending: false })
      .limit(limit);

    if (queryError) {
      setError(queryError.message);
    } else {
      setError(null);
      setEntries(
        ((data ?? []) as BodyWeight[])
          .map((row) => ({ ...row, weight_kg: Number(row.weight_kg) }))
          .reverse()
      );
    }
    setLoading(false);
  }, [limit]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { entries, loading, error, reload };
}
