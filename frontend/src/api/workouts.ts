import { apiRequest } from './client';
import type { PlanExerciseItem } from '../types/Schema';

export interface GenerateWorkoutResponse {
  minutes: number;
  total_minutes: number;
  dp_score?: number;
  greedy_score?: number;
  greedy_minutes?: number;
  plan_day_id?: number | null;
  resolved_focus?: string;
  split_id?: string;
  split_label?: string;
  split_focuses?: string[];
  split_reason?: string;
  items: PlanExerciseItem[];
  greedy_items?: PlanExerciseItem[];
  candidate_count?: number;
}

export function generateWorkout(params: {
  minutes: number;
  focus?: string;
  routine_id?: number;
}) {
  return apiRequest<GenerateWorkoutResponse>('/workouts/generate', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}
