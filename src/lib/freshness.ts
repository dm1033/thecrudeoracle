/** True when a value is older than its stated update cadence. */
export function isDelayed(lastUpdated: string, staleAfterHours: number, now = Date.now()): boolean {
  const parsed = Date.parse(lastUpdated);
  if (Number.isNaN(parsed)) return false;
  return (now - parsed) / 3_600_000 > staleAfterHours;
}
