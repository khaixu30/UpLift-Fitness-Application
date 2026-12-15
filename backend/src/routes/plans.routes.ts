import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool';
import { filterByFocus, generateWorkout } from '../algorithms/workout';
import { recommendSplit } from '../algorithms/split';
import { maxSlots, toMinutes } from '../algorithms/intervals';
import {
  formatPlanItems,
  getGoalPrescription,
  getRecentWeightsMap,
  getUserAllowedExercises,
  getUserLimitations,
} from '../services/prescription.service';

const generatePlanSchema = z.object({
  weeks: z.number().int().min(1).max(16).default(4),
  split: z
    .enum([
      'auto',
      'full_body',
      'upper_lower',
      'body_part_4day',
      'antagonist_split',
      'phul_hybrid',
      'ppl',
    ])
    .default('auto'),
  name: z.string().trim().min(1).max(60).optional(),
});

function pickTrainingDays(daysPerWeek: number, slotDays: number[]): number[] {
  const unique = Array.from(new Set(slotDays)).sort((a, b) => a - b);
  if (unique.length >= daysPerWeek) return unique.slice(0, daysPerWeek);
  const defaults = [1, 3, 5, 2, 4, 6, 7];
  for (const d of defaults) {
    if (unique.length >= daysPerWeek) break;
    if (!unique.includes(d)) unique.push(d);
  }
  return unique.sort((a, b) => a - b);
}

async function loadActivePlan(userId: number) {
  const planRes = await pool.query(
    'SELECT * FROM workout_plans WHERE user_id = $1 AND is_active = true LIMIT 1',
    [userId],
  );
  const plan = planRes.rows[0];
  if (!plan) return null;

  const daysRes = await pool.query(
    `SELECT d.*,
       EXISTS (SELECT 1 FROM sessions s WHERE s.plan_day_id = d.id AND s.user_id = $2) AS completed,
       COALESCE(
         (SELECT json_agg(json_build_object(
           'id', pe.id,
           'exercise_id', e.id,
           'position', pe.position,
           'sets', pe.sets,
           'reps_min', pe.reps_min,
           'reps_max', pe.reps_max,
           'rest_seconds', pe.rest_seconds,
           'target_weight', pe.target_weight::float,
           'exercise', row_to_json(e.*)
         ) ORDER BY pe.position)
         FROM plan_exercises pe
         JOIN exercises e ON e.id = pe.exercise_id
         WHERE pe.plan_day_id = d.id),
         '[]'
       ) AS exercises
     FROM plan_days d
     WHERE d.plan_id = $1
     ORDER BY d.week_no, d.day_no`,
    [plan.id, userId],
  );

  return { ...plan, days: daysRes.rows };
}

export const plansRouter = Router();

plansRouter.get('/recommend-split', async (_req, res) => {
  const userId = res.locals.userId;
  const profile = (await pool.query('SELECT * FROM profiles WHERE user_id = $1', [userId])).rows[0];
  if (!profile) return void res.status(400).json({ error: 'Set up your profile first' });
  const limitations = await getUserLimitations(userId);
  const rec = recommendSplit({
    goal: profile.goal,
    secondaryGoal: profile.secondary_goal,
    level: profile.level,
    equipment: profile.equipment,
    daysPerWeek: profile.days_per_week,
    limitations,
  });
  res.json(rec);
});

plansRouter.get('/active', async (_req, res) => {
  const active = await loadActivePlan(res.locals.userId);
  res.json(active);
});

