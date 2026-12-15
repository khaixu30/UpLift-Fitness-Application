import type { Item } from './types';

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
): T[] {
  const W = Math.max(0, Math.floor(capacity));
  const K = Math.max(0, Math.min(maxItems, items.length));
  if (W === 0 || K === 0) return [];

  const groupsMap = new Map<string, T[]>();
  for (const item of items) {
    if (item.minutes <= 0 || item.minutes > W) continue;
    const group = groupsMap.get(item.pattern);
    if (group) group.push(item);
    else groupsMap.set(item.pattern, [item]);
  }

  const groups = Array.from(groupsMap.values());
  const effectiveK = Math.min(K, groups.length);
  if (effectiveK === 0) return [];

  // dp[k][w] = max value using <= k groups within w minutes
  let dp: number[][] = Array.from({ length: effectiveK + 1 }, () =>
    new Array<number>(W + 1).fill(0),
  );

  // choice[g][k][w] stores the chosen item from group g when transitioning to (k, w)
  const choices: (T | undefined)[][][] = [];

  for (const group of groups) {
    const next = dp.map((row) => row.slice());
    const groupChoice: (T | undefined)[][] = Array.from({ length: effectiveK + 1 }, () =>
      new Array<T | undefined>(W + 1),
    );

    for (const item of group) {
      for (let k = 1; k <= effectiveK; k++) {
        for (let w = item.minutes; w <= W; w++) {
          const candidate = dp[k - 1][w - item.minutes] + item.value;
          if (candidate > next[k][w]) {
            next[k][w] = candidate;
            groupChoice[k][w] = item;
          }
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

  const plan: T[] = [];
  let k = bestK;
  let w = bestW;
  for (let g = choices.length - 1; g >= 0 && k > 0; g--) {
    const item = choices[g][k][w];
    if (item) {
      plan.push(item);
      w -= item.minutes;
      k -= 1;
    }
  }

  return plan.reverse();
}
