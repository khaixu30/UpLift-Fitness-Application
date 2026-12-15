-- UpLift schema v2. WARNING: the DROP below deletes all data in these tables.
DROP TABLE IF EXISTS session_sets, sessions, plan_exercises, plan_days, workout_plans,
  availability_slots, user_limitations, routines, exercises, profiles, goals, users CASCADE;

CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- Each goal carries its own training prescription
CREATE TABLE goals (
  code TEXT PRIMARY KEY,
  label TEXT NOT NULL,
  sets INT NOT NULL,
  reps_min INT NOT NULL,   -- for timed holds and cardio, the app should use time instead
  reps_max INT NOT NULL,
  rest_seconds INT NOT NULL,
  CHECK (reps_min <= reps_max)
);
INSERT INTO goals VALUES
  ('strength',        'Build strength',   4,  4,  6, 150),
  ('hypertrophy',     'Build muscle',     4,  8, 12,  90),
  ('fat_loss',        'Lose fat',         3, 12, 15,  45),
  ('endurance',       'Improve stamina',  3, 15, 20,  30),
  ('mobility',        'Move better',      2,  8, 10,  20),
  ('general_fitness', 'Stay fit',         3, 10, 12,  60);

CREATE TABLE profiles (
  user_id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  goal TEXT NOT NULL REFERENCES goals(code),
  secondary_goal TEXT REFERENCES goals(code),
  level TEXT NOT NULL CHECK (level IN ('beginner','intermediate','advanced')),
  equipment TEXT NOT NULL CHECK (equipment IN ('none','dumbbells','gym')),
  default_minutes INT NOT NULL CHECK (default_minutes BETWEEN 5 AND 180),
  days_per_week INT NOT NULL DEFAULT 3 CHECK (days_per_week BETWEEN 1 AND 7)
);

-- Muscle groups to leave out of plans (injury or preference)
CREATE TABLE user_limitations (
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  muscle_group TEXT NOT NULL,
  PRIMARY KEY (user_id, muscle_group)
);

CREATE TABLE exercises (
  id SERIAL PRIMARY KEY,
  name TEXT NOT NULL UNIQUE,
  muscle_group TEXT NOT NULL,
  pattern TEXT NOT NULL,
  equipment TEXT NOT NULL CHECK (equipment IN ('none','dumbbells','gym')),
  level TEXT NOT NULL CHECK (level IN ('beginner','intermediate','advanced')),
  minutes INT NOT NULL CHECK (minutes > 0),
  strength_value INT NOT NULL,
  fat_loss_value INT NOT NULL,
  endurance_value INT NOT NULL,
  mobility_value INT NOT NULL DEFAULT 1,
  -- Estimated from the base scores, filled in automatically
  hypertrophy_value INT GENERATED ALWAYS AS ((strength_value * 2 + endurance_value) / 3) STORED,
  general_fitness_value INT GENERATED ALWAYS AS ((strength_value + fat_loss_value + endurance_value) / 3) STORED
);

CREATE TABLE routines (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  exercise_ids INT[] NOT NULL
);

-- Multi-week program: plan -> days -> exercises
CREATE TABLE workout_plans (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  goal TEXT NOT NULL REFERENCES goals(code),
  weeks INT NOT NULL CHECK (weeks BETWEEN 1 AND 16),
  days_per_week INT NOT NULL CHECK (days_per_week BETWEEN 1 AND 7),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX one_active_plan ON workout_plans(user_id) WHERE is_active;

CREATE TABLE plan_days (
  id SERIAL PRIMARY KEY,
  plan_id INT NOT NULL REFERENCES workout_plans(id) ON DELETE CASCADE,
  week_no INT NOT NULL CHECK (week_no > 0),
  day_no INT NOT NULL CHECK (day_no BETWEEN 1 AND 7),
  focus TEXT NOT NULL CHECK (focus IN (
    'full_body','upper','lower','push','pull','legs','core','cardio','mobility',
    'chest_triceps','back_biceps','shoulders_arms','chest_back','legs_core',
    'upper_conditioning','lower_mobility'
  )),
  target_minutes INT NOT NULL CHECK (target_minutes BETWEEN 5 AND 180),
  is_deload BOOLEAN NOT NULL DEFAULT false,
  scheduled_date DATE,
  UNIQUE (plan_id, week_no, day_no)
);

CREATE TABLE plan_exercises (
  id SERIAL PRIMARY KEY,
  plan_day_id INT NOT NULL REFERENCES plan_days(id) ON DELETE CASCADE,
  exercise_id INT NOT NULL REFERENCES exercises(id),
  position INT NOT NULL,
  sets INT NOT NULL CHECK (sets > 0),
  reps_min INT NOT NULL,
  reps_max INT NOT NULL,
  rest_seconds INT NOT NULL,
  target_weight NUMERIC(6,2),
  CHECK (reps_min <= reps_max),
  UNIQUE (plan_day_id, position)
);

-- Free time per weekday (1 = Monday), input for interval scheduling and reminders
CREATE TABLE availability_slots (
  id SERIAL PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  day_of_week INT NOT NULL CHECK (day_of_week BETWEEN 1 AND 7),
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  CHECK (start_time < end_time)
);

CREATE TABLE sessions (
  id UUID PRIMARY KEY,
  user_id INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  plan_day_id INT REFERENCES plan_days(id) ON DELETE SET NULL,
  started_at TIMESTAMPTZ NOT NULL,
  total_minutes INT NOT NULL CHECK (total_minutes BETWEEN 1 AND 300),
  effort_rating INT CHECK (effort_rating BETWEEN 1 AND 10)
);

CREATE TABLE session_sets (
  id SERIAL PRIMARY KEY,
  session_id UUID NOT NULL REFERENCES sessions(id) ON DELETE CASCADE,
  exercise_id INT NOT NULL REFERENCES exercises(id),
  set_no INT NOT NULL,
  reps INT NOT NULL,
  weight NUMERIC(6,2) NOT NULL DEFAULT 0
);

CREATE INDEX sessions_user_time ON sessions(user_id, started_at DESC);
CREATE INDEX session_sets_session ON session_sets(session_id);

-- Mobility exercises (the other exercises come from seed.sql)
INSERT INTO exercises (name, muscle_group, pattern, equipment, level, minutes,
  strength_value, fat_loss_value, endurance_value, mobility_value) VALUES
  ('Cat-Cow',                 'back',      'spine_mobility',    'none', 'beginner',     3, 1, 2, 2,  8),
  ('World''s Greatest Stretch','full_body', 'full_mobility',     'none', 'beginner',     4, 2, 2, 3, 10),
  ('Hip Flexor Stretch',      'legs',      'hip_mobility',      'none', 'beginner',     3, 1, 1, 1,  8),
  ('Thoracic Rotation',       'back',      'thoracic_mobility', 'none', 'beginner',     3, 1, 1, 2,  8),
  ('Shoulder Circles',        'shoulders', 'shoulder_mobility', 'none', 'beginner',     3, 1, 1, 2,  7),
  ('Deep Squat Hold',         'legs',      'ankle_mobility',    'none', 'intermediate', 3, 3, 2, 3,  9);