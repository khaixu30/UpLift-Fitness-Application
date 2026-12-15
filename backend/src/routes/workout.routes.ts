import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool';
import { filterByFocus, generateWorkout } from '../algorithms/workout';
import { recommendSplit, selectTodaysFocus } from '../algorithms/split';
import {
  formatPlanItems,
  getGoalPrescription,
  getLastTrainedFocus,
  getRecentMuscleSet,
  getRecentWeightsMap,
  getUserAllowedExercises,
  getUserLimitations,
} from '../services/prescription.service';
import type { Goal } from '../algorithms/types';

const FOCUS_ENUM = z.enum([
  'full_body',
  'upper',
  'lower',
  'push',
  'pull',
  'legs',
  'core',
  'cardio',
  'mobility',
  'chest_triceps',
  'back_biceps',
  'shoulders_arms',
  'chest_back',
  'legs_core',
  'upper_conditioning',
  'lower_mobility',
]);

const body = z.object({
  minutes: z.number().int().min(5).max(180),
  focus: FOCUS_ENUM.optional(),
  routine_id: z.number().int().positive().optional(),
});

export const workoutsRouter = Router();

workoutsRouter.post('/generate', async (req, res) => {
  const { minutes, focus, routine_id } = body.parse(req.body);
  const userId = res.locals.userId;

  const profile = (await pool.query('SELECT * FROM profiles WHERE user_id = $1', [userId])).rows[0];
  if (!profile) return void res.status(400).json({ error: 'Set up your profile first' });

  const [goalRow, recentWeights, recentMuscles, limitations] = await Promise.all([
    getGoalPrescription(profile.goal),
    getRecentWeightsMap(userId),
    getRecentMuscleSet(userId),
    getUserLimitations(userId),
  ]);

  if (routine_id) {
    const routineRes = await pool.query('SELECT * FROM routines WHERE id = $1 AND user_id = $2', [
      routine_id,
      userId,
    ]);
    const routine = routineRes.rows[0];
    if (!routine) return void res.status(404).json({ error: 'Routine not found' });

    const exRes = await pool.query('SELECT * FROM exercises WHERE id = ANY($1::int[])', [routine.exercise_ids]);
    const byId = new Map(exRes.rows.map((e) => [e.id, e]));
    const ordered = (routine.exercise_ids as number[])
      .map((id) => byId.get(id))
      .filter((e): e is NonNullable<typeof e> => Boolean(e));

    const goalField = `${profile.goal as Goal}_value`;
    const scoredRoutine = ordered.map((e) => ({
      ...e,
      value: Number(e[goalField] ?? 0),
    }));
    const items = formatPlanItems(scoredRoutine, goalRow, recentWeights);
    const totalMinutes = ordered.reduce((sum, e) => sum + e.minutes, 0);
    const score = scoredRoutine.reduce((sum, e) => sum + e.value, 0);

    return void res.json({
      minutes,
      total_minutes: totalMinutes,
      dp_score: score,
      greedy_score: score,
      greedy_minutes: totalMinutes,
      plan_day_id: null,
      resolved_focus: 'routine',
      split_id: 'routine',
      split_label: routine.name,
      split_focuses: ['routine'],
      split_reason: `Saved routine: ${routine.name}`,
      items,
      greedy_items: items,
      candidate_count: ordered.length,
    });
  }

  const splitRec = recommendSplit({
    goal: profile.goal,
    secondaryGoal: profile.secondary_goal,
    level: profile.level,
    equipment: profile.equipment,
    daysPerWeek: profile.days_per_week,
    limitations,
  });

  const lastFocus = await getLastTrainedFocus(userId, splitRec.focuses);

  const autoPick = selectTodaysFocus({
    goal: profile.goal,
    secondaryGoal: profile.secondary_goal,
    level: profile.level,
    equipment: profile.equipment,
    daysPerWeek: profile.days_per_week,
    limitations,
    recentMuscles,
    lastFocus,
  });

  const resolvedFocus = focus ?? autoPick.focus;
  const splitReason = focus
    ? `Custom focus: ${focus.replace(/_/g, ' ')}`
    : `${autoPick.split.reason}`;

  const allAllowed = await getUserAllowedExercises(userId, profile.equipment, profile.level);
  const filtered = filterByFocus(allAllowed, resolvedFocus);
  const poolExercises = filtered.length >= 3 ? filtered : allAllowed;

  const result = generateWorkout(poolExercises, {
    goal: profile.goal,
    secondaryGoal: profile.secondary_goal,
    minutes,
    recentMuscles,
  });

  res.json({
    minutes,
    total_minutes: result.optimal.minutes,
    dp_score: result.optimal.score,
    greedy_score: result.greedy.score,
    greedy_minutes: result.greedy.minutes,
    plan_day_id: null,
    resolved_focus: resolvedFocus,
    split_id: autoPick.split.splitId,
    split_label: autoPick.split.label,
    split_focuses: autoPick.split.focuses,
    split_reason: splitReason,
    items: formatPlanItems(result.optimal.exercises, goalRow, recentWeights),
    greedy_items: formatPlanItems(result.greedy.exercises, goalRow, recentWeights),
    candidate_count: poolExercises.length,
  });
});
