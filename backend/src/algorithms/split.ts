import type { Goal } from './types';
import type { Focus } from './workout';

export type SplitId =
  | 'full_body'
  | 'upper_lower'
  | 'body_part_4day'
  | 'antagonist_split'
  | 'phul_hybrid'
  | 'ppl'
  | 'upper_lower_hybrid'
  | 'metabolic_circuit'
  | 'hybrid_athletic'
  | 'mobility_balance';

export type RequestedSplit =
  | 'auto'
  | 'full_body'
  | 'upper_lower'
  | 'body_part_4day'
  | 'antagonist_split'
  | 'phul_hybrid'
  | 'ppl';

export interface SplitRecommendation {
  splitId: SplitId;
  label: string;
  focuses: Focus[];
  reason: string;
  score?: number;
}

interface SplitTemplate {
  label: string;
  focuses: Focus[];
  isolationHeavy?: boolean;
  conditioningBias?: number;
  mobilityBias?: number;
  hypertrophyBias?: number;
  strengthBias?: number;
}

const SPLIT_TEMPLATES: Record<SplitId, SplitTemplate> = {
  full_body: {
    label: 'Full Body',
    focuses: ['full_body'],
    strengthBias: 4,
  },
  upper_lower: {
    label: 'Upper / Lower',
    focuses: ['upper', 'lower'],
    strengthBias: 14,
    hypertrophyBias: 8,
  },
  body_part_4day: {
    label: '4-Day Targeted Split',
    focuses: ['chest_triceps', 'back_biceps', 'legs', 'shoulders_arms'],
    isolationHeavy: true,
    hypertrophyBias: 16,
    strengthBias: 4,
  },
  antagonist_split: {
    label: 'Antagonist Arnold Split',
    focuses: ['chest_back', 'shoulders_arms', 'legs_core'],
    isolationHeavy: true,
    hypertrophyBias: 15,
    strengthBias: 6,
  },
  phul_hybrid: {
    label: '5-Day Power & Hypertrophy',
    focuses: ['upper', 'lower', 'chest_back', 'legs_core', 'shoulders_arms'],
    isolationHeavy: true,
    hypertrophyBias: 16,
    strengthBias: 12,
  },
  ppl: {
    label: 'Push / Pull / Legs',
    focuses: ['push', 'pull', 'legs'],
    hypertrophyBias: 10,
    strengthBias: 8,
  },
  upper_lower_hybrid: {
    label: 'Athletic Upper / Lower',
    focuses: ['upper', 'lower', 'upper_conditioning', 'lower_mobility'],
    conditioningBias: 10,
    mobilityBias: 8,
    hypertrophyBias: 6,
  },
  metabolic_circuit: {
    label: 'Metabolic Conditioning',
    focuses: ['upper_conditioning', 'lower_mobility', 'cardio', 'core'],
    conditioningBias: 18,
    mobilityBias: 6,
  },
  hybrid_athletic: {
    label: 'Athletic Hybrid',
    focuses: ['upper', 'lower', 'cardio', 'full_body'],
    conditioningBias: 14,
    strengthBias: 4,
  },
  mobility_balance: {
    label: 'Mobility & Core Flow',
    focuses: ['mobility', 'lower_mobility', 'core', 'full_body'],
    mobilityBias: 20,
    conditioningBias: 4,
  },
};

export const FOCUS_MUSCLES: Record<Focus, string[]> = {
  full_body: ['legs', 'chest', 'back', 'shoulders', 'core'],
  upper: ['chest', 'back', 'shoulders', 'arms'],
  lower: ['legs'],
  push: ['chest', 'shoulders', 'arms'],
  pull: ['back', 'arms'],
  legs: ['legs'],
  core: ['core'],
  cardio: ['full_body', 'legs'],
  mobility: ['back', 'legs', 'shoulders'],
  chest_triceps: ['chest', 'arms'],
  back_biceps: ['back', 'arms'],
  shoulders_arms: ['shoulders', 'arms'],
  chest_back: ['chest', 'back'],
  legs_core: ['legs', 'core'],
  upper_conditioning: ['chest', 'back', 'shoulders', 'core'],
  lower_mobility: ['legs', 'back'],
};

const WEEKDAY_LAYOUTS: Record<number, number[]> = {
  1: [1],
  2: [1, 4],
  3: [1, 3, 5],
  4: [1, 2, 4, 5],
  5: [1, 2, 3, 5, 6],
  6: [1, 2, 3, 4, 5, 6],
  7: [1, 2, 3, 4, 5, 6, 7],
};

function gcd(a: number, b: number): number {
  return b === 0 ? a : gcd(b, a % b);
}

/**
 * Algorithmically selects the optimal training split for a user's goal, secondary goal,
 * level, equipment, weekly training days, and muscle exclusions by maximizing target-goal
 * muscle frequency, weekly cycle alignment, and inter-session recovery.
 */
