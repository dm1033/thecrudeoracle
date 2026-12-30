import { dateAt, getMonitorFeed, num } from "@/lib/oracle-intelligence";
import type { PricePoint } from "@/lib/daily-note";

export interface StoredHenryHubPrint {
  date: string;
  value: number;
  previousDate: string | null;
  change: number | null;
}

/**
 * Last stored EIA Henry Hub print from the public monitor file.
 * Used when a live RNGWHHD read fails. The figure and date come from that
 * file; nothing is invented.
 */
export function storedHenryHubPrint(): StoredHenryHubPrint | null {
  const prices = getMonitorFeed().prices;
  if (prices.status !== "ok") return null;
  const value = num(prices.values, "henry_hub_usd_mmbtu");
  const date = dateAt(prices.values, "henry_hub_date") ?? prices.asOf.slice(0, 10);
  if (value == null || !date) return null;
  const change = num(prices.values, "changes.henry_hub.change");
  const previousDate = dateAt(prices.values, "changes.henry_hub.previous_date");
  return { date: date.slice(0, 10), value, previousDate, change };
}

/** History points for the stored print, including the previous day when present. */
export function storedHenryHubHistory(): PricePoint[] {
  const stored = storedHenryHubPrint();
  if (!stored) return [];
  const points: PricePoint[] = [];
  if (stored.previousDate && stored.change != null) {
    points.push({ date: stored.previousDate, value: Math.round((stored.value - stored.change) * 100) / 100 });
  }
  points.push({ date: stored.date, value: stored.value });
  return points;
}
