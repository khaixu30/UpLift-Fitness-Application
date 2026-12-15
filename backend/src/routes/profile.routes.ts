import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool';

const goal = z.enum(['strength', 'hypertrophy', 'fat_loss', 'endurance', 'mobility', 'general_fitness']);

const profile = z.object({
  goal,
  secondary_goal: goal.nullable().optional(), // omit to keep, null to clear
  level: z.enum(['beginner', 'intermediate', 'advanced']),
  equipment: z.enum(['none', 'dumbbells', 'gym']),
  default_minutes: z.number().int().min(5).max(180),
  days_per_week: z.number().int().min(1).max(7).optional(),
  limitations: z.array(z.enum(['legs', 'back', 'chest', 'shoulders', 'arms', 'core', 'full_body'])).optional(),
}).refine((p) => p.secondary_goal !== p.goal, {
  message: 'Secondary goal must differ from the main goal',
  path: ['secondary_goal'],
});

const selectProfile = `
  SELECT p.*, ARRAY(SELECT muscle_group FROM user_limitations l WHERE l.user_id = p.user_id ORDER BY 1) AS limitations
  FROM profiles p WHERE p.user_id = $1`;

export const profileRouter = Router();

profileRouter.get('/', async (_req, res) => {
  const { rows } = await pool.query(selectProfile, [res.locals.userId]);
  res.json(rows[0] ?? null);
});

profileRouter.put('/', async (req, res) => {
  const p = profile.parse(req.body);
  const userId = res.locals.userId;
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    await db.query(
      `INSERT INTO profiles (user_id, goal, level, equipment, default_minutes, secondary_goal, days_per_week)
       VALUES ($1, $2, $3, $4, $5, $6, COALESCE($7::int, 3))
       ON CONFLICT (user_id) DO UPDATE SET
         goal = $2, level = $3, equipment = $4, default_minutes = $5,
         secondary_goal = NULLIF(CASE WHEN $8::boolean THEN $6 ELSE profiles.secondary_goal END, $2),
         days_per_week = COALESCE($7::int, profiles.days_per_week)`,
      [userId, p.goal, p.level, p.equipment, p.default_minutes,
       p.secondary_goal ?? null, p.days_per_week ?? null, p.secondary_goal !== undefined],
    );
    if (p.limitations) {
      await db.query('DELETE FROM user_limitations WHERE user_id = $1', [userId]);
      await db.query(
        'INSERT INTO user_limitations (user_id, muscle_group) SELECT DISTINCT $1::int, unnest($2::text[])',
        [userId, p.limitations],
      );
    }
    const { rows } = await db.query(selectProfile, [userId]);
    await db.query('COMMIT');
    res.json(rows[0]);
  } catch (err) {
    await db.query('ROLLBACK');
    throw err;
  } finally {
    db.release();
  }
});