import { Router } from 'express';
import { pool } from '../db/pool';

export const goalsRouter = Router();

goalsRouter.get('/', async (_req, res) => {
  const { rows } = await pool.query('SELECT * FROM goals ORDER BY code');
  res.json(rows);
});
