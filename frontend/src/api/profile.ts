import { apiRequest } from './client';
import type { Equipment, GoalCode, GoalInfo, Level, MuscleGroup, Profile } from '../types/Schema';

export interface ProfileUpdateInput {
  goal: GoalCode;
  secondary_goal?: GoalCode | null;
  level: Level;
  equipment: Equipment;
  default_minutes: number;
  days_per_week?: number;
  limitations?: MuscleGroup[];
}

export const getProfile = () => apiRequest<Profile | null>('/profile');

export const updateProfile = (body: ProfileUpdateInput) =>
  apiRequest<Profile>('/profile', {
    method: 'PUT',
    body: JSON.stringify(body),
  });

export const getGoals = () => apiRequest<GoalInfo[]>('/goals');
