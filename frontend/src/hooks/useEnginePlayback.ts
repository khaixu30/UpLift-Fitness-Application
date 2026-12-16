import { useCallback, useEffect, useMemo, useState } from 'react';
import type {
  CandidateVisualState,
  EngineTracePayload,
  KnapsackTraceComparison,
  KnapsackTraceEvent,
  KnapsackTraceGroupMeta,
  PlaybackSpeed,
} from '../types/EngineTrace';

const SPEED_DELAY_MS: Record<PlaybackSpeed, number> = {
  0.5: 900,
  1: 420,
  2: 180,
  4: 65,
};

export interface BacktrackTrailEntry {
  step: number;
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
  kind: 'find_best' | 'selected' | 'skipped' | 'item_limit';
}

export interface EngineSnapshot {
  totalSteps: number;
  currentStep: number;
  activeEvent: KnapsackTraceEvent | null;
  phase: 'setup' | 'dp' | 'backtrack' | 'complete';
  pipelineStage: 0 | 1 | 2 | 3 | 4 | 5;
  capacity: number;
  effectiveK: number;
  maxItems: number;
  groups: KnapsackTraceGroupMeta[];
  dpTable: number[][];
  candidateStates: Map<number, CandidateVisualState>;
  activeGroupIndex: number | null;
  processedGroupCount: number;
  activePattern: string | null;
  activeItemId: number | null;
  comparison: KnapsackTraceComparison | null;
  focalCell: { k: number; w: number } | null;
  dependencyCell: { k: number; w: number } | null;
  updatedCells: { k: number; w: number }[];
  rejectedCell: { k: number; w: number } | null;
  backtrackTrail: BacktrackTrailEntry[];
  backtrackPathCells: { k: number; w: number; selected: boolean }[];
  selectedIds: number[];
  bestTerminal: { k: number; w: number; score: number } | null;
  phaseIndices: {
    dpStart: number;
    backtrackStart: number;
    completeStart: number;
  };
}

function shortRejectLabel(
  code: 'dominated' | 'not_in_optimal_path' | 'pattern_exclusivity' | 'item_limit',
): string {
  switch (code) {
    case 'dominated':
      return 'Dominated in DP';
    case 'pattern_exclusivity':
      return '1-per-pattern rule';
    case 'item_limit':
      return 'Max exercises reached';
    case 'not_in_optimal_path':
      return 'Not in optimal path';
  }
}

