import { greedy } from './greedy';
import { knapsack, type KnapsackTraceEvent } from './knapsack';
import type { Exercise, Goal } from './types';

export type Focus =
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

export type Options = {
  goal: Goal;
  secondaryGoal?: Goal | null;
  minutes: number;
  recentMuscles?: Set<string>;
  trace?: boolean;
};

export interface WorkoutTraceCandidate {
  id: number;
  name: string;
  muscle_group: string;
  pattern: string;
  equipment?: string;
  level?: string;
  minutes: number;
  base_value: number;
  value: number;
  fatigued_48h: boolean;
}

export interface WorkoutTrace {
  maxItems: number;
  candidates: WorkoutTraceCandidate[];
  events: KnapsackTraceEvent[];
}

export function maxExercisesForSession(minutes: number, goal: Goal): number {
  const minsPerExercise =
    goal === 'strength' ? 11 : goal === 'hypertrophy' ? 9 : 8;
  return Math.max(3, Math.min(7, Math.round(minutes / minsPerExercise)));
}

export function filterByFocus<T extends { muscle_group: string; pattern: string; mobility_value?: number }>(
  exercises: T[],
  focus?: Focus | null,
): T[] {
  if (!focus || focus === 'full_body') {
    const main = exercises.filter((e) => !e.pattern.endsWith('_mobility'));
    return main.length >= 4 ? main : exercises;
  }

  switch (focus) {
    case 'upper':
      return exercises.filter((e) => ['chest', 'back', 'shoulders', 'arms'].includes(e.muscle_group));
    case 'lower':
    case 'legs':
      return exercises.filter((e) => e.muscle_group === 'legs');
    case 'push':
      return exercises.filter(
        (e) =>
          e.muscle_group === 'chest' ||
          e.muscle_group === 'shoulders' ||
          (e.muscle_group === 'arms' && e.pattern === 'extension'),
      );
    case 'pull':
      return exercises.filter(
        (e) =>
          e.muscle_group === 'back' ||
          (e.muscle_group === 'arms' && e.pattern === 'curl'),
      );
    case 'chest_triceps':
      return exercises.filter(
        (e) =>
          e.muscle_group === 'chest' ||
          (e.muscle_group === 'arms' && e.pattern === 'extension') ||
          (e.muscle_group === 'core' && ['anti_extension', 'flexion'].includes(e.pattern)),
      );
    case 'back_biceps':
      return exercises.filter(
        (e) =>
          e.muscle_group === 'back' ||
          (e.muscle_group === 'arms' && e.pattern === 'curl'),
      );
    case 'shoulders_arms':
      return exercises.filter((e) => e.muscle_group === 'shoulders' || e.muscle_group === 'arms');
    case 'chest_back':
      return exercises.filter((e) => e.muscle_group === 'chest' || e.muscle_group === 'back');
    case 'legs_core':
      return exercises.filter((e) => e.muscle_group === 'legs' || e.muscle_group === 'core');
    case 'upper_conditioning':
      return exercises.filter(
        (e) =>
          ['chest', 'back', 'shoulders', 'arms'].includes(e.muscle_group) ||
          ['cardio', 'steady_cardio', 'conditioning', 'plyometric'].includes(e.pattern),
      );
    case 'lower_mobility':
      return exercises.filter(
        (e) =>
          e.muscle_group === 'legs' ||
          e.pattern.endsWith('_mobility') ||
          (e.mobility_value ?? 0) >= 6,
      );
    case 'core':
      return exercises.filter((e) => e.muscle_group === 'core');
    case 'cardio':
      return exercises.filter((e) =>
        ['cardio', 'steady_cardio', 'conditioning', 'plyometric'].includes(e.pattern),
      );
    case 'mobility':
      return exercises.filter(
        (e) => e.pattern.endsWith('_mobility') || (e.mobility_value ?? 0) >= 6,
      );
    default:
      return exercises;
  }
}

export function recentMuscles(
  sessions: { started_at: string; sets: { muscle_group: string }[] }[],
  now = Date.now(),
  hours = 48,
): Set<string> {
  const since = now - hours * 3_600_000;
  return new Set(
    sessions
      .filter((s) => Date.parse(s.started_at) >= since)
      .flatMap((s) => s.sets.map((x) => x.muscle_group)),
  );
}

export function generateWorkout<T extends Exercise>(exercises: T[], options: Options) {
  const { goal, secondaryGoal, minutes, recentMuscles: recent, trace } = options;
  const maxItems = maxExercisesForSession(minutes, goal);

  const baseScore = (e: T) =>
    secondaryGoal ? 2 * e[`${goal}_value`] + e[`${secondaryGoal}_value`] : e[`${goal}_value`];

  const scored = exercises.map((e) => {
    const base = baseScore(e);
    return { ...e, value: recent?.has(e.muscle_group) ? Math.round(base / 2) : base };
  });

  const summarise = (plan: typeof scored) => ({
    exercises: plan,
    minutes: plan.reduce((sum, e) => sum + e.minutes, 0),
    score: plan.reduce((sum, e) => sum + e.value, 0),
  });

  if (!trace) {
    return {
      optimal: summarise(knapsack(scored, minutes, maxItems)),
      greedy: summarise(greedy(scored, minutes, maxItems)),
    };
  }

  const events: KnapsackTraceEvent[] = [];
  const optimalPlan = knapsack(scored, minutes, maxItems, (ev) => events.push(ev));
  const candidates: WorkoutTraceCandidate[] = scored.map((e) => {
    const extra = e as T & { equipment?: string; level?: string };
    return {
      id: e.id,
      name: e.name,
      muscle_group: e.muscle_group,
      pattern: e.pattern,
      equipment: extra.equipment,
      level: extra.level,
      minutes: e.minutes,
      base_value: baseScore(e),
      value: e.value,
      fatigued_48h: Boolean(recent?.has(e.muscle_group)),
    };
  });

  return {
    optimal: summarise(optimalPlan),
    greedy: summarise(greedy(scored, minutes, maxItems)),
    trace: {
      maxItems,
      candidates,
      events,
    } satisfies WorkoutTrace,
  };
}
