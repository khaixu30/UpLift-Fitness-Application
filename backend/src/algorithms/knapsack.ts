import type { Item } from './types';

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

export type KnapsackTraceCollector = (event: KnapsackTraceEvent) => void;

type DistributiveOmit<T, K extends PropertyKey> = T extends unknown ? Omit<T, K> : never;
type KnapsackTraceEventInput = DistributiveOmit<KnapsackTraceEvent, 'step'>;

type TraceableMeta = { id?: number; name?: string; muscle_group?: string };

/**
 * Cardinality-constrained Grouped 0/1 Knapsack DP.
 * Picks at most one exercise per movement pattern (`item.pattern`),
 * at most `maxItems` exercises total, and total duration <= `capacity`.
 * Time complexity: O(G * K * W) where G = pattern groups, K = maxItems, W = capacity.
 */
export function knapsack<T extends Item>(
  items: T[],
  capacity: number,
  maxItems = items.length,
  onTrace?: KnapsackTraceCollector,
): T[] {
  const tracing = typeof onTrace === 'function';
  let stepCounter = 0;
  const emit = (event: KnapsackTraceEventInput) => {
    if (!onTrace) return;
    onTrace({ ...event, step: stepCounter++ } as KnapsackTraceEvent);
  };

  const itemMetaMap = new Map<T, { id: number; name: string; muscleGroup?: string }>();
  if (tracing) {
    items.forEach((item, idx) => {
      const meta = item as unknown as TraceableMeta;
      itemMetaMap.set(item, {
        id: typeof meta.id === 'number' ? meta.id : -(idx + 1),
        name: typeof meta.name === 'string' ? meta.name : `${item.pattern} #${idx + 1}`,
        muscleGroup: typeof meta.muscle_group === 'string' ? meta.muscle_group : undefined,
      });
    });
  }
  const metaOf = (item: T) =>
    itemMetaMap.get(item) ?? { id: -1, name: item.pattern, muscleGroup: undefined };

  const W = Math.max(0, Math.floor(capacity));
  const K = Math.max(0, Math.min(maxItems, items.length));
  if (W === 0 || K === 0) {
    if (tracing) {
      emit({
        type: 'initialization',
        capacity: W,
        maxItems: K,
        effectiveK: 0,
        totalCandidates: items.length,
        eligibleCandidates: 0,
        groupCount: 0,
        groups: [],
        reason:
          W === 0
            ? 'Time capacity is 0 minutes — no exercises can be scheduled.'
            : 'Candidate pool or item limit is 0 — no exercises to evaluate.',
      });
      emit({
        type: 'completed',
        selectedIds: [],
        totalMinutes: 0,
        totalScore: 0,
        bestK: 0,
        bestW: 0,
        capacity: W,
        effectiveK: 0,
        reason: 'Knapsack finished immediately with 0 selected exercises.',
      });
    }
    return [];
  }

  const groupsMap = new Map<string, T[]>();
  const skippedForCapacity: T[] = [];
  for (const item of items) {
    if (item.minutes <= 0 || item.minutes > W) {
      if (tracing) skippedForCapacity.push(item);
      continue;
    }
    const group = groupsMap.get(item.pattern);
    if (group) group.push(item);
    else groupsMap.set(item.pattern, [item]);
  }

  const groups = Array.from(groupsMap.values());
  const effectiveK = Math.min(K, groups.length);

  if (tracing) {
    const eligibleCount = items.length - skippedForCapacity.length;
    emit({
      type: 'initialization',
      capacity: W,
      maxItems: K,
      effectiveK,
      totalCandidates: items.length,
      eligibleCandidates: eligibleCount,
      groupCount: groups.length,
      groups: groups.map((g, groupIndex) => ({
        groupIndex,
        pattern: g[0].pattern,
        itemIds: g.map((it) => metaOf(it).id),
      })),
      reason: `Initialized DP table dp[${effectiveK + 1}][${W + 1}] across ${groups.length} pattern groups (capacity ${W}m, max ${effectiveK} exercises).`,
    });

    for (const skipped of skippedForCapacity) {
      const m = metaOf(skipped);
      emit({
        type: 'skip_capacity',
        itemId: m.id,
        itemName: m.name,
        pattern: skipped.pattern,
        minutes: skipped.minutes,
        value: skipped.value,
        capacity: W,
        reason:
          skipped.minutes <= 0
            ? `${m.name} skipped: invalid duration (${skipped.minutes}m).`
            : `${m.name} requires ${skipped.minutes}m, exceeding capacity W = ${W}m.`,
      });
    }

    if (groups.length > K) {
      emit({
        type: 'item_limit_constraint',
        phase: 'setup',
        maxItems: K,
        effectiveK,
        groupCount: groups.length,
        reason: `${groups.length} pattern groups fit within ${W}m, but session cardinality is capped at K = ${K} exercises.`,
      });
    }
  }

  if (effectiveK === 0) {
    if (tracing) {
      emit({
        type: 'completed',
        selectedIds: [],
        totalMinutes: 0,
        totalScore: 0,
        bestK: 0,
        bestW: 0,
        capacity: W,
        effectiveK: 0,
        reason: `No candidate exercises fit within ${W} minutes.`,
      });
    }
    return [];
  }

  // dp[k][w] = max value using <= k groups within w minutes
  let dp: number[][] = Array.from({ length: effectiveK + 1 }, () =>
    new Array<number>(W + 1).fill(0),
  );

  // choice[g][k][w] stores the chosen item from group g when transitioning to (k, w)
  const choices: (T | undefined)[][][] = [];
  const groupEligibleIds: Set<number>[] = tracing ? groups.map(() => new Set<number>()) : [];

  for (let g = 0; g < groups.length; g++) {
    const group = groups[g];
    const next = dp.map((row) => row.slice());
    const groupChoice: (T | undefined)[][] = Array.from({ length: effectiveK + 1 }, () =>
      new Array<T | undefined>(W + 1),
    );

    if (tracing) {
      const pattern = group[0].pattern;
      emit({
        type: 'pattern_constraint',
        groupIndex: g,
        totalGroups: groups.length,
        pattern,
        groupItemIds: group.map((it) => metaOf(it).id),
        itemCount: group.length,
        reason: `Pattern group ${g + 1}/${groups.length} (${pattern.replace(/_/g, ' ')}): evaluating ${group.length} exercise${group.length === 1 ? '' : 's'}. Reading from dp[k-1] enforces at most 1 exercise from this pattern.`,
      });
    }

    for (const item of group) {
      const m = tracing ? metaOf(item) : null;
      if (tracing && m) {
        emit({
          type: 'consider_exercise',
          groupIndex: g,
          pattern: item.pattern,
          itemId: m.id,
          itemName: m.name,
          muscleGroup: m.muscleGroup,
          minutes: item.minutes,
          value: item.value,
          reason: `Considering ${m.name} (${item.minutes}m, ${item.value} pts) for pattern "${item.pattern.replace(/_/g, ' ')}".`,
        });
      }

      let itemImproved = false;
      let bestRejectedComp: KnapsackTraceComparison | null = null;
      const improvedPasses: Array<{
        k: number;
        updates: KnapsackTraceCellUpdate[];
        comparison: KnapsackTraceComparison;
        replacedIds: number[];
      }> = [];

      for (let k = 1; k <= effectiveK; k++) {
        let updates: KnapsackTraceCellUpdate[] | null = null;
        let bestComp: KnapsackTraceComparison | null = null;
        let bestGain = -1;
        let replacedSet: Set<number> | null = null;

        for (let w = item.minutes; w <= W; w++) {
          const prevDp = dp[k - 1][w - item.minutes];
          const candidate = prevDp + item.value;
          const existing = next[k][w];
          if (candidate > existing) {
            if (tracing) {
              const prevChoice = groupChoice[k][w];
              if (prevChoice) {
                if (!replacedSet) replacedSet = new Set<number>();
                replacedSet.add(metaOf(prevChoice).id);
              }
              if (!updates) updates = [];
              updates.push({ w, prev: existing, next: candidate });
              const gain = candidate - existing;
              if (gain > bestGain) {
                bestGain = gain;
                bestComp = {
                  k,
                  w,
                  prevK: k - 1,
                  prevW: w - item.minutes,
                  prevDp,
                  itemValue: item.value,
                  includeValue: candidate,
                  excludeValue: existing,
                  decision: 'include',
                };
              }
            }
            next[k][w] = candidate;
            groupChoice[k][w] = item;
            itemImproved = true;
          } else if (tracing && !itemImproved) {
            const gap = existing - candidate;
            if (
              !bestRejectedComp ||
              gap < bestRejectedComp.excludeValue - bestRejectedComp.includeValue
            ) {
              bestRejectedComp = {
                k,
                w,
                prevK: k - 1,
                prevW: w - item.minutes,
                prevDp,
                itemValue: item.value,
                includeValue: candidate,
                excludeValue: existing,
                decision: 'exclude',
              };
            }
          }
        }

        if (tracing && updates && bestComp) {
          improvedPasses.push({
            k,
            updates,
            comparison: bestComp,
            replacedIds: replacedSet ? Array.from(replacedSet) : [],
          });
        }
      }

      if (tracing && m) {
        if (itemImproved && improvedPasses.length > 0) {
          groupEligibleIds[g].add(m.id);
          const leadPass = improvedPasses.reduce((best, cur) =>
            cur.comparison.includeValue - cur.comparison.excludeValue >
            best.comparison.includeValue - best.comparison.excludeValue
              ? cur
              : best,
          );
          const c = leadPass.comparison;
          emit({
            type: 'compare_include_exclude',
            groupIndex: g,
            pattern: item.pattern,
            itemId: m.id,
            itemName: m.name,
            comparison: c,
            reason: `At (k=${c.k}, w=${c.w}m), including ${m.name} yields dp[${c.prevK}][${c.prevW}] + ${c.itemValue} = ${c.includeValue} pts vs excluding (${c.excludeValue} pts). Include wins.`,
          });

          for (const pass of improvedPasses) {
            const pc = pass.comparison;
            emit({
              type: 'update_state',
              groupIndex: g,
              pattern: item.pattern,
              itemId: m.id,
              itemName: m.name,
              k: pass.k,
              comparison: pc,
              updates: pass.updates,
              replacedItemIds: pass.replacedIds,
              reason: `Updated ${pass.updates.length} cell${pass.updates.length === 1 ? '' : 's'} in row k=${pass.k} (peak dp[${pc.k}][${pc.w}] = ${pc.includeValue} pts)${
                pass.replacedIds.length > 0
                  ? ', replacing prior candidate in same pattern group'
                  : ''
              }.`,
            });
          }
        } else if (bestRejectedComp) {
          const c = bestRejectedComp;
          emit({
            type: 'compare_include_exclude',
            groupIndex: g,
            pattern: item.pattern,
            itemId: m.id,
            itemName: m.name,
            comparison: c,
            reason: `Excluding ${m.name} wins across all states (e.g. at k=${c.k}, w=${c.w}m: include ${c.includeValue} pts <= existing ${c.excludeValue} pts).`,
          });
          emit({
            type: 'exercise_rejected',
            phase: 'dp',
            groupIndex: g,
            pattern: item.pattern,
            itemIds: [m.id],
            itemName: m.name,
            k: c.k,
            w: c.w,
            reasonCode: 'dominated',
            reason: `${m.name} is dominated: existing DP solutions already achieve >= ${c.includeValue} pts at every valid (k, w).`,
          });
        }
      }
    }

    dp = next;
    choices.push(groupChoice);
  }

  // Pick (bestK, bestW) achieving maximum score (preferring fewer wasted minutes on ties)
  let bestScore = -1;
  let bestK = 0;
  let bestW = 0;
  for (let k = 1; k <= effectiveK; k++) {
    for (let w = 0; w <= W; w++) {
      if (dp[k][w] > bestScore) {
        bestScore = dp[k][w];
        bestK = k;
        bestW = w;
      }
    }
  }

  if (tracing) {
    emit({
      type: 'backtracking',
      phase: 'find_best',
      k: bestK,
      w: bestW,
      score: Math.max(0, bestScore),
      reason: `DP complete. Optimal terminal state found at dp[k=${bestK}][w=${bestW}m] = ${Math.max(0, bestScore)} pts (preferring fewest minutes on ties).`,
    });
  }

  const plan: T[] = [];
  let k = bestK;
  let w = bestW;
  let g = choices.length - 1;
  for (; g >= 0 && k > 0; g--) {
    const item = choices[g][k][w];
    const pattern = groups[g][0].pattern;
    if (tracing) {
      const m = item ? metaOf(item) : null;
      emit({
        type: 'backtracking',
        phase: 'step',
        groupIndex: g,
        pattern,
        k,
        w,
        score: dp[k][w],
        chosenItemId: m?.id,
        chosenItemName: m?.name,
        nextK: item ? k - 1 : k,
        nextW: item ? w - item.minutes : w,
        reason: item && m
          ? `Inspecting choice[${g}][k=${k}][w=${w}m]: found ${m.name} (${item.minutes}m, ${item.value} pts). Transitioning to (k=${k - 1}, w=${w - item.minutes}m).`
          : `Inspecting choice[${g}][k=${k}][w=${w}m]: no exercise from "${pattern.replace(/_/g, ' ')}" selected; carrying state (k=${k}, w=${w}m).`,
      });
    }

    if (item) {
      plan.push(item);
      if (tracing) {
        const m = metaOf(item);
        const displacedIds = Array.from(groupEligibleIds[g]).filter((id) => id !== m.id);
        emit({
          type: 'exercise_selected',
          groupIndex: g,
          pattern: item.pattern,
          itemId: m.id,
          itemName: m.name,
          minutes: item.minutes,
          value: item.value,
          fromK: k,
          fromW: w,
          toK: k - 1,
          toW: w - item.minutes,
          displacedItemIds: displacedIds,
          reason: `Selected ${m.name} (+${item.value} pts, ${item.minutes}m) for pattern "${item.pattern.replace(/_/g, ' ')}".`,
        });
        if (displacedIds.length > 0) {
          emit({
            type: 'exercise_rejected',
            phase: 'backtrack',
            groupIndex: g,
            pattern: item.pattern,
            itemIds: displacedIds,
            k,
            w,
            reasonCode: 'pattern_exclusivity',
            reason: `${displacedIds.length} other eligible exercise${displacedIds.length === 1 ? '' : 's'} in "${item.pattern.replace(/_/g, ' ')}" excluded by 1-per-pattern rule.`,
          });
        }
      }
      w -= item.minutes;
      k -= 1;
    } else if (tracing) {
      const skippedEligible = Array.from(groupEligibleIds[g]);
      if (skippedEligible.length > 0) {
        emit({
          type: 'exercise_rejected',
          phase: 'backtrack',
          groupIndex: g,
          pattern,
          itemIds: skippedEligible,
          k,
          w,
          reasonCode: 'not_in_optimal_path',
          reason: `Group "${pattern.replace(/_/g, ' ')}" skipped in optimal backtrack path at (k=${k}, w=${w}m).`,
        });
      }
    }
  }

  if (tracing && g >= 0 && k === 0) {
    const remainingIds: number[] = [];
    for (let rem = g; rem >= 0; rem--) {
      for (const id of groupEligibleIds[rem]) remainingIds.push(id);
    }
    emit({
      type: 'item_limit_constraint',
      phase: 'backtrack',
      maxItems: K,
      effectiveK,
      groupCount: groups.length,
      groupIndex: g,
      pattern: groups[g][0].pattern,
      itemIds: remainingIds,
      k: 0,
      w,
      reason: `Exercise limit reached (k = 0 after selecting ${plan.length} exercises). Remaining ${g + 1} pattern group${g === 0 ? '' : 's'} skipped.`,
    });
  }

  const ordered = plan.reverse();
  if (tracing) {
    emit({
      type: 'completed',
      selectedIds: ordered.map((it) => metaOf(it).id),
      totalMinutes: ordered.reduce((sum, it) => sum + it.minutes, 0),
      totalScore: ordered.reduce((sum, it) => sum + it.value, 0),
      bestK,
      bestW,
      capacity: W,
      effectiveK,
      reason: `Optimization complete: selected ${ordered.length} exercises (${ordered.reduce((sum, it) => sum + it.minutes, 0)}/${W}m, total score ${ordered.reduce((sum, it) => sum + it.value, 0)} pts).`,
    });
  }

  return ordered;
}
