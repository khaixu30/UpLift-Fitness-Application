# UpLift — Fitness Application

UpLift is a full-stack mobile and web fitness application built around classic **Design and Analysis of Algorithms (DAA)** techniques. It pairs an **Express + TypeScript + PostgreSQL** backend with an **Expo (React Native) + Expo Router** frontend to generate optimal workouts via Dynamic Programming, visualize the live Knapsack DP execution in real time, schedule multi-week training programs, rank weekly leaderboards, and manage athlete availability.

---

## Table of Contents

- [Features](#features)
- [Tech Stack](#tech-stack)
- [Workout Engine (Interactive Knapsack Visualization)](#workout-engine-interactive-knapsack-visualization)
- [Project Structure](#project-structure)
- [Component Breakdown](#component-breakdown)
  - [Backend (`backend/`)](#backend-backend)
  - [Algorithms (`backend/src/algorithms/`)](#algorithms-backendsrcalgorithms)
  - [Frontend (`frontend/`)](#frontend-frontend)
- [API Overview](#api-overview)
- [Design Tokens](#design-tokens)
- [Setup From Scratch](#setup-from-scratch)
  - [Prerequisites](#prerequisites)
  - [1. Database Setup (PostgreSQL)](#1-database-setup-postgresql)
  - [2. Backend Setup](#2-backend-setup)
  - [3. Frontend Setup](#3-frontend-setup)
- [Running the Project](#running-the-project)
  - [Start the Backend](#start-the-backend)
  - [Start the Frontend](#start-the-frontend)
  - [Verification & Checks](#verification--checks)
- [Building the Project](#building-the-project)
  - [Backend Typecheck & Production Execution](#backend-typecheck--production-execution)
  - [Frontend Web Export](#frontend-web-export)
  - [Frontend Native Builds (Android / iOS)](#frontend-native-builds-android--ios)
- [Troubleshooting](#troubleshooting)

---

## Features

- **Optimal Workout Generation (Grouped 0/1 Knapsack DP):** Maximizes goal-weighted exercise value within available time capacity `W`, enforces at most 1 exercise per movement pattern `G`, caps total exercises at `K`, respects injury/muscle exclusions, and halves scores for muscle groups trained in the last 48 hours.
- **Interactive Workout Engine (`/workout/engine`):** Real-time, step-by-step algorithm laboratory visualizing the actual instrumented backend Knapsack DP matrix, candidate exercise states, include-vs-exclude comparisons, backtracking path, and final workout summary.
- **Multi-Week Training Programs:** Generates 1–16 week structured training splits with automatic 4th-week deloads and non-overlapping weekly availability integration.
- **DAA Lab (`Lab` Tab):** Compares Knapsack DP against a Greedy value-density baseline, inspects split scoring, runs Merge Sort leaderboard/exercise sorting, and optimizes availability windows via Interval Scheduling.
- **Active Workout Runner & Offline Queue:** Circular SVG rest timer with audio/haptic buzzers, per-set reps and weight logging, and idempotent UUID-based offline session queuing.

---

## Tech Stack

- **Backend:** Node.js, Express 5 (`express`), TypeScript, PostgreSQL (`pg`), Zod (`zod`), JWT (`jsonwebtoken`), `bcryptjs`, `tsx`
- **Frontend:** Expo (`~58.1.3`), React (`19.3.0`), React Native (`0.88.2`), Expo Router (`~58.1.0` with `typedRoutes` and `reactCompiler`), TypeScript, `react-native-reanimated` (`4.7.1`), `react-native-svg` (`15.16.0`), `expo-secure-store`, `@react-native-async-storage/async-storage`, `expo-audio`, `expo-haptics`
- **Database:** PostgreSQL (12 relational tables + 6 goal presets + 405 total seeded exercises across `Schema.sql` and `Seed.sql`)

---

## Workout Engine (Interactive Knapsack Visualization)

UpLift includes an embedded **Workout Engine** screen (`/workout/engine`) that instruments the real backend Knapsack DP execution without altering or duplicating algorithm logic.

```mermaid
flowchart LR
    A["1. User Profile & Goals"] --> B["2. Exercise Filtering"]
    B --> C["3. Candidate Exercises"]
    C --> D["4. Knapsack DP Processing"]
    D --> E["5. Backtracking"]
    E --> F["6. Optimized Workout"]
```

### Algorithm Instrumentation
- **`knapsack(items, capacity, maxItems, onTrace?)`** in `backend/src/algorithms/knapsack.ts` accepts an optional `KnapsackTraceCollector` callback.
- When `trace` is disabled (ordinary workout generation and multi-week plan creation), no trace events are allocated or emitted.
- When `trace: true` is passed to `POST /workouts/generate`, the backend records the exact ordered event stream:
  - `initialization` — DP table dimensions `dp[effectiveK + 1][W + 1]`, pattern groups, and capacities.
  - `skip_capacity` — Candidate exercises skipped because `minutes <= 0` or `minutes > W`.
  - `item_limit_constraint` — Cardinality cap `K` bounding rows during setup or stopping backtracking at `k = 0`.
  - `pattern_constraint` — Entering pattern group `g`, enforcing at most 1 exercise per movement pattern.
  - `consider_exercise` — Evaluating a candidate exercise within its pattern group.
  - `compare_include_exclude` — Comparing `dp[k - 1][w - minutes] + value` (Include) vs. `next[k][w]` (Exclude).
  - `update_state` — Recording cell transitions `prev -> next` in row `k` when inclusion improves the DP state.
  - `backtracking` — Selecting optimal terminal state `(bestK, bestW)` and unwinding `choices[g][k][w]`.
  - `exercise_selected` / `exercise_rejected` — Confirming selected exercises and exact constraint reasons (`dominated`, `pattern_exclusivity`, `not_in_optimal_path`, `item_limit`).
  - `completed` — Final selected IDs, total minutes, and optimal DP score.

### Visualization Sections & Controls
- **Section A — User Configuration:** Displays actual goal, secondary goal, duration capacity `W`, experience level, equipment tier, resolved focus, filtering funnel (`Allowed → Focus Pool → Max K`), muscle limitations, and 48h fatigue penalties, with live **Tune** controls that recompute real backend traces on change.
- **Section B — Candidate Pool:** Filterable candidate cards transitioning through `Waiting`, `Evaluating`, `Eligible`, `Rejected` (with constraint reason), and `Selected`.
- **Section C — Dynamic Programming Matrix:** Pattern-group strip (`G`), full-width SVG DP heatmap overview, horizontally scrollable numeric `dp[k][w]` table with sticky `k` labels and auto-follow, Reanimated event explanation banner, and Include-vs-Exclude comparison panel.
- **Section D — Backtracking Path:** Step-by-step reconstruction timeline from `dp[bestK][bestW]` showing `(k, w) → (k - 1, w - minutes)` transitions.
- **Section E — Final Optimized Workout:** Sets/reps/rest summary, total benefit vs. greedy score, remaining time, and direct transitions to **Workout Preview** (`/workout/plan`) or **Start Workout** (`/workout/active`).
- **Interactive Playback Deck:** Start, Pause/Resume, Replay, Previous/Next step, interactive timeline scrubber, phase jump pills (`DP`, `Backtrack`, `Final`), and `0.5x` / `1x` / `2x` / `4x` speeds.
- **Entry Points:** Accessible from **Lab → DAA Lab (`OPEN WORKOUT ENGINE`)**, **Workout Generator (`Visualize Algorithm`)**, and **Workout Preview (`Explore Workout Engine`)**.

---

## Project Structure

```text
App/
├── .gitignore
├── README.md
├── backend/
│   ├── index.ts                              # HTTP server entrypoint
│   ├── package.json                          # Backend dependencies & dev script
│   ├── tsconfig.json                         # TypeScript config (noEmit, ESNext)
│   ├── .env                                  # Backend env vars (not committed)
│   ├── scripts/
│   │   └── smoke.sh                          # End-to-end curl API smoke test
│   └── src/
│       ├── app.ts                            # Express app, CORS, auth gate & route mounts
│       ├── config.ts                         # Env var validation & defaults
│       ├── algorithms/
│       │   ├── greedy.ts                     # Greedy value/minute heuristic
│       │   ├── intervals.ts                  # Earliest-finish-time Interval Scheduling
│       │   ├── knapsack.ts                   # Instrumented Grouped 0/1 Knapsack DP
│       │   ├── mergesort.ts                  # Merge Sort & tie-aware leaderboard ranking
│       │   ├── split.ts                      # Split recommender & 48h recovery focus selector
│       │   ├── types.ts                      # Goal, Exercise, and Item types
│       │   └── workout.ts                    # Workout scoring, focus filter & traced/untraced runner
│       ├── db/
│       │   ├── pool.ts                       # PostgreSQL connection pool
│       │   ├── Schema.sql                    # Table definitions, indexes, goals & mobility seed
│       │   ├── Seed.sql                      # 399-exercise catalog seed
│       │   └── setup.ts                      # CLI script that applies Schema.sql & Seed.sql
│       ├── middleware/
│       │   ├── auth.middleware.ts            # JWT signing (7d) & Bearer verification
│       │   └── error.middleware.ts           # Zod, PostgreSQL & HTTP error mapper
│       ├── routes/
│       │   ├── auth.routes.ts                # /auth/register, /auth/login, /auth/me
│       │   ├── availability.routes.ts        # /availability CRUD & /availability/best
│       │   ├── exercises.routes.ts           # /exercises filter, search & Merge Sort
│       │   ├── goals.routes.ts               # /goals prescription catalog
│       │   ├── plans.routes.ts               # /plans multi-week generation & management
│       │   ├── profile.routes.ts             # /profile & muscle limitations
│       │   ├── routines.routes.ts            # /routines saved custom routines
│       │   ├── session.routes.ts             # /sessions idempotent workout logging & history
│       │   ├── stats.routes.ts               # /stats/me & /leaderboard/week
│       │   └── workout.routes.ts             # /workouts/generate (DP + Greedy, optional trace)
│       └── services/
│           ├── prescription.service.ts       # Allowed exercises, weights, 48h muscles & sets/reps
│           └── streak.service.ts             # Consecutive workout day streak calculator
└── frontend/
    ├── app.json                              # Expo configuration (dark UI, typedRoutes, reactCompiler)
    ├── eslint.config.js                      # ESLint flat config (eslint-config-expo)
    ├── package.json                          # Expo/RN dependencies & scripts
    ├── tsconfig.json                         # TypeScript config with @/* path alias
    ├── .env                                  # Frontend env vars (not committed)
    ├── assets/
    │   ├── images/                           # App icons, splash & dark/light logos
    │   └── sounds/                           # buzzer_warn.wav & buzzer_end.wav
    ├── example/                              # Starter template moved aside by reset-project
    └── src/
        ├── api/                              # Typed fetch client & endpoint wrappers
        ├── app/                              # Expo Router file-based screens & navigators
        │   ├── (auth)/login.tsx              # Sign-in / Sign-up + Demo Athlete
        │   ├── (tabs)/                       # 5-tab bar (Home, Program, Lab, Stats, Profile)
        │   └── workout/
        │       ├── active.tsx                # Live workout runner + rest timer
        │       ├── engine.tsx                # Workout Engine interactive DP visualizer
        │       ├── generate.tsx              # 2-step quick workout configurator
        │       └── plan.tsx                  # Pre-workout plan preview
        ├── components/
        │   ├── engine/                       # Workout Engine visualization sections & playback bar
        │   │   ├── BacktrackSection.tsx
        │   │   ├── CandidatePoolSection.tsx
        │   │   ├── ConfigSection.tsx
        │   │   ├── DpMatrixSection.tsx
        │   │   ├── FinalWorkoutSection.tsx
        │   │   ├── PipelineStepper.tsx
        │   │   └── PlaybackControlsBar.tsx
        │   ├── ProfileForm.tsx
        │   ├── ProfileWizard.tsx
        │   └── ui/                           # IconButton & PillSelector primitives
        ├── constants/                        # Theme tokens (colors, spacing, radii, fonts)
        ├── context/                          # AuthContext (session & profile state)
        ├── hooks/
        │   ├── useEnginePlayback.ts          # Deterministic DP reconstruction & playback hook
        │   └── useOfflineQueue.ts            # AsyncStorage offline session sync queue
        ├── storage/                          # SecureStore/AsyncStorage token & pending sessions
        ├── types/
        │   ├── EngineTrace.ts                # Knapsack trace & visualization interfaces
        │   └── Schema.ts                     # Shared API & domain interfaces
        └── utils/                            # Rest timer audio + haptic buzzer hook
```

---

## Component Breakdown

### Backend (`backend/`)

#### Entry & Configuration
- `backend/index.ts` — Imports `app` and `config`, then starts the Express server on `config.ip` and `config.port`.
- `backend/src/config.ts` — Loads `.env` via `dotenv/config`, enforces required variables (`DATABASE_URL`, `JWT_SECRET`), and provides defaults for `PORT` (`4000`), `APP_TIMEZONE` (`Asia/Karachi`), and `IP_ADDRESS` (`0.0.0.0`).
- `backend/src/app.ts` — Configures `cors()`, JSON body parsing (`100kb` limit), public endpoints (`GET /health`, `/auth`), the `requireAuth` JWT middleware, all protected API routers, and the terminal `errorHandler`.

#### Database Layer (`backend/src/db/`)
- `pool.ts` — Exports the shared `pg.Pool` instance configured from `config.databaseUrl`.
- `Schema.sql` — Drops and recreates the 12 schema tables (`users`, `goals`, `profiles`, `user_limitations`, `exercises`, `routines`, `workout_plans`, `plan_days`, `plan_exercises`, `availability_slots`, `sessions`, `session_sets`), sets up indexes (`one_active_plan`, `sessions_user_time`, `session_sets_session`), and seeds 6 goal prescriptions (`strength`, `hypertrophy`, `fat_loss`, `endurance`, `mobility`, `general_fitness`) plus 6 mobility exercises.
- `Seed.sql` — Inserts 399 exercises with `muscle_group`, `pattern`, `equipment` (`none`, `dumbbells`, `gym`), `level` (`beginner`, `intermediate`, `advanced`), `minutes`, and goal scores (while `hypertrophy_value` and `general_fitness_value` are PostgreSQL `GENERATED ALWAYS` columns).
- `setup.ts` — Reads and executes `Schema.sql` followed by `Seed.sql` in a single setup run.

#### Middleware (`backend/src/middleware/`)
- `auth.middleware.ts` — `signToken(userId)` issues 7-day JWTs; `requireAuth` validates `Authorization: Bearer <token>` and attaches `res.locals.userId`.
- `error.middleware.ts` — Translates `ZodError` (`400`), PostgreSQL unique constraint `23505` (`409`), foreign key `23503` (`400`), custom `<500` errors, and unexpected failures (`500`).

#### Services (`backend/src/services/`)
- `prescription.service.ts` — Queries exercises filtered by user equipment tier, skill level, and `user_limitations`; resolves 48-hour fatigued muscle groups (`getRecentMuscleSet`), last trained focus (`getLastTrainedFocus`), goal set/rep/rest prescriptions (`getGoalPrescription`), recent logged weights (`getRecentWeightsMap`), and formats plan items with deload adjustments (`formatPlanItems`).
- `streak.service.ts` — Computes the active daily workout streak (`streak`) from descending `YYYY-MM-DD` session dates (keeping the streak alive if the latest session was today or yesterday).

#### Routes (`backend/src/routes/`)
| Route File | Base Path | Responsibilities |
| :--- | :--- | :--- |
| `auth.routes.ts` | `/auth` | `POST /register`, `POST /login` (`bcryptjs` + JWT), `GET /me` (returns user + `has_profile`). |
| `goals.routes.ts` | `/goals` | `GET /goals` returns all training goals and their set/rep/rest prescriptions. |
| `profile.routes.ts` | `/profile` | `GET /profile` and `PUT /profile` (upserts user training profile and replaces `user_limitations`). |
| `exercises.routes.ts` | `/exercises` | `GET /exercises` filters by `muscle`, `equipment`, `level`, `search`, `for_me`, and sorts via `mergeSort`. |
| `workout.routes.ts` | `/workouts` | `POST /workouts/generate` builds an on-demand workout (Knapsack DP vs. Greedy), supports optional `trace` and tuning overrides, or loads a saved `routine_id`. |
| `plans.routes.ts` | `/plans` | `GET /recommend-split`, `GET /active`, `POST /generate` (multi-week 1–16w plan with Interval Scheduling, 4th-week deloads, and Knapsack DP per day), `DELETE /:id`. |
| `routines.routes.ts` | `/routines` | `GET /`, `POST /`, `DELETE /:id` for saving and managing custom exercise lists. |
| `availability.routes.ts` | `/availability` | `GET /`, `POST /`, `DELETE /:id`, and `GET /best` (non-overlapping slots per weekday via Interval Scheduling). |
| `session.routes.ts` | `/sessions` | `POST /` (UUID idempotent logging with `ON CONFLICT DO NOTHING` for offline retries) and `GET /` (last 50 sessions). |
| `stats.routes.ts` | `/stats`, `/leaderboard` | `GET /stats/me` (weekly minutes, target, workout counts, streak) and `GET /leaderboard/week` (Merge Sort ranked). |

---

### Algorithms (`backend/src/algorithms/`)

| File | Algorithm / Technique | Complexity & Role |
| :--- | :--- | :--- |
| `knapsack.ts` | **Cardinality-Constrained Grouped 0/1 Knapsack DP** | `O(G · K · W)` — Selects at most 1 exercise per movement `pattern`, at most `maxItems` exercises, and total duration `<= capacity`; exposes optional `onTrace` instrumentation. |
| `greedy.ts` | **Greedy Value-Density Heuristic** | `O(n log n)` — Sorts candidates by `value / minutes` descending and greedily picks non-repeating patterns within time & item caps (paired with DP for comparison in the Lab). |
| `mergesort.ts` | **Recursive Merge Sort** | `O(n log n)` — Sorts exercise queries by duration or goal score (`mergeSort`) and ranks the weekly leaderboard with tie handling (`rankLeaderboard`). |
| `intervals.ts` | **Earliest-Finish-Time Interval Scheduling** | `O(n log n)` — Sorts time windows by end time and selects the maximum set of non-overlapping availability slots per weekday (`maxSlots`). |
| `split.ts` | **Multi-Criteria Split Scoring & Recovery Rotation** | Scores 10 split templates (`full_body`, `upper_lower`, `ppl`, `body_part_4day`, `antagonist_split`, `phul_hybrid`, etc.) against goal, secondary goal, level, equipment, days/week, and limitations (`recommendSplit`), and picks today's freshest focus (`selectTodaysFocus`). |
| `workout.ts` | **Workout Pipeline** | Filters exercises by `Focus` (`filterByFocus`), blends primary (`2x`) and secondary (`1x`) goal scores, halves scores for muscles trained within 48 hours (`recentMuscles`), and executes `knapsack` (with optional trace) and `greedy`. |

---

### Frontend (`frontend/`)

#### Screens & Navigation (`frontend/src/app/`)
- `_layout.tsx` — Root Stack navigator; loads `Inter` and `Syne` Google Fonts, manages `SplashScreen`, wraps the app in `SafeAreaProvider` and `AuthProvider`, and redirects users based on auth/profile state (`/(auth)/login` → `/onboarding` → `/(tabs)`).
- `index.tsx` — Branded `BootScreen` displayed while fonts and session state initialize.
- `(auth)/login.tsx` — Login and registration screen with a one-tap **Demo Athlete** (`demo@uplift.app`) sign-in/auto-register flow.
- `onboarding.tsx` — First-time 4-step onboarding using `ProfileWizard`.
- `profile-edit.tsx` — Reuses `ProfileWizard` pre-populated with the current user's profile.
- `availability.tsx` — Manages weekly free-time slots and previews the Interval Scheduling optimal non-overlapping slots (`GET /availability/best`).
- `(tabs)/_layout.tsx` — 5-tab bottom bar (`Home`, `Program`, `Lab`, `Stats`, `Profile`) styled in Obsidian (`#1C1E1D`) and Acid Lime (`#B5D334`).
- `(tabs)/index.tsx` — **Home:** Shows weekly minutes progress bar, streak badge, today's split/plan day card, quick-start workout generator CTA, saved routines, and pending offline session sync status.
- `(tabs)/program.tsx` — **Program:** Multi-week program builder (2/4/6/8 weeks, auto or manual split), week selector, deload indicators, and day-by-day exercise preview/launch.
- `(tabs)/explore.tsx` — **Lab:** Dual-mode screen featuring (1) an Exercise Library with muscle/equipment filtering, `for_me` toggle, Merge Sort sorting, and routine saving, and (2) a **DAA Lab** comparing Knapsack DP vs. Greedy scores (with an **OPEN WORKOUT ENGINE** launcher), Split recommendations, Interval Scheduling, and Merge Sort rankings.
- `(tabs)/stats.tsx` — **Stats:** Weekly & all-time workout totals, streak, Merge Sort ranked weekly leaderboard, and expandable session history.
- `(tabs)/profile.tsx` — **Profile:** Displays athlete goals, level, equipment, limitations, saved routines, availability settings link, profile edit link, and sign-out button.
- `workout/generate.tsx` — 2-step quick workout configurator (duration in minutes + target focus) with an optional **Visualize Algorithm** launcher.
- `workout/plan.tsx` — Pre-workout plan preview showing DP-selected exercises, sets/reps/rest/weights, **Explore Workout Engine (DP Trace)** action, and "Save as Routine".
- `workout/engine.tsx` — **Workout Engine:** Interactive DP Knapsack laboratory rendering configuration, candidate pool states, `dp[k][w]` matrix heatmap & cell grid, backtracking path, and final workout summary.
- `workout/active.tsx` — Active workout runner with circular SVG countdown rest timer, audio & haptic buzzers (`useRestBuzzer`), per-set reps/weight tracking, 1–10 effort rating, and offline-safe session submission (`useOfflineQueue`).

#### API, State, Storage & UI (`frontend/src/`)
- `api/client.ts` + `api/*.ts` — `apiRequest()` fetch wrapper pointing to `EXPO_PUBLIC_API_URL` (defaults to `http://localhost:4000`), automatically attaching Bearer tokens and clearing auth on `401` responses.
- `context/AuthContext.tsx` — Holds `user`, `profile`, `isLoading`, `signIn`, `signUp`, `signOut`, and `refreshProfile`.
- `hooks/useEnginePlayback.ts` — Reconstructs exact DP matrix states and candidate transitions from `KnapsackTraceEvent[]` for step-by-step and timed playback.
- `hooks/useOfflineQueue.ts` & `storage/pendingSessions.ts` — Queues failed workout session uploads in `AsyncStorage` and flushes them automatically when the app mounts or returns to foreground (`AppState`).
- `storage/token.ts` — Stores JWTs in `expo-secure-store` on iOS/Android and `AsyncStorage` on web.
- `utils/buzzer.ts` — `useRestBuzzer()` hook playing `assets/sounds/buzzer_warn.wav` and `buzzer_end.wav` with `expo-haptics` feedback.
- `components/engine/*` — Modular visualization components (`PipelineStepper`, `ConfigSection`, `CandidatePoolSection`, `DpMatrixSection`, `BacktrackSection`, `FinalWorkoutSection`, `PlaybackControlsBar`).
- `components/ProfileWizard.tsx` & `ProfileForm.tsx` — 4-step wizard and single-form profile editors.
- `components/ui/IconButton.tsx` & `PillSelector.tsx` — Core reusable UI primitives.
- `constants/theme.ts` — Color, spacing, radius, and font tokens.
- `types/Schema.ts` & `types/EngineTrace.ts` — Shared TypeScript interfaces.

---

## API Overview

All routes except `GET /health` and `/auth/*` require `Authorization: Bearer <token>`.

### `POST /workouts/generate`
Generates a workout using the user's profile and 48-hour session recovery history.

**Request Body:**
```json
{
  "minutes": 45,
  "focus": "upper",
  "trace": true,
  "goal": "hypertrophy",
  "secondary_goal": "strength",
  "level": "intermediate",
  "equipment": "gym"
}
```
- Only `minutes` (`5–180`) is required.
- `focus`, `routine_id`, `trace`, `goal`, `secondary_goal`, `level`, and `equipment` are optional (`goal`/`level`/`equipment`/`secondary_goal` default to the authenticated user's profile).
- When `trace` is omitted or `false`, `engine_trace` is omitted from the response.

---

## Design Tokens

| Token | Hex / Value | Usage |
| :--- | :--- | :--- |
| `COLORS.obsidian` | `#1C1E1D` | Primary screen background |
| `COLORS.deepMoss` | `#343A2B` | Cards, inactive pills, surface containers |
| `COLORS.chalk` | `#ECEDE8` | Primary typography, dependency highlights |
| `COLORS.concrete` | `#92958E` | Secondary/muted labels and dividers |
| `COLORS.acidLime` | `#B5D334` | Primary CTAs, active DP states, selected exercises |
| `COLORS.danger` | `#E06055` | Destructive actions, rejected/excluded states |
| `FONTS.heading*` | `Syne_700Bold` / `Syne_800ExtraBold` | Display headers & numeric KPIs |
| `FONTS.body*` | `Inter_400Regular` – `Inter_700Bold` | Body copy, matrix cells, labels |

---

## Setup From Scratch

### Prerequisites

- **Node.js** (v20+ recommended) and **npm**
- **PostgreSQL** (v14+ recommended, running locally or remotely)
- **Expo Go** on iOS/Android, an **Android Emulator / iOS Simulator**, or a modern browser for web

### 1. Database Setup (PostgreSQL)

Create a PostgreSQL database (for example, `uplift`):

```sql
CREATE DATABASE uplift;
```

> [!NOTE]
> Tables and seed data will be applied in the next step using the backend setup script.

### 2. Backend Setup

1. Navigate to the backend directory and install dependencies:

   ```bash
   cd backend
   npm install
   ```

2. Create `backend/.env` with your PostgreSQL connection string and JWT secret:

   ```env
   DATABASE_URL=postgresql://postgres:your_password@localhost:5432/uplift
   JWT_SECRET=replace_with_a_long_random_secret
   PORT=4000
   APP_TIMEZONE=Asia/Karachi
   IP_ADDRESS=0.0.0.0
   ```

   > [!TIP]
   > Keeping `IP_ADDRESS=0.0.0.0` allows physical phones on the same Wi-Fi network to reach your backend server.

3. Apply the schema (`Schema.sql`) and exercise seed data (`Seed.sql`):

   ```bash
   npx tsx src/db/setup.ts
   ```

   > [!WARNING]
   > `Schema.sql` begins with `DROP TABLE IF EXISTS ... CASCADE;`, so only run `setup.ts` when initializing or resetting the database.

### 3. Frontend Setup

1. Open a new terminal, navigate to the frontend directory, and install dependencies:

   ```bash
   cd frontend
   npm install
   ```

2. Create `frontend/.env` and point `EXPO_PUBLIC_API_URL` to your running backend:

   ```env
   # For web / iOS Simulator on the same machine:
   EXPO_PUBLIC_API_URL=http://localhost:4000

   # For Android Emulator, use:
   # EXPO_PUBLIC_API_URL=http://10.0.2.2:4000

   # For a physical phone via Expo Go, use your computer's LAN IP:
   # EXPO_PUBLIC_API_URL=http://192.168.x.x:4000
   ```

---

## Running the Project

Run the backend and frontend in two separate terminals.

### Start the Backend

From `backend/`:

```bash
npm run dev
```

*(If `nodemon` is not installed globally on your machine, run `npx tsx watch index.ts` or `npx tsx index.ts` instead.)*

You should see:
```text
Server running on http://0.0.0.0:4000
Check status on http://0.0.0.0:4000/health
```

Verify health in your browser or terminal:
```bash
curl http://localhost:4000/health
# {"ok":true}
```

### Start the Frontend

From `frontend/`:

```bash
npm start
```

From the Expo CLI menu (or via dedicated scripts):
- **Web:** `npm run web` (or press `w`)
- **Android Emulator:** `npm run android` (or press `a`)
- **iOS Simulator (macOS):** `npm run ios` (or press `i`)
- **Physical Device:** Scan the QR code with the **Expo Go** app (make sure `EXPO_PUBLIC_API_URL` uses your machine's LAN IP and both devices are on the same network).

### Verification & Checks

- **Backend API smoke test** (from `backend/` while the server is running):
  ```bash
  bash scripts/smoke.sh
  ```
- **Frontend lint & typecheck** (from `frontend/`):
  ```bash
  npm run lint
  npx tsc --noEmit
  ```
- **Backend typecheck** (from `backend/`):
  ```bash
  npx tsc --noEmit
  ```

---

## Building the Project

### Backend Typecheck & Production Execution

`backend/tsconfig.json` is configured with `"noEmit": true` and executes directly via `tsx`.

1. Verify types:
   ```bash
   cd backend
   npx tsc --noEmit
   ```
2. Run in production mode (without `nodemon` file watching):
   ```bash
   npx tsx index.ts
   ```
   *(If you prefer compiled JavaScript output, run `npx tsc --noEmit false --outDir dist` and start with `node dist/index.js`—note that `setup.ts` reads `Schema.sql` and `Seed.sql` relative to `__dirname`, so copy `.sql` files if running `setup` from `dist/`.)*

### Frontend Web Export

`frontend/app.json` configures `"web": { "output": "server" }` for Expo Router. Export the production web bundle from `frontend/`:

```bash
cd frontend
npx expo export --platform web
```

This generates the production bundle under `frontend/dist/`. To serve the exported Expo Router web app locally:

```bash
npx expo serve
```

### Frontend Native Builds (Android / iOS)

#### Option A: Cloud Builds with EAS (Recommended — no local Xcode/Android Studio required)
1. Install/login to EAS:
   ```bash
   cd frontend
   npx eas-cli@latest login
   npx eas-cli@latest build:configure
   ```
2. Build for Android or iOS:
   ```bash
   # Development build (includes custom native modules)
   npx eas-cli@latest build --profile development --platform android

   # Production APK / AAB / IPA
   npx eas-cli@latest build --platform android
   npx eas-cli@latest build --platform ios
   ```

#### Option B: Local Native Prebuild & Compile
Generate native `android/` or `ios/` projects via Continuous Native Generation (`npx expo prebuild`) and compile locally (requires Android Studio / SDK or macOS + Xcode):

```bash
cd frontend
npx expo run:android --variant release
# or on macOS:
npx expo run:ios --configuration Release
```

---

## Troubleshooting

- **Typed Routes error after adding a screen in `frontend/src/app/`:** Regenerate `.expo/types/router.d.ts` by running:
  ```bash
  cd frontend
  npx expo customize tsconfig.json
  ```
- **Physical device cannot reach backend:** Ensure `backend/.env` has `IP_ADDRESS=0.0.0.0`, `frontend/.env` uses your computer's LAN IP (not `localhost`), and Windows/macOS firewall allows incoming traffic on port `4000`.
- **PostgreSQL authentication or missing database:** Confirm PostgreSQL is running, `DATABASE_URL` in `backend/.env` matches your local credentials, and `npx tsx src/db/setup.ts` has been executed.
