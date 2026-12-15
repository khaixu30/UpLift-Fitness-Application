import { ErrorRequestHandler } from 'express';
import { ZodError } from 'zod';

export const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  if (err instanceof ZodError) return void res.status(400).json({ error: 'Invalid input', details: err.issues });
  if (err.code === '23505') return void res.status(409).json({ error: 'Already exists' });
  if (err.code === '23503') return void res.status(400).json({ error: 'Unknown reference' });
  if (err.status && err.status < 500) return void res.status(err.status).json({ error: err.message });
  console.error(err);
  res.status(500).json({ error: 'Server error' });
};
