import { Router } from 'express';
import { z } from 'zod';
import { pool } from '../db/pool';
import { mergeSort } from '../algorithms/mergesort';

const sortOptions = z.enum([
  'name',
  'minutes',
  'strength_value',
  'fat_loss_value',
  'endurance_value',
  'mobility_value',
  'hypertrophy_value',
  'general_fitness_value',
]);

const query = z.object({
  muscle: z.string().optional(),
  equipment: z.enum(['none', 'dumbbells', 'gym']).optional(),
  level: z.enum(['beginner', 'intermediate', 'advanced']).optional(),
  search: z.string().optional(),
  for_me: z.enum(['true', 'false']).optional(),
  sort: sortOptions.optional(),
});

export const exercisesRouter = Router();

exercisesRouter.get('/', async (req, res) => {
  const q = query.parse(req.query);
  const forUser = q.for_me === 'true' ? res.locals.userId : null;
  const { rows } = await pool.query(
    `SELECT e.* FROM exercises e
     WHERE ($1::text IS NULL OR e.muscle_group = $1)
       AND ($2::text IS NULL OR e.equipment = $2)
       AND ($3::text IS NULL OR e.name ILIKE '%' || $3 || '%')
       AND ($4::text IS NULL OR e.level = $4)
       AND ($5::int IS NULL OR (
         EXISTS (
           SELECT 1 FROM profiles p WHERE p.user_id = $5
             AND array_position(ARRAY['none','dumbbells','gym'], e.equipment)
              <= array_position(ARRAY['none','dumbbells','gym'], p.equipment)
             AND array_position(ARRAY['beginner','intermediate','advanced'], e.level)
              <= array_position(ARRAY['beginner','intermediate','advanced'], p.level)
         )
         AND NOT EXISTS (
           SELECT 1 FROM user_limitations l WHERE l.user_id = $5 AND l.muscle_group = e.muscle_group
         )
       ))
     ORDER BY e.name`,
    [q.muscle ?? null, q.equipment ?? null, q.search ?? null, q.level ?? null, forUser],
  );

  if (q.sort && q.sort !== 'name') {
    const field = q.sort;
    const sorted = mergeSort(rows, (a, b) =>
      field === 'minutes' ? a.minutes - b.minutes : Number(b[field]) - Number(a[field]),
    );
    return void res.json(sorted);
  }

  res.json(rows);
});
