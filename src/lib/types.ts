export type Exercise = {
  id: number;
  name: string;
  muscle_group: string;
  created_by: string | null;
};

export type WorkoutSet = {
  id: number;
  session_id: number;
  exercise_id: number;
  set_number: number;
  weight: number;
  reps: number;
  exercise?: Pick<Exercise, 'id' | 'name' | 'muscle_group'>;
};

export type WorkoutSession = {
  id: number;
  user_id: string;
  workout_date: string;
  created_at: string;
  workout_sets: WorkoutSet[];
};
