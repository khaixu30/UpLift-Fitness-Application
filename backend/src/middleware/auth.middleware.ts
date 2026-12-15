import { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { config } from '../config';

export const signToken = (userId: number) =>
  jwt.sign({ userId }, config.jwtSecret, { expiresIn: '7d' });

export const requireAuth: RequestHandler = (req, res, next) => {
  const token = req.headers.authorization?.replace(/^Bearer /, '');
  try {
    const payload = jwt.verify(token ?? '', config.jwtSecret) as { userId: number };
    res.locals.userId = payload.userId;
    next();
  } catch {
    res.status(401).json({ error: 'Login required' });
  }
};
