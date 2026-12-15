/** Dates are YYYY-MM-DD, unique, newest first. A streak stays alive if the last workout was today or yesterday. */
export function streak(days: string[], today: string): number {
  const dayNumber = (d: string) => Date.parse(d) / 86_400_000;
  if (!days.length || dayNumber(today) - dayNumber(days[0]) > 1) return 0;
  let count = 1;
  while (count < days.length && dayNumber(days[count - 1]) - dayNumber(days[count]) === 1) count++;
  return count;
}
