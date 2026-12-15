export type Slot = { start: number; end: number };

export const toMinutes = (time: string): number => {
  const [h, m] = time.split(':').map(Number);
  return h * 60 + m;
};

export function maxSlots<T extends Slot>(slots: T[]): T[] {
  const chosen: T[] = [];
  for (const slot of [...slots].sort((a, b) => a.end - b.end)) {
    const last = chosen[chosen.length - 1];
    if (slot.end > slot.start && (!last || slot.start >= last.end)) chosen.push(slot);
  }
  return chosen;
}