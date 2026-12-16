import type { Equipment, GoalCode, Level, MuscleGroup } from './Schema';

export interface KnapsackTraceCellUpdate {
  w: number;
  prev: number;
  next: number;
}

export interface KnapsackTraceComparison {
  k: number;
  w: number;
  prevK: number;
  prevW: number;
  prevDp: number;
  itemValue: number;
  includeValue: number;
  excludeValue: number;
  decision: 'include' | 'exclude';
}

export interface KnapsackTraceGroupMeta {
  groupIndex: number;
  pattern: string;
  itemIds: number[];
}

export type KnapsackTraceEvent =
  | {
      step: number;
      type: 'initialization';
      capacity: number;
      maxItems: number;
      effectiveK: number;
      totalCandidates: number;
      eligibleCandidates: number;
      groupCount: number;
      groups: KnapsackTraceGroupMeta[];
      reason: string;
    }
  | {
      step: number;
      type: 'skip_capacity';
      itemId: number;
      itemName: string;
      pattern: string;
      minutes: number;
      value: number;
      capacity: number;
      reason: string;
    }
  | {
      step: number;
      type: 'item_limit_constraint';
      phase: 'setup' | 'backtrack';
      maxItems: number;
      effectiveK: number;
      groupCount: number;
      groupIndex?: number;
      pattern?: string;
      itemIds?: number[];
      k?: number;
      w?: number;
      reason: string;
    }
  | {
      step: number;
      type: 'pattern_constraint';
      groupIndex: number;
      totalGroups: number;
      pattern: string;
      groupItemIds: number[];
      itemCount: number;
      reason: string;
    }
  | {
      step: number;
      type: 'consider_exercise';
      groupIndex: number;
      pattern: string;
      itemId: number;
      itemName: string;
      muscleGroup?: string;
      minutes: number;
      value: number;
      reason: string;
    }
  | {
      step: number;
      type: 'compare_include_exclude';
      groupIndex: number;
      pattern: string;
      itemId: number;
      itemName: string;
      comparison: KnapsackTraceComparison;
      reason: string;
    }
  | {
      step: number;
      type: 'update_state';
      groupIndex: number;
      pattern: string;
      itemId: number;
      itemName: string;
      k: number;
      comparison: KnapsackTraceComparison;
      updates: KnapsackTraceCellUpdate[];
      replacedItemIds: number[];
      reason: string;
    }
  | {
      step: number;
      type: 'backtracking';
      phase: 'find_best' | 'step';
      groupIndex?: number;
      pattern?: string;
      k: number;
      w: number;
      score: number;
      chosenItemId?: number;
      chosenItemName?: string;
      nextK?: number;
      nextW?: number;
      reason: string;
    }
  | {
      step: number;
      type: 'exercise_selected';
      groupIndex: number;
      pattern: string;
      itemId: number;
      itemName: string;
      minutes: number;
      value: number;
      fromK: number;
      fromW: number;
      toK: number;
      toW: number;
      displacedItemIds: number[];
      reason: string;
    }
  | {
      step: number;
      type: 'exercise_rejected';
      phase: 'dp' | 'backtrack';
      groupIndex: number;
      pattern: string;
      itemIds: number[];
      itemName?: string;
      k?: number;
      w?: number;
      reasonCode: 'dominated' | 'not_in_optimal_path' | 'pattern_exclusivity' | 'item_limit';
      reason: string;
    }
  | {
      step: number;
      type: 'completed';
      selectedIds: number[];
      totalMinutes: number;
      totalScore: number;
      bestK: number;
      bestW: number;
      capacity: number;
      effectiveK: number;
      reason: string;
    };

export interface EngineConfig {
  goal: GoalCode;
  secondary_goal: GoalCode | null;
  level: Level;
  equipment: Equipment;
  minutes: number;
  requested_focus: string | null;
  resolved_focus: string;
  split_label: string;
  split_reason: string;
  days_per_week: number;
  limitations: MuscleGroup[];
  recent_muscles: string[];
  all_allowed_count: number;
  focus_filtered_count: number;
  used_fallback_pool: boolean;
  candidate_count: number;
  max_items: number;
  prescription: {
    sets: number;
    reps_min: number;
    reps_max: number;
    rest_seconds: number;
  };
}

export interface EngineCandidate {
  id: number;
  name: string;
  muscle_group: string;
  pattern: string;
  equipment?: string;
  level?: string;
  minutes: number;
  base_value: number;
  value: number;
  fatigued_48h: boolean;
}

export interface EngineTracePayload {
  config: EngineConfig;
  candidates: EngineCandidate[];
  events: KnapsackTraceEvent[];
}

export type CandidateStatus = 'waiting' | 'evaluating' | 'eligible' | 'rejected' | 'selected';

export interface CandidateVisualState {
  status: CandidateStatus;
  reason?: string;
}

export type PlaybackSpeed = 0.5 | 1 | 2 | 4;