export function useEnginePlayback(trace: EngineTracePayload | null) {
  const [currentStep, setCurrentStep] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [speed, setSpeed] = useState<PlaybackSpeed>(1);

  const totalSteps = trace?.events.length ?? 0;
  const safeStep = totalSteps > 0 ? Math.max(0, Math.min(currentStep, totalSteps - 1)) : 0;

  useEffect(() => {
    if (!isPlaying || totalSteps === 0) return;
    if (safeStep >= totalSteps - 1) return;

    const timer = setTimeout(() => {
      const next = safeStep + 1;
      setCurrentStep(next);
      if (next >= totalSteps - 1) {
        setIsPlaying(false);
      }
    }, SPEED_DELAY_MS[speed]);

    return () => clearTimeout(timer);
  }, [isPlaying, safeStep, speed, totalSteps]);

  const snapshot = useMemo<EngineSnapshot>(() => {
    const events = trace?.events ?? [];
    const candidates = trace?.candidates ?? [];

    let capacity = trace?.config.minutes ?? 0;
    let effectiveK = trace?.config.max_items ?? 0;
    let maxItems = trace?.config.max_items ?? 0;
    let groups: KnapsackTraceGroupMeta[] = [];

    let dpStart = 0;
    let backtrackStart = Math.max(0, events.length - 1);
    let completeStart = Math.max(0, events.length - 1);
    let foundDp = false;
    let foundBacktrack = false;

    for (let i = 0; i < events.length; i++) {
      const ev = events[i];
      if (ev.type === 'initialization') {
        capacity = ev.capacity;
        effectiveK = ev.effectiveK;
        maxItems = ev.maxItems;
        groups = ev.groups;
      }
      if (!foundDp && ev.type === 'pattern_constraint') {
        dpStart = i;
        foundDp = true;
      }
      if (!foundBacktrack && ev.type === 'backtracking') {
        backtrackStart = i;
        foundBacktrack = true;
      }
      if (ev.type === 'completed') {
        completeStart = i;
      }
    }

    const dpTable: number[][] = Array.from({ length: effectiveK + 1 }, () =>
      new Array<number>(capacity + 1).fill(0),
    );
    const candidateStates = new Map<number, CandidateVisualState>();
    for (const c of candidates) {
      candidateStates.set(c.id, { status: 'waiting' });
    }

    let activeGroupIndex: number | null = null;
    let processedGroupCount = 0;
    let activePattern: string | null = null;
    let activeItemId: number | null = null;
    let comparison: KnapsackTraceComparison | null = null;
    let focalCell: { k: number; w: number } | null = null;
    let dependencyCell: { k: number; w: number } | null = null;
    let updatedCells: { k: number; w: number }[] = [];
    let rejectedCell: { k: number; w: number } | null = null;
    const backtrackTrail: BacktrackTrailEntry[] = [];
    const backtrackPathCells: { k: number; w: number; selected: boolean }[] = [];
    const selectedIds: number[] = [];
    let bestTerminal: { k: number; w: number; score: number } | null = null;

    const limit = events.length > 0 ? safeStep : -1;
    for (let i = 0; i <= limit; i++) {
      const ev = events[i];
      const isCurrent = i === limit;

      if (isCurrent) {
        comparison = null;
        focalCell = null;
        dependencyCell = null;
        updatedCells = [];
        rejectedCell = null;
      }

      switch (ev.type) {
        case 'initialization':
          break;
        case 'skip_capacity':
          candidateStates.set(ev.itemId, {
            status: 'rejected',
            reason: `Exceeds ${ev.capacity}m capacity`,
          });
          if (isCurrent) {
            activeItemId = ev.itemId;
            activePattern = ev.pattern;
          }
          break;
        case 'item_limit_constraint':
          if (ev.phase === 'backtrack') {
            for (const id of ev.itemIds ?? []) {
              const prev = candidateStates.get(id);
              if (prev?.status !== 'selected') {
                candidateStates.set(id, { status: 'rejected', reason: 'Max exercises reached' });
              }
            }
            backtrackTrail.push({
              step: ev.step,
              groupIndex: ev.groupIndex,
              pattern: ev.pattern,
              k: ev.k ?? 0,
              w: ev.w ?? 0,
              score: 0,
              reason: ev.reason,
              kind: 'item_limit',
            });
          }
          break;
        case 'pattern_constraint':
          activeGroupIndex = ev.groupIndex;
          processedGroupCount = ev.groupIndex + 1;
          activePattern = ev.pattern;
          activeItemId = null;
          break;
        case 'consider_exercise':
          activeGroupIndex = ev.groupIndex;
          activePattern = ev.pattern;
          activeItemId = ev.itemId;
          candidateStates.set(ev.itemId, { status: 'evaluating', reason: 'Evaluating in DP' });
          break;
        case 'compare_include_exclude':
          activeGroupIndex = ev.groupIndex;
          activePattern = ev.pattern;
          activeItemId = ev.itemId;
          if (ev.comparison.decision === 'exclude') {
            candidateStates.set(ev.itemId, { status: 'rejected', reason: 'Dominated in DP' });
          }
          if (isCurrent) {
            comparison = ev.comparison;
            focalCell = { k: ev.comparison.k, w: ev.comparison.w };
            dependencyCell = { k: ev.comparison.prevK, w: ev.comparison.prevW };
            if (ev.comparison.decision === 'exclude') {
              rejectedCell = { k: ev.comparison.k, w: ev.comparison.w };
            }
          }
          break;
        case 'update_state':
          activeGroupIndex = ev.groupIndex;
          activePattern = ev.pattern;
          activeItemId = ev.itemId;
          candidateStates.set(ev.itemId, { status: 'eligible', reason: 'Viable DP candidate' });
          for (const upd of ev.updates) {
            if (dpTable[ev.k] && upd.w <= capacity) {
              dpTable[ev.k][upd.w] = upd.next;
            }
          }
          if (isCurrent) {
            comparison = ev.comparison;
            focalCell = { k: ev.comparison.k, w: ev.comparison.w };
            dependencyCell = { k: ev.comparison.prevK, w: ev.comparison.prevW };
            updatedCells = ev.updates.map((u) => ({ k: ev.k, w: u.w }));
          }
          break;
        case 'backtracking':
          activeGroupIndex = ev.groupIndex ?? null;
          activePattern = ev.pattern ?? null;
          activeItemId = ev.chosenItemId ?? null;
          if (ev.phase === 'find_best') {
            bestTerminal = { k: ev.k, w: ev.w, score: ev.score };
            backtrackPathCells.push({ k: ev.k, w: ev.w, selected: false });
            backtrackTrail.push({
              step: ev.step,
              k: ev.k,
              w: ev.w,
              score: ev.score,
              reason: ev.reason,
              kind: 'find_best',
            });
          } else {
            backtrackPathCells.push({
              k: ev.k,
              w: ev.w,
              selected: Boolean(ev.chosenItemId),
            });
            backtrackTrail.push({
              step: ev.step,
              groupIndex: ev.groupIndex,
              pattern: ev.pattern,
              k: ev.k,
              w: ev.w,
              score: ev.score,
              chosenItemId: ev.chosenItemId,
              chosenItemName: ev.chosenItemName,
              nextK: ev.nextK,
              nextW: ev.nextW,
              reason: ev.reason,
              kind: ev.chosenItemId ? 'selected' : 'skipped',
            });
          }
          if (isCurrent) {
            focalCell = { k: ev.k, w: ev.w };
            if (ev.nextK !== undefined && ev.nextW !== undefined && ev.chosenItemId) {
              dependencyCell = { k: ev.nextK, w: ev.nextW };
            }
          }
          break;
        case 'exercise_selected':
          activeGroupIndex = ev.groupIndex;
          activePattern = ev.pattern;
          activeItemId = ev.itemId;
          candidateStates.set(ev.itemId, { status: 'selected', reason: 'Selected in optimal plan' });
          selectedIds.push(ev.itemId);
          backtrackPathCells.push({ k: ev.toK, w: ev.toW, selected: false });
          if (isCurrent) {
            focalCell = { k: ev.fromK, w: ev.fromW };
            dependencyCell = { k: ev.toK, w: ev.toW };
          }
          break;
        case 'exercise_rejected':
          for (const id of ev.itemIds) {
            const cur = candidateStates.get(id);
            if (cur?.status !== 'selected') {
              candidateStates.set(id, {
                status: 'rejected',
                reason: shortRejectLabel(ev.reasonCode),
              });
            }
          }
          if (isCurrent && ev.k !== undefined && ev.w !== undefined) {
            rejectedCell = { k: ev.k, w: ev.w };
          }
          break;
        case 'completed':
          activeGroupIndex = null;
          activeItemId = null;
          break;
      }
    }

    const activeEvent = events[limit] ?? null;
    let phase: EngineSnapshot['phase'] = 'setup';
    let pipelineStage: EngineSnapshot['pipelineStage'] = 0;

    if (activeEvent) {
      switch (activeEvent.type) {
        case 'initialization':
          phase = 'setup';
          pipelineStage = 2;
          break;
        case 'skip_capacity':
          phase = 'setup';
          pipelineStage = 1;
          break;
        case 'item_limit_constraint':
          phase = activeEvent.phase === 'backtrack' ? 'backtrack' : 'setup';
          pipelineStage = activeEvent.phase === 'backtrack' ? 4 : 2;
          break;
        case 'pattern_constraint':
        case 'consider_exercise':
        case 'compare_include_exclude':
        case 'update_state':
          phase = 'dp';
          pipelineStage = 3;
          break;
        case 'exercise_rejected':
          phase = activeEvent.phase === 'backtrack' ? 'backtrack' : 'dp';
          pipelineStage = activeEvent.phase === 'backtrack' ? 4 : 3;
          break;
        case 'backtracking':
        case 'exercise_selected':
          phase = 'backtrack';
          pipelineStage = 4;
          break;
        case 'completed':
          phase = 'complete';
          pipelineStage = 5;
          break;
      }
    }

    return {
      totalSteps: events.length,
      currentStep: safeStep,
      activeEvent,
      phase,
      pipelineStage,
      capacity,
      effectiveK,
      maxItems,
      groups,
      dpTable,
      candidateStates,
      activeGroupIndex,
      processedGroupCount,
      activePattern,
      activeItemId,
      comparison,
      focalCell,
      dependencyCell,
      updatedCells,
      rejectedCell,
      backtrackTrail,
      backtrackPathCells,
      selectedIds,
      bestTerminal,
      phaseIndices: {
        dpStart,
        backtrackStart,
        completeStart,
      },
    };
  }, [trace, safeStep]);

  const play = useCallback(() => {
    if (totalSteps === 0) return;
    if (safeStep >= totalSteps - 1) {
      setCurrentStep(0);
    }
    setIsPlaying(true);
  }, [safeStep, totalSteps]);

  const pause = useCallback(() => {
    setIsPlaying(false);
  }, []);

  const resume = useCallback(() => {
    if (totalSteps === 0) return;
    if (safeStep >= totalSteps - 1) {
      setCurrentStep(0);
    }
    setIsPlaying(true);
  }, [safeStep, totalSteps]);

  const replay = useCallback(() => {
    if (totalSteps === 0) return;
    setCurrentStep(0);
    setIsPlaying(true);
  }, [totalSteps]);

  const nextStep = useCallback(() => {
    setIsPlaying(false);
    setCurrentStep((prev) => Math.min(Math.max(0, totalSteps - 1), prev + 1));
  }, [totalSteps]);

  const prevStep = useCallback(() => {
    setIsPlaying(false);
    setCurrentStep((prev) => Math.max(0, prev - 1));
  }, []);

  const seekTo = useCallback(
    (step: number) => {
      setIsPlaying(false);
      setCurrentStep(Math.max(0, Math.min(Math.max(0, totalSteps - 1), step)));
    },
    [totalSteps],
  );

  const reset = useCallback((autoPlay = false) => {
    setCurrentStep(0);
    setIsPlaying(autoPlay);
  }, []);

  return {
    snapshot,
    isPlaying,
    speed,
    setSpeed,
    play,
    pause,
    resume,
    replay,
    nextStep,
    prevStep,
    seekTo,
    reset,
  };
}
