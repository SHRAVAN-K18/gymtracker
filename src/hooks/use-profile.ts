import { useCallback, useEffect, useState } from 'react';

import { useAuth } from '@/lib/auth-context';
import { supabase } from '@/lib/supabase';

export type Profile = {
  full_name: string | null;
  avatar_url: string | null;
  height_cm: number | null;
  weight_kg: number | null;
  goal: string | null;
};

export function useProfile() {
  const { session } = useAuth();
  const userId = session?.user.id;
  const [profile, setProfile] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    if (!userId) {
      setProfile(null);
      setLoading(false);
      return;
    }

    const { data } = await supabase
      .from('profiles')
      .select('full_name, avatar_url, height_cm, weight_kg, goal')
      .eq('id', userId)
      .maybeSingle();

    setProfile(
      data
        ? {
            full_name: data.full_name,
            avatar_url: data.avatar_url,
            height_cm: data.height_cm === null ? null : Number(data.height_cm),
            weight_kg: data.weight_kg === null ? null : Number(data.weight_kg),
            goal: data.goal,
          }
        : null
    );
    setLoading(false);
  }, [userId]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { profile, loading, reload };
}