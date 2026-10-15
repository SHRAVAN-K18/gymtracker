import { supabase } from '@/lib/supabase';

export type Point = {
  session_date: string;
  sid: number;
  est_1rm: number;
  is_pr: boolean;
};

export type Slide = {
  exerciseId: number;
  name: string;
  muscleGroup: string;
  points: Point[];
  sessions: number;
  prs: number;
  bestWeight: number;
  bestReps: number;
};

export type Group = { muscleGroup: string; slides: Slide[] };

type OverviewRow = {
  exercise_id: number;
  exercise_name: string;
  muscle_group: string;
  session_date: string;
  sid: number;
  est_1rm: number;
  is_pr: boolean;
};

type RecordRow = {
  exercise_id: number;
  best_weight: number;
  best_reps: number;
};

const GROUP_ORDER = [
  'Chest', 'Back', 'Shoulders', 'Biceps', 'Triceps', 'Legs',
  'Glutes', 'Abs', 'Calves', 'Forearms', 'Full Body',
];
const MAX_POINTS = 12; // sessions drawn per graph

function groupRank(name: string) {
  const index = GROUP_ORDER.indexOf(name);
  return index === -1 ? GROUP_ORDER.length : index;
}

export async function loadGroups(): Promise<Group[]> {
  const [overview, records] = await Promise.all([
    supabase.rpc('progress_overview'),
    supabase.rpc('personal_records'),
  ]);

  if (overview.error) throw new Error(overview.error.message);

  // Best set per exercise. Optional: everything still works if this call fails.
  const bestByExercise = new Map<number, RecordRow>();
  for (const r of (records.data ?? []) as RecordRow[]) {
    bestByExercise.set(Number(r.exercise_id), r);
  }

  const byExercise = new Map<number, Slide>();
  for (const row of (overview.data ?? []) as OverviewRow[]) {
    const id = Number(row.exercise_id);
    let slide = byExercise.get(id);

    if (!slide) {
      const record = bestByExercise.get(id);
      slide = {
        exerciseId: id,
        name: row.exercise_name,
        muscleGroup: row.muscle_group,
        points: [],
        sessions: 0,
        prs: 0,
        bestWeight: Number(record?.best_weight ?? 0),
        bestReps: Number(record?.best_reps ?? 0),
      };
      byExercise.set(id, slide);
    }

    slide.points.push({
      session_date: row.session_date,
      sid: Number(row.sid),
      est_1rm: Number(row.est_1rm),
      is_pr: Boolean(row.is_pr),
    });
    slide.sessions += 1;
    if (row.is_pr) slide.prs += 1;
  }

  const groups = new Map<string, Slide[]>();
  for (const slide of byExercise.values()) {
    // Skip exercises logged at 0 kg: their graph would be a flat line.
    if (Math.max(...slide.points.map((p) => p.est_1rm)) <= 0) continue;

    slide.points = slide.points.slice(-MAX_POINTS);
    const list = groups.get(slide.muscleGroup) ?? [];
    list.push(slide);
    groups.set(slide.muscleGroup, list);
  }

  return Array.from(groups.entries())
    .map(([muscleGroup, slides]) => ({
      muscleGroup,
      slides: slides.sort((a, b) => b.sessions - a.sessions || a.name.localeCompare(b.name)),
    }))
    .sort(
      (a, b) =>
        groupRank(a.muscleGroup) - groupRank(b.muscleGroup) ||
        a.muscleGroup.localeCompare(b.muscleGroup)
    );
}