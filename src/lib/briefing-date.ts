import { formatLongDate } from "@/lib/daily-note";

/** Human-readable headline date for NewsArticle JSON-LD. ISO timestamps stay in datePublished. */
export function briefingHeadlineDate(iso: string): string {
  const day = iso.slice(0, 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return iso;
  return formatLongDate(day);
}
