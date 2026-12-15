import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool';
import { maxSlots, toMinutes } from '../algorithms/intervals';

const time = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/);
const slot = z
  .object({ day_of_week: z.number().int().min(1).max(7), start_time: time, end_time: time })
  .refine((s) => s.start_time < s.end_time, { message: 'End must be after start' });

export const availabilityRouter = Router();

availabilityRouter.get('/', async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT id, user_id, day_of_week, to_char(start_time, 'HH24:MI') AS start_time, to_char(end_time, 'HH24:MI') AS end_time
     FROM availability_slots WHERE user_id = $1 ORDER BY day_of_week, start_time`,
    [res.locals.userId],
  );
  res.json(rows);
});

availabilityRouter.post('/', async (req, res) => {
  const s = slot.parse(req.body);
  const { rows } = await pool.query(
    `INSERT INTO availability_slots (user_id, day_of_week, start_time, end_time)
     VALUES ($1,$2,$3,$4)
     RETURNING id, user_id, day_of_week, to_char(start_time, 'HH24:MI') AS start_time, to_char(end_time, 'HH24:MI') AS end_time`,
    [res.locals.userId, s.day_of_week, s.start_time, s.end_time],
  );
  res.status(201).json(rows[0]);
});

availabilityRouter.delete('/:id', async (req, res) => {
  const id = z.coerce.number().int().positive().parse(req.params.id);
  const { rowCount } = await pool.query('DELETE FROM availability_slots WHERE id = $1 AND user_id = $2', [
    id,
    res.locals.userId,
  ]);
  if (!rowCount) return void res.status(404).json({ error: 'Slot not found' });
  res.status(204).end();
});

// The most non-overlapping slots for each weekday (Interval Scheduling)
availabilityRouter.get('/best', async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT id, user_id, day_of_week, to_char(start_time, 'HH24:MI') AS start_time, to_char(end_time, 'HH24:MI') AS end_time
     FROM availability_slots WHERE user_id = $1 ORDER BY day_of_week, start_time`,
    [res.locals.userId],
  );
  const best = [1, 2, 3, 4, 5, 6, 7].flatMap((day) =>
    maxSlots(
      rows
        .filter((r) => r.day_of_week === day)
        .map((r) => ({ ...r, start: toMinutes(r.start_time), end: toMinutes(r.end_time) })),
    ),
  );
  res.json(best);
});
