import { apiRequest } from './client';
import type { SplitOptionValue, SplitRecommendation, WorkoutPlan } from '../types/Schema';

export const getActivePlan = () => apiRequest<WorkoutPlan | null>('/plans/active');

export const getRecommendedSplit = () =>
  apiRequest<SplitRecommendation>('/plans/recommend-split');

export const generatePlan = (body: {
  weeks?: number;
  split?: SplitOptionValue;
  name?: string;
}) =>
  apiRequest<WorkoutPlan>('/plans/generate', {
    method: 'POST',
    body: JSON.stringify(body),
  });

export const deletePlan = (id: number) =>
  apiRequest<void>(`/plans/${id}`, { method: 'DELETE' });
