import { isNoteDate } from "@/lib/daily-note";
import { recentEiaWindow } from "@/lib/eia";
import { getMonitorFeed } from "@/lib/oracle-intelligence";

/**
 * Dated daily-note archive from the public monitor file. Used when a live EIA
 * read fails during a production build or a later sitemap refresh. Dates come
 * from stored Brent prints that the daily pages can render as indexable notes.
 * The same 460-day / 360-row window as the live EIA read is applied here so a
 * fallback sitemap cannot list a noindex archive page.
 */
export function storedDailyNoteDates(now = new Date()): string[] {
  const prices = getMonitorFeed().prices;
  if (prices.status !== "ok") return [];
  const raw = prices.values.daily_note_dates;
  if (!Array.isArray(raw)) return [];
  const window = recentEiaWindow("daily", now);
  const dates: string[] = [];
  const seen = new Set<string>();
  for (const item of raw) {
    if (typeof item !== "string") continue;
    const date = item.slice(0, 10);
    if (!isNoteDate(date) || date < window.start || seen.has(date)) continue;
    seen.add(date);
    dates.push(date);
  }
  dates.sort((a, b) => b.localeCompare(a));
  return dates.slice(0, window.length);
}