export function recommendSplit(params: {
  goal: Goal;
  secondaryGoal?: Goal | null;
  level: 'beginner' | 'intermediate' | 'advanced';
  equipment?: 'none' | 'dumbbells' | 'gym';
  daysPerWeek: number;
  limitations?: string[];
  requestedSplit?: RequestedSplit;
}): SplitRecommendation {
  const {
    goal,
    secondaryGoal,
    level,
    equipment = 'gym',
    daysPerWeek,
    limitations = [],
    requestedSplit = 'auto',
  } = params;

  if (requestedSplit !== 'auto' && requestedSplit in SPLIT_TEMPLATES) {
    const chosen = SPLIT_TEMPLATES[requestedSplit];
    return {
      splitId: requestedSplit,
      label: chosen.label,
      focuses: chosen.focuses,
      reason: `Selected ${chosen.label} split`,
    };
  }

  const clampedDays = Math.max(1, Math.min(7, daysPerWeek));
  const weekdays = WEEKDAY_LAYOUTS[clampedDays] ?? [1, 3, 5];
  const excluded = new Set(limitations);
  const trackedMuscles = ['legs', 'chest', 'back', 'shoulders', 'arms', 'core'].filter(
    (m) => !excluded.has(m),
  );

  const candidates = Object.keys(SPLIT_TEMPLATES) as SplitId[];
  let bestId: SplitId = 'upper_lower';
  let bestScore = -Infinity;

  for (const id of candidates) {
    const tpl = SPLIT_TEMPLATES[id];
    const focuses = tpl.focuses;
    let score = 0;

    // 1. Simulate actual weekday schedule and measure weekly stimulus + consecutive recovery
    const hits = new Map<string, number>();
    let consecutiveOverlap = 0;
    let prevDay = -10;
    let prevMuscles = new Set<string>();

    for (let i = 0; i < weekdays.length; i++) {
      const weekday = weekdays[i];
      const focus = focuses[i % focuses.length];
      const muscles = (FOCUS_MUSCLES[focus] ?? []).filter((m) => !excluded.has(m));
      const isConsecutive = weekday - prevDay === 1;

      for (const m of muscles) {
        hits.set(m, (hits.get(m) ?? 0) + 1);
        if (isConsecutive && prevMuscles.has(m)) {
          consecutiveOverlap++;
        }
      }
      prevDay = weekday;
      prevMuscles = new Set(muscles);
    }

    // 2. Weekly frequency fitness per goal (weighted by how muscle-split-driven the goal is)
    const targetFreq =
      goal === 'hypertrophy' ? 2 : goal === 'strength' ? 2 : goal === 'mobility' ? 1.5 : 2.5;
    const coverageScale =
      goal === 'hypertrophy' || goal === 'strength'
        ? 1.0
        : goal === 'general_fitness'
          ? 0.55
          : goal === 'fat_loss' || goal === 'endurance'
            ? 0.35
            : 0.2;

    let coverageScore = 0;
    for (const m of trackedMuscles) {
      const count = hits.get(m) ?? 0;
      if (count === 0) {
        coverageScore -= m === 'legs' || m === 'back' || m === 'chest' ? 18 : 6;
      } else {
        const weight = m === 'arms' || m === 'core' ? 5 : 10;
        coverageScore += weight - Math.abs(count - targetFreq) * 4;
      }
    }
    score += coverageScore * coverageScale;

    // 3. Recovery penalty for back-to-back overlapping muscles
    const overlapPenalty = goal === 'strength' || goal === 'hypertrophy' ? 7 : 3;
    score -= consecutiveOverlap * overlapPenalty;

    // 4. Cycle alignment: splits whose cycle length fits daysPerWeek evenly avoid awkward cutoffs
    const cycleLen = focuses.length;
    if (cycleLen === clampedDays) score += 16;
    else if (clampedDays % cycleLen === 0) score += 12;
    else if (gcd(cycleLen, clampedDays) > 1) score += 4;
    else if (cycleLen > clampedDays && clampedDays <= 2) score -= 18;

    // 5. Goal & template affinity
    if (goal === 'hypertrophy') {
      score += (tpl.hypertrophyBias ?? 0) * 1.4;
      if (clampedDays >= 4 && id === 'full_body') score -= 16;
      if (id === 'metabolic_circuit' || id === 'mobility_balance') score -= 18;
    } else if (goal === 'strength') {
      score += (tpl.strengthBias ?? 0) * 1.5;
      if (clampedDays >= 4 && id === 'full_body') score -= 14;
      if (clampedDays === 3 && id === 'upper_lower') score += 10;
      if (id === 'metabolic_circuit' || id === 'mobility_balance') score -= 20;
    } else if (goal === 'fat_loss') {
      score += (tpl.conditioningBias ?? 0) * 2.2;
      if (tpl.isolationHeavy || id === 'ppl') score -= 20;
      if (id === 'full_body' && clampedDays <= 3) score += 14;
    } else if (goal === 'endurance') {
      score += (tpl.conditioningBias ?? 0) * 2.4;
      if (id === 'full_body' && clampedDays <= 3) score += 12;
      if (tpl.isolationHeavy || id === 'ppl') score -= 22;
    } else if (goal === 'mobility') {
      score += (tpl.mobilityBias ?? 0) * 2.5;
      if (tpl.isolationHeavy || id === 'ppl') score -= 26;
      if (id === 'full_body' && clampedDays <= 2) score += 10;
    } else {
      // general_fitness
      score += (tpl.conditioningBias ?? 0) * 1.1 + (tpl.strengthBias ?? 0) * 0.8 + (tpl.mobilityBias ?? 0) * 0.8;
      if (clampedDays <= 3 && id === 'full_body') score += 10;
      if (tpl.isolationHeavy) score -= 10;
    }

    // 6. Secondary goal blending
    if (secondaryGoal === 'mobility') score += (tpl.mobilityBias ?? 0) * 0.6;
    if (secondaryGoal === 'fat_loss' || secondaryGoal === 'endurance') {
      score += (tpl.conditioningBias ?? 0) * 0.6;
    }
    if (secondaryGoal === 'hypertrophy') score += (tpl.hypertrophyBias ?? 0) * 0.5;
    if (secondaryGoal === 'strength') score += (tpl.strengthBias ?? 0) * 0.5;

    // 7. Level & equipment feasibility
    if (level === 'beginner') {
      if (id === 'full_body' || id === 'upper_lower' || id === 'hybrid_athletic') score += 10;
      if (tpl.isolationHeavy) score -= 12;
      if (id === 'ppl') score -= 6;
    }
    if (equipment === 'none') {
      if (tpl.isolationHeavy) score -= 18;
      if (id === 'full_body' || id === 'upper_lower' || id === 'hybrid_athletic' || id === 'mobility_balance') {
        score += 8;
      }
    }

    if (score > bestScore) {
      bestScore = score;
      bestId = id;
    }
  }

  const chosen = SPLIT_TEMPLATES[bestId];
  return {
    splitId: bestId,
    label: chosen.label,
    focuses: chosen.focuses,
    score: Math.round(bestScore),
    reason: `${chosen.label} split optimized for ${goal.replace('_', ' ')}${
      secondaryGoal ? ` + ${secondaryGoal.replace('_', ' ')}` : ''
    } (${clampedDays}d/wk)`,
  };
}

