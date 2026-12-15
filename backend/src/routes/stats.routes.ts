import { Router } from 'express';
import { pool } from '../db/pool';
import { config } from '../config';
import { streak } from '../services/streak.service';
import { rankLeaderboard } from '../algorithms/mergesort';

// Start of the current week (Monday) in the app's timezone
const weekStart = `date_trunc('week', now() AT TIME ZONE $1) AT TIME ZONE $1`;

export const statsRouter = Router();
export const leaderboardRouter = Router();

statsRouter.get('/me', async (_req, res) => {
  const userId = res.locals.userId;
  const [week, totals, profileRes, days, today] = await Promise.all([
    pool.query(
      `SELECT COALESCE(SUM(total_minutes),0)::int AS weekly_minutes, COUNT(*)::int AS weekly_workouts
       FROM sessions WHERE user_id = $2 AND started_at >= ${weekStart}`,
      [config.timezone, userId],
    ),
    pool.query(
      `SELECT COALESCE(SUM(total_minutes),0)::int AS total_minutes, COUNT(*)::int AS total_workouts
       FROM sessions WHERE user_id = $1`,
      [userId],
    ),
    pool.query('SELECT default_minutes, days_per_week FROM profiles WHERE user_id = $1', [userId]),
    pool.query(
      `SELECT DISTINCT to_char(started_at AT TIME ZONE $1, 'YYYY-MM-DD') AS day
       FROM sessions WHERE user_id = $2 AND started_at <= now() ORDER BY day DESC`,
      [config.timezone, userId],
    ),
    pool.query(`SELECT to_char(now() AT TIME ZONE $1, 'YYYY-MM-DD') AS day`, [config.timezone]),
  ]);

  const prof = profileRes.rows[0];
  const streakDays = streak(
    days.rows.map((r) => r.day),
    today.rows[0].day,
  );
  const weeklyWorkouts = week.rows[0].weekly_workouts;

  res.json({
    weekly_minutes: week.rows[0].weekly_minutes,
    weekly_target: prof ? prof.default_minutes * prof.days_per_week : 90,
    weekly_workouts: weeklyWorkouts,
    workout_count: weeklyWorkouts,
    total_workouts: totals.rows[0].total_workouts,
    total_minutes: totals.rows[0].total_minutes,
    streak: streakDays,
    streak_days: streakDays,
  });
});

// SQL returns the totals unsorted; merge sort ranks them
leaderboardRouter.get('/week', async (_req, res) => {
  const { rows } = await pool.query(
    `SELECT u.id AS user_id, u.name, SUM(s.total_minutes)::int AS minutes, COUNT(s.id)::int AS workouts
     FROM sessions s JOIN users u ON u.id = s.user_id
     WHERE s.started_at >= ${weekStart} AND s.started_at <= now()
     GROUP BY u.id`,
    [config.timezone],
  );
  const ranked = rankLeaderboard(rows).map((r) => ({
    ...r,
    is_me: r.user_id === res.locals.userId,
  }));
  res.json(ranked);
});
