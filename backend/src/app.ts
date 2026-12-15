import express from 'express';
import cors from 'cors';
import { requireAuth } from './middleware/auth.middleware';
import { errorHandler } from './middleware/error.middleware';
import { authRouter } from './routes/auth.routes';
import { profileRouter } from './routes/profile.routes';
import { exercisesRouter } from './routes/exercises.routes';
import { sessionsRouter } from './routes/session.routes';
import { statsRouter, leaderboardRouter } from './routes/stats.routes';
import { routinesRouter } from './routes/routines.routes';
import { workoutsRouter } from './routes/workout.routes';
import { availabilityRouter } from './routes/availability.routes';
import { plansRouter } from './routes/plans.routes';
import { goalsRouter } from './routes/goals.routes';

export const app = express();

app.use(cors());
app.use(express.json({ limit: '100kb' }));

app.get('/health', (_req, res) => {
  res.json({ ok: true });
});
app.use('/auth', authRouter);

app.use(requireAuth); // everything below is secured by requireAuth
app.use('/goals', goalsRouter);
app.use('/profile', profileRouter);
app.use('/exercises', exercisesRouter);
app.use('/sessions', sessionsRouter);
app.use('/stats', statsRouter);
app.use('/leaderboard', leaderboardRouter);
app.use('/routines', routinesRouter);
app.use('/workouts', workoutsRouter);
app.use('/availability', availabilityRouter);
app.use('/plans', plansRouter);
app.use(errorHandler);