/**
 * Selects today's focus from the user's algorithmically recommended split.
 * Rotates sequentially past the user's most recent focus while respecting 48h muscle recovery.
 */
export function selectTodaysFocus(params: {
  goal: Goal;
  secondaryGoal?: Goal | null;
  level: 'beginner' | 'intermediate' | 'advanced';
  equipment?: 'none' | 'dumbbells' | 'gym';
  daysPerWeek: number;
  limitations?: string[];
  recentMuscles: Set<string>;
  lastFocus?: Focus | null;
}): { focus: Focus; split: SplitRecommendation } {
  const split = recommendSplit(params);
  const focuses = split.focuses;

  if (focuses.length === 1) {
    return { focus: focuses[0], split };
  }

  const lastIdx = params.lastFocus ? focuses.indexOf(params.lastFocus) : -1;
  const startIdx = lastIdx >= 0 ? (lastIdx + 1) % focuses.length : 0;

  let bestFocus: Focus = focuses[startIdx];
  let bestScore = -Infinity;

  for (let offset = 0; offset < focuses.length; offset++) {
    const idx = (startIdx + offset) % focuses.length;
    const focus = focuses[idx];
    const muscles = FOCUS_MUSCLES[focus] ?? [];
    const total = Math.max(1, muscles.length);
    const fatiguedCount = muscles.filter((m) => params.recentMuscles.has(m)).length;
    const freshRatio = (total - fatiguedCount) / total;

    // Prefer next focus in the split rotation; strongly penalize fatigued muscle groups
    const rotationScore = (focuses.length - offset) / focuses.length;
    const candidateScore = freshRatio * 4 + rotationScore * 1.5 - (fatiguedCount > 0 ? 1.5 : 0);

    if (candidateScore > bestScore) {
      bestScore = candidateScore;
      bestFocus = focus;
    }
  }

  return { focus: bestFocus, split };
}

/**
 * Infers which focus in a split best matches a set of muscle groups trained in the last session.
 */
export function inferFocusFromMuscles(muscles: string[], splitFocuses: Focus[]): Focus | null {
  if (!muscles.length) return null;
  const trained = new Set(muscles);
  let best: Focus | null = null;
  let bestOverlap = 0;

  for (const focus of splitFocuses) {
    const target = FOCUS_MUSCLES[focus] ?? [];
    const overlap = target.filter((m) => trained.has(m)).length;
    const union = new Set([...target, ...trained]).size;
    const jaccard = union > 0 ? overlap / union : 0;
    if (jaccard > bestOverlap) {
      bestOverlap = jaccard;
      best = focus;
    }
  }

  return best;
}
