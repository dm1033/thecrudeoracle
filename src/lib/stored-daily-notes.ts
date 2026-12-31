import { isNoteDate } from "@/lib/daily-note";
import { getMonitorFeed } from "@/lib/oracle-intelligence";

/**
 * Dated daily-note archive from the public monitor file. Used when a live EIA
 * read fails during a production build or a later sitemap refresh. Dates come
 * from stored Brent and WTI prints; nothing is invented.
 */
export function storedDailyNoteDates(): string[] {
  const prices = getMonitorFeed().prices;
  if (prices.status !== "ok") return [];
  const raw = prices.values.daily_note_dates;
  if (!Array.isArray(raw)) return [];
  const dates: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const date = item.slice(0, 10);
    if (!isNoteDate(date) || seen.has(date)) continue;
    seen.add(date);
    dates.push(date);
  }
  return dates;
}
