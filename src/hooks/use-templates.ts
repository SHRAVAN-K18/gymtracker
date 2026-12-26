import { useCallback, useEffect, useState } from 'react';

import { supabase } from '@/lib/supabase';
import { Template } from '@/lib/types';

type RawTemplate = {
  id: number;
  name: string;
  workout_template_exercises: {
    position: number;
    exercise: { id: number; name: string; muscle_group: string } | null;
  }[];
};

export const TEMPLATE_SELECT = `id, name,
  workout_template_exercises ( position, exercise:exercises ( id, name, muscle_group ) )`;

export function toTemplate(raw: RawTemplate): Template {
  return {
    id: raw.id,
    name: raw.name,
    exercises: [...(raw.workout_template_exercises ?? [])]
      .sort((a, b) => a.position - b.position)
      .map((row) => row.exercise)
      .filter((e): e is NonNullable<typeof e> => e !== null),
  };
}

export function useTemplates() {
  const [templates, setTemplates] = useState<Template[]>([]);
  const [loading, setLoading] = useState(true);

  const reload = useCallback(async () => {
    const { data, error } = await supabase
      .from('workout_templates')
      .select(TEMPLATE_SELECT)
      .order('created_at', { ascending: true });

    // If the tables aren't set up yet, behave as if there are no templates.
    setTemplates(error ? [] : ((data ?? []) as unknown as RawTemplate[]).map(toTemplate));
    setLoading(false);
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  return { templates, loading, reload };
}

export async function loadTemplate(id: number): Promise<Template | null> {
  const { data, error } = await supabase
    .from('workout_templates')
    .select(TEMPLATE_SELECT)
    .eq('id', id)
    .maybeSingle();
  if (error || !data) return null;
  return toTemplate(data as unknown as RawTemplate);
}
