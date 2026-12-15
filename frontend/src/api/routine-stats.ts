import { apiRequest } from './client';
import type { LeaderboardEntry, Routine } from '../types/Schema';

export interface MeStats {
  weekly_minutes: number;
  weekly_target?: number;
  workout_count: number;
  streak_days: number;
  total_workouts?: number;
  total_minutes?: number;
}

export const getMyStats = () => apiRequest<MeStats>('/stats/me');

export const getWeeklyLeaderboard = () =>
  apiRequest<LeaderboardEntry[]>('/leaderboard/week');

export const getRoutines = () => apiRequest<Routine[]>('/routines');

export const saveRoutine = (body: { name: string; exercise_ids: number[] }) =>
  apiRequest<Routine>('/routines', {
    method: 'POST',
    body: JSON.stringify(body),
  });

export const deleteRoutine = (id: number) =>
  apiRequest<void>(`/routines/${id}`, { method: 'DELETE' });
