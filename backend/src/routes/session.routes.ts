import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool';

const session = z.object({
  id: z.string().uuid(),
  started_at: z.string().datetime({ offset: true }),
  total_minutes: z.number().int().min(1).max(300),
  plan_day_id: z.number().int().positive().nullable().optional(), // only for planned workouts
  effort_rating: z.number().int().min(1).max(10).nullable().optional(),
  sets: z.array(z.object({
    exercise_id: z.number().int().positive(),
    set_no: z.number().int().min(1).max(50),
    reps: z.number().int().min(0).max(1000),
    weight: z.number().min(0).max(1000).default(0),
  })).max(200),
});

export const sessionsRouter = Router();

sessionsRouter.post('/', async (req, res) => {
  const s = session.parse(req.body);
  // A user may only link a session to a day in their own plan
  if (s.plan_day_id) {
    const owned = await pool.query(
      `SELECT 1 FROM plan_days d JOIN workout_plans w ON w.id = d.plan_id WHERE d.id = $1 AND w.user_id = $2`,
      [s.plan_day_id, res.locals.userId],
    );
    if (!owned.rowCount) return void res.status(400).json({ error: 'Unknown plan day' });
  }
  const db = await pool.connect();
  try {
    await db.query('BEGIN');
    const inserted = await db.query(
      `INSERT INTO sessions (id, user_id, started_at, total_minutes, plan_day_id, effort_rating)
       VALUES ($1,$2,$3,$4,$5,$6) ON CONFLICT (id) DO NOTHING`,
      [s.id, res.locals.userId, s.started_at, s.total_minutes, s.plan_day_id ?? null, s.effort_rating ?? null],
    );
    // A retried upload of the same session must not add its sets twice
    if (inserted.rowCount) {
      for (const x of s.sets) {
        await db.query(
          'INSERT INTO session_sets (session_id, exercise_id, set_no, reps, weight) VALUES ($1,$2,$3,$4,$5)',
          [s.id, x.exercise_id, x.set_no, x.reps, x.weight],
        );
      }
    }
    await db.query('COMMIT');
    res.status(inserted.rowCount ? 201 : 200).json({ id: s.id });
  } catch (err) {
    await db.query('ROLLBACK');
    throw err;
  } finally {
    db.release();
  }
});

sessionsRouter.get('/', async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT s.id, s.started_at, s.total_minutes, s.plan_day_id, s.effort_rating,
       COALESCE(json_agg(json_build_object('exercise_id', e.id, 'name', e.name, 'muscle_group', e.muscle_group,
         'set_no', x.set_no, 'reps', x.reps, 'weight', x.weight) ORDER BY x.id)
         FILTER (WHERE x.id IS NOT NULL), '[]') AS sets
     FROM sessions s
     LEFT JOIN session_sets x ON x.session_id = s.id
     LEFT JOIN exercises e ON e.id = x.exercise_id
     WHERE s.user_id = $1
     GROUP BY s.id ORDER BY s.started_at DESC LIMIT 50`,
    [res.locals.userId],
  );
  res.json(rows);
});