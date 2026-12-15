import { pool } from '../db/pool';
import { inferFocusFromMuscles } from '../algorithms/split';
import type { Focus } from '../algorithms/workout';

export interface GoalPrescription {
  code: string;
  label: string;
  sets: number;
  reps_min: number;
  reps_max: number;
  rest_seconds: number;
}

const LEVELS = `ARRAY['beginner','intermediate','advanced']`;
const TIERS = `ARRAY['none','dumbbells','gym']`;

export async function getUserAllowedExercises(userId: number, equipment: string, level: string) {
  const { rows } = await pool.query(
    `SELECT e.* FROM exercises e
     WHERE array_position(${TIERS}, e.equipment) <= array_position(${TIERS}, $2)
       AND array_position(${LEVELS}, e.level) <= array_position(${LEVELS}, $3)
       AND NOT EXISTS (SELECT 1 FROM user_limitations l WHERE l.user_id = $1 AND l.muscle_group = e.muscle_group)
     ORDER BY e.name`,
    [userId, equipment, level],
  );
  return rows;
}

export async function getUserLimitations(userId: number): Promise<string[]> {
  const { rows } = await pool.query('SELECT muscle_group FROM user_limitations WHERE user_id = $1', [userId]);
  return rows.map((r) => r.muscle_group);
}

export async function getLastTrainedFocus(userId: number, splitFocuses: Focus[]): Promise<Focus | null> {
  const { rows } = await pool.query(
    `SELECT s.id, pd.focus AS plan_focus,
       ARRAY_REMOVE(ARRAY_AGG(DISTINCT e.muscle_group), NULL) AS muscles
     FROM sessions s
     LEFT JOIN plan_days pd ON pd.id = s.plan_day_id
     LEFT JOIN session_sets x ON x.session_id = s.id
     LEFT JOIN exercises e ON e.id = x.exercise_id
     WHERE s.user_id = $1
     GROUP BY s.id, pd.focus, s.started_at
     ORDER BY s.started_at DESC
     LIMIT 1`,
    [userId],
  );
  const last = rows[0];
  if (!last) return null;
  if (last.plan_focus && splitFocuses.includes(last.plan_focus as Focus)) {
    return last.plan_focus as Focus;
  }
  return inferFocusFromMuscles(last.muscles ?? [], splitFocuses);
}

export async function getRecentMuscleSet(userId: number): Promise<Set<string>> {
  const { rows } = await pool.query(
    `SELECT DISTINCT e.muscle_group FROM sessions s
     JOIN session_sets x ON x.session_id = s.id
     JOIN exercises e ON e.id = x.exercise_id
     WHERE s.user_id = $1 AND s.started_at >= now() - interval '48 hours'`,
    [userId],
  );
  return new Set<string>(rows.map((r) => r.muscle_group));
}

export async function getGoalPrescription(goalCode: string): Promise<GoalPrescription> {
  const { rows } = await pool.query('SELECT * FROM goals WHERE code = $1', [goalCode]);
  return (
    rows[0] ?? {
      code: goalCode,
      label: goalCode,
      sets: 3,
      reps_min: 10,
      reps_max: 12,
      rest_seconds: 60,
    }
  );
}

export async function getRecentWeightsMap(userId: number): Promise<Map<number, number>> {
  const { rows } = await pool.query(
    `SELECT DISTINCT ON (x.exercise_id) x.exercise_id, x.weight::float AS weight
     FROM session_sets x
     JOIN sessions s ON s.id = x.session_id
     WHERE s.user_id = $1 AND x.weight > 0
     ORDER BY x.exercise_id, s.started_at DESC`,
    [userId],
  );
  return new Map(rows.map((r) => [r.exercise_id, Number(r.weight)]));
}

export function defaultWeightForEquipment(equipment: string): number {
  if (equipment === 'dumbbells') return 10;
  if (equipment === 'gym') return 20;
  return 0;
}

export function formatPlanItems<T extends { id: number; equipment: string; value?: number }>(
  exercises: T[],
  goal: GoalPrescription,
  weights: Map<number, number>,
  isDeload = false,
) {
  const sets = isDeload ? Math.max(2, goal.sets - 1) : goal.sets;
  return exercises.map((exercise) => ({
    exercise,
    value: exercise.value ?? 0,
    sets,
    reps_min: goal.reps_min,
    reps_max: goal.reps_max,
    rest_seconds: goal.rest_seconds,
    target_weight: weights.get(exercise.id) ?? defaultWeightForEquipment(exercise.equipment),
  }));
}