plansRouter.post('/generate', async (req, res) => {
  const input = generatePlanSchema.parse(req.body ?? {});
  const userId = res.locals.userId;

  const profile = (await pool.query('SELECT * FROM profiles WHERE user_id = $1', [userId])).rows[0];
  if (!profile) return void res.status(400).json({ error: 'Set up your profile first' });

  const [goalRow, weights, allowedExercises, slotRows, limitations] = await Promise.all([
    getGoalPrescription(profile.goal),
    getRecentWeightsMap(userId),
    getUserAllowedExercises(userId, profile.equipment, profile.level),
    pool.query(
      `SELECT day_of_week, to_char(start_time, 'HH24:MI') AS start_time, to_char(end_time, 'HH24:MI') AS end_time
       FROM availability_slots WHERE user_id = $1 ORDER BY day_of_week, start_time`,
      [userId],
    ),
    getUserLimitations(userId),
  ]);

  const bestSlots = [1, 2, 3, 4, 5, 6, 7].flatMap((day) =>
    maxSlots(
      slotRows.rows
        .filter((r) => r.day_of_week === day)
        .map((r) => ({ ...r, start: toMinutes(r.start_time), end: toMinutes(r.end_time) })),
    ),
  );

  const slotMinutesByDay = new Map<number, number>();
  for (const s of bestSlots) {
    const dur = Math.max(10, Math.min(180, s.end - s.start));
    const current = slotMinutesByDay.get(s.day_of_week) ?? 0;
    if (dur > current) slotMinutesByDay.set(s.day_of_week, dur);
  }

  const daysPerWeek = profile.days_per_week;
  const chosenWeekdays = pickTrainingDays(
    daysPerWeek,
    bestSlots.map((s) => s.day_of_week),
  );

  const recommendation = recommendSplit({
    goal: profile.goal,
    secondaryGoal: profile.secondary_goal,
    level: profile.level,
    equipment: profile.equipment,
    daysPerWeek,
    limitations,
    requestedSplit: input.split,
  });
  const focuses = recommendation.focuses;
  const planName = input.name ?? `${input.weeks}-Week ${recommendation.label}`;

  const now = new Date();
  const jsDay = now.getDay();
  const mondayOffset = jsDay === 0 ? -6 : 1 - jsDay;
  const week1Monday = new Date(now);
  week1Monday.setDate(now.getDate() + mondayOffset);

  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    await db.query('UPDATE workout_plans SET is_active = false WHERE user_id = $1 AND is_active = true', [
      userId,
    ]);

    const planInsert = await db.query(
      `INSERT INTO workout_plans (user_id, name, goal, weeks, days_per_week, is_active)
       VALUES ($1,$2,$3,$4,$5,true) RETURNING *`,
      [userId, planName, profile.goal, input.weeks, daysPerWeek],
    );
    const planId = planInsert.rows[0].id;

    let focusCursor = 0;
    for (let weekNo = 1; weekNo <= input.weeks; weekNo++) {
      const isDeload = input.weeks >= 4 && weekNo % 4 === 0;
      for (const weekday of chosenWeekdays) {
        const focus = focuses[focusCursor % focuses.length];
        focusCursor++;

        const baseMinutes = slotMinutesByDay.get(weekday) ?? profile.default_minutes;
        const targetMinutes = Math.max(
          10,
          Math.min(180, isDeload ? Math.round(baseMinutes * 0.75) : baseMinutes),
        );

        const dateObj = new Date(week1Monday);
        dateObj.setDate(week1Monday.getDate() + (weekNo - 1) * 7 + (weekday - 1));
        const scheduledDate = dateObj.toISOString().slice(0, 10);

        const dayInsert = await db.query(
          `INSERT INTO plan_days (plan_id, week_no, day_no, focus, target_minutes, is_deload, scheduled_date)
           VALUES ($1,$2,$3,$4,$5,$6,$7) RETURNING id`,
          [planId, weekNo, weekday, focus, targetMinutes, isDeload, scheduledDate],
        );
        const planDayId = dayInsert.rows[0].id;

        const poolForDay = filterByFocus(allowedExercises, focus);
        const generated = generateWorkout(poolForDay.length >= 3 ? poolForDay : allowedExercises, {
          goal: profile.goal,
          secondaryGoal: profile.secondary_goal,
          minutes: targetMinutes,
        });
        const items = formatPlanItems(generated.optimal.exercises, goalRow, weights, isDeload);

        for (let i = 0; i < items.length; i++) {
          const item = items[i];
          await db.query(
            `INSERT INTO plan_exercises (plan_day_id, exercise_id, position, sets, reps_min, reps_max, rest_seconds, target_weight)
             VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
            [
              planDayId,
              item.exercise.id,
              i + 1,
              item.sets,
              item.reps_min,
              item.reps_max,
              item.rest_seconds,
              item.target_weight,
            ],
          );
        }
      }
    }

    await db.query('COMMIT');
  } catch (err) {
    await db.query('ROLLBACK');
    throw err;
  } finally {
    db.release();
  }

  const active = await loadActivePlan(userId);
  res.status(201).json({
    ...active,
    split_id: recommendation.splitId,
    split_label: recommendation.label,
    split_reason: recommendation.reason,
  });
});

plansRouter.delete('/:id', async (req, res) => {
  const id = z.coerce.number().int().positive().parse(req.params.id);
  const { rowCount } = await pool.query('DELETE FROM workout_plans WHERE id = $1 AND user_id = $2', [
    id,
    res.locals.userId,
  ]);
  if (!rowCount) return void res.status(404).json({ error: 'Plan not found' });
  res.status(204).end();
});
