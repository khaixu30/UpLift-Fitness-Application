import type { Item } from './types';

export function greedy<T extends Item>(
  items: T[],
  capacity: number,
  maxItems = items.length,
): T[] {
  const used = new Set<string>();
  const plan: T[] = [];
  let left = capacity;

  for (const item of [...items].sort((a, b) => b.value / b.minutes - a.value / a.minutes)) {
    if (plan.length >= maxItems) break;
    if (item.minutes <= left && !used.has(item.pattern)) {
      plan.push(item);
      used.add(item.pattern);
      left -= item.minutes;
    }
  }

  return plan;
}
