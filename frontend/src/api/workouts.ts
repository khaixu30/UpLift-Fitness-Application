import { apiRequest } from './client';
import type { Equipment, GoalCode, Level, PlanExerciseItem } from '../types/Schema';
import type { EngineTracePayload } from '../types/EngineTrace';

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
  engine_trace?: EngineTracePayload;
}

export interface GenerateWorkoutParams {
  minutes: number;
  focus?: string;
  routine_id?: number;
  trace?: boolean;
  goal?: GoalCode;
  secondary_goal?: GoalCode | null;
  level?: Level;
  equipment?: Equipment;
}

export function generateWorkout(params: GenerateWorkoutParams) {
  return apiRequest<GenerateWorkoutResponse>('/workouts/generate', {
    method: 'POST',
    body: JSON.stringify(params),
  });
}
