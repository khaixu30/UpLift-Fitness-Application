import { apiRequest } from './client';
import type { Equipment, ExerciseRow, Level } from '../types/Schema';

export type ExerciseSortField =
  | 'name'
  | 'minutes'
  | 'strength_value'
  | 'fat_loss_value'
  | 'endurance_value'
  | 'mobility_value'
  | 'hypertrophy_value'
  | 'general_fitness_value';

export function listExercises(params: {
  muscle?: string;
  equipment?: Equipment;
  level?: Level;
  search?: string;
  for_me?: boolean;
  sort?: ExerciseSortField;
} = {}) {
  const qs = new URLSearchParams();
  if (params.muscle) qs.set('muscle', params.muscle);
  if (params.equipment) qs.set('equipment', params.equipment);
  if (params.level) qs.set('level', params.level);
  if (params.search) qs.set('search', params.search);
  if (params.for_me) qs.set('for_me', 'true');
  if (params.sort) qs.set('sort', params.sort);
  const query = qs.toString();
  return apiRequest<ExerciseRow[]>(`/exercises${query ? `?${query}` : ''}`);
}
