export type GoalCode =
  | 'strength'
  | 'hypertrophy'
  | 'fat_loss'
  | 'endurance'
  | 'mobility'
  | 'general_fitness';

export type Level = 'beginner' | 'intermediate' | 'advanced';
export type Equipment = 'none' | 'dumbbells' | 'gym';
export type MuscleGroup =
  | 'legs'
  | 'back'
  | 'chest'
  | 'shoulders'
  | 'arms'
  | 'core'
  | 'full_body';

export type FocusType =
  | 'full_body'
  | 'upper'
  | 'lower'
  | 'push'
  | 'pull'
  | 'legs'
  | 'core'
  | 'cardio'
  | 'mobility'
  | 'chest_triceps'
  | 'back_biceps'
  | 'shoulders_arms'
  | 'chest_back'
  | 'legs_core'
  | 'upper_conditioning'
  | 'lower_mobility';

export type SplitOptionValue =
  | 'auto'
  | 'full_body'
  | 'upper_lower'
  | 'body_part_4day'
  | 'antagonist_split'
  | 'phul_hybrid'
  | 'ppl';

export interface User {
  id: number;
  name: string;
  email: string;
  has_profile?: boolean;
}

export interface GoalInfo {
  code: GoalCode;
  label: string;
  sets: number;
  reps_min: number;
  reps_max: number;
  rest_seconds: number;
}

export interface Profile {
  user_id: number;
  goal: GoalCode;
  secondary_goal?: GoalCode | null;
  level: Level;
  equipment: Equipment;
  default_minutes: number;
  days_per_week: number;
  limitations?: MuscleGroup[];
}

export interface ExerciseRow {
  id: number;
  name: string;
  muscle_group: string;
  pattern: string;
  equipment: Equipment;
  level: Level;
  minutes: number;
  strength_value: number;
  fat_loss_value: number;
  endurance_value: number;
  mobility_value: number;
  hypertrophy_value: number;
  general_fitness_value: number;
}

export interface PlanExerciseItem {
  exercise: ExerciseRow;
  value: number;
  sets: number;
  reps_min: number;
  reps_max: number;
  rest_seconds: number;
  target_weight: number;
}

export interface Routine {
  id: number;
  name: string;
  exercise_ids: number[];
}

export interface SessionSetInput {
  exercise_id: number;
  set_no: number;
  reps: number;
  weight: number;
}

export interface SessionPayload {
  id: string;
  plan_day_id?: number | null;
  started_at: string;
  total_minutes: number;
  effort_rating: number;
  sets: SessionSetInput[];
}

export interface SessionHistorySet {
  exercise_id: number;
  name: string;
  muscle_group: string;
  set_no: number;
  reps: number;
  weight: number;
}

export interface SessionHistoryItem {
  id: string;
  started_at: string;
  total_minutes: number;
  plan_day_id?: number | null;
  effort_rating?: number | null;
  sets: SessionHistorySet[];
}

export interface AvailabilitySlot {
  id: number;
  user_id: number;
  day_of_week: number;
  start_time: string;
  end_time: string;
  start?: number;
  end?: number;
}

export interface PlanDayExercise {
  id: number;
  exercise_id: number;
  position: number;
  sets: number;
  reps_min: number;
  reps_max: number;
  rest_seconds: number;
  target_weight: number;
  exercise: ExerciseRow;
}

export interface PlanDay {
  id: number;
  plan_id: number;
  week_no: number;
  day_no: number;
  focus: FocusType;
  target_minutes: number;
  is_deload: boolean;
  scheduled_date: string | null;
  completed: boolean;
  exercises: PlanDayExercise[];
}

export interface WorkoutPlan {
  id: number;
  user_id: number;
  name: string;
  goal: GoalCode;
  weeks: number;
  days_per_week: number;
  is_active: boolean;
  created_at: string;
  split_id?: string;
  split_label?: string;
  split_reason?: string;
  days: PlanDay[];
}

export interface SplitRecommendation {
  splitId: string;
  label: string;
  focuses: FocusType[];
  reason: string;
  score?: number;
}

export interface LeaderboardEntry {
  user_id: number;
  name: string;
  minutes: number;
  workouts: number;
  rank: number;
  is_me?: boolean;
}
