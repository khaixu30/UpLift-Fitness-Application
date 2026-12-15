import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool';

const routine = z.object({
  name: z.string().trim().min(1).max(60),
  exercise_ids: z.array(z.number().int().positive()).min(1).max(30),
});

export const routinesRouter = Router();

routinesRouter.get('/', async (_req, res) => {
  const { rows } = await pool.query('SELECT * FROM routines WHERE user_id = $1 ORDER BY id DESC', [res.locals.userId]);
  res.json(rows);
});

routinesRouter.post('/', async (req, res) => {
  const r = routine.parse(req.body);
  const { rows } = await pool.query(
    'INSERT INTO routines (user_id, name, exercise_ids) VALUES ($1,$2,$3) RETURNING *',
    [res.locals.userId, r.name, r.exercise_ids],
  );
  res.status(201).json(rows[0]);
});

routinesRouter.delete('/:id', async (req, res) => {
  const id = z.coerce.number().int().positive().parse(req.params.id);
  const { rowCount } = await pool.query('DELETE FROM routines WHERE id = $1 AND user_id = $2', [
    id,
    res.locals.userId,
  ]);
  if (!rowCount) return void res.status(404).json({ error: 'Routine not found' });
  res.status(204).end();
});
