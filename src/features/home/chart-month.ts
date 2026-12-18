/** The month the chart card describes: the bar chosen, or else the current month (the last). */
export function chartMonth<T extends { month: string }>(
  months: readonly T[],
  chosen: string | null,
): T | undefined {
  return months.find((item) => item.month === chosen) ?? months[months.length - 1];
}
