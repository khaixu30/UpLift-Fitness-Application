import { Router } from 'express';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { pool } from '../db/pool';
import { requireAuth, signToken } from '../middleware/auth.middleware';

const credentials = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(72),
});

export const authRouter = Router();

authRouter.post('/register', async (req, res) => {
  const { name, email, password } = credentials.extend({ name: z.string().trim().min(1).max(60) }).parse(req.body);
  const hash = await bcrypt.hash(password, 10);
  const { rows } = await pool.query(
    'INSERT INTO users (name, email, password_hash) VALUES ($1,$2,$3) RETURNING id, name, email',
    [name, email, hash],
  );
  res.status(201).json({ token: signToken(rows[0].id), user: rows[0] });
});

authRouter.post('/login', async (req, res) => {
  const { email, password } = credentials.parse(req.body);
  const { rows } = await pool.query('SELECT * FROM users WHERE email = $1', [email]);
  const user = rows[0];
  if (!user || !(await bcrypt.compare(password, user.password_hash))) {
    return void res.status(401).json({ error: 'Wrong email or password' });
  }
  res.json({ token: signToken(user.id), user: { id: user.id, name: user.name, email: user.email } });
});

authRouter.get('/me', requireAuth, async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT u.id, u.name, u.email, EXISTS (SELECT 1 FROM profiles p WHERE p.user_id = u.id) AS has_profile
     FROM users u WHERE u.id = $1`,
    [res.locals.userId],
  );
  if (!rows[0]) return void res.status(404).json({ error: 'User not found' });
  res.json(rows[0]);
});
