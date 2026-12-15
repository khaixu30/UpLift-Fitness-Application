export function mergeSort<T>(list: T[], compare: (a: T, b: T) => number): T[] {
  if (list.length < 2) return [...list];
  const mid = list.length >> 1;
  const left = mergeSort(list.slice(0, mid), compare);
  const right = mergeSort(list.slice(mid), compare);
  const merged: T[] = [];
  let i = 0;
  let j = 0;
  while (i < left.length && j < right.length) {
    merged.push(compare(left[i], right[j]) <= 0 ? left[i++] : right[j++]);
  }
  return merged.concat(left.slice(i), right.slice(j));
}

export function rankLeaderboard<T extends { minutes: number }>(rows: T[]): (T & { rank: number })[] {
  const sorted = mergeSort(rows, (a, b) => b.minutes - a.minutes);
  let rank = 0;
  return sorted.map((row, i) => {
    if (i === 0 || row.minutes !== sorted[i - 1].minutes) rank = i + 1;
    return { ...row, rank };
  });
}