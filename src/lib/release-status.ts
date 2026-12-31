import {
  expectedCotReportDate,
  expectedWpsrWeekEnding,
  lastPassedReleases,
  upcomingReleases,
  type ReleaseEvent,
} from "@/lib/release-calendar";
import { nymexCotDate, getGlobalPositioningFeed } from "@/lib/cot-positioning";
import { getEiaWeekly } from "@/lib/eia-weekly";
import { getMarketSnapshot } from "@/lib/market-snapshot";
import { dateAt, getMonitorFeed } from "@/lib/oracle-intelligence";

const GRACE_MS = 6 * 60 * 60 * 1000;

export type ReleaseStripState = "upcoming" | "awaiting" | "current" | "link-only";

export interface ReleaseStripItem {
  id: ReleaseEvent["id"];
  title: string;
  whenUk: string;
  href: string;
  state: ReleaseStripState;
  detail: string;
}

function dateOnly(value: string | null | undefined): string | null {
  if (!value) return null;
  return value.slice(0, 10);
}

function awaiting(stored: string | null, expected: string, releasedAt: string, now: Date): boolean {
  if (!stored) return false;
  if (now.getTime() - new Date(releasedAt).getTime() < GRACE_MS) return false;
  return stored < expected;
}

/**
 * Upcoming EIA, CFTC and Baker Hughes releases in UK time, plus an awaiting
 * state when a holiday-aware release has passed and the stored print is older
 * than the observation that release should have published.
 */
export function releaseStripItems(
  now: Date,
  stored: { eiaWeekEnding: string | null; cotReportDate: string | null },
): ReleaseStripItem[] {
  const upcoming = upcomingReleases(now);
  const passed = lastPassedReleases(now);
  return upcoming.map((event) => {
    const last = passed.find((item) => item.id === event.id);
    if (event.id === "baker-hughes") {
      return {
        id: event.id,
        title: event.title,
        whenUk: event.whenUk,
        href: event.href,
        state: "link-only" as const,
        detail: "Link only. This site does not store Baker Hughes rig-count figures.",
      };
    }
    if (!last) {
      return {
        id: event.id,
        title: event.title,
        whenUk: event.whenUk,
        href: event.href,
        state: "upcoming" as const,
        detail: event.detail,
      };
    }
    const lastDay = last.at.slice(0, 10);
    if (event.id === "eia-wpsr") {
      const expected = expectedWpsrWeekEnding(lastDay);
      const late = awaiting(dateOnly(stored.eiaWeekEnding), expected, last.at, now);
      return {
        id: event.id,
        title: event.title,
        whenUk: event.whenUk,
        href: event.href,
        state: late ? "awaiting" : stored.eiaWeekEnding ? "current" : "upcoming",
        detail: late
          ? `Awaiting update. Last scheduled release ${last.whenUk}; stored week ending ${stored.eiaWeekEnding ?? "none"}, expected ${expected}.`
          : event.detail,
      };
    }
    const expected = expectedCotReportDate(lastDay);
    const late = awaiting(dateOnly(stored.cotReportDate), expected, last.at, now);
    return {
      id: event.id,
      title: event.title,
      whenUk: event.whenUk,
      href: event.href,
      state: late ? "awaiting" : stored.cotReportDate ? "current" : "upcoming",
      detail: late
        ? `Awaiting update. Last scheduled release ${last.whenUk}; stored report ${stored.cotReportDate ?? "none"}, expected ${expected}.`
        : event.detail,
    };
  });
}

function newestDate(...values: Array<string | null | undefined>): string | null {
  let best: string | null = null;
  for (const value of values) {
    const day = dateOnly(value);
    if (!day) continue;
    if (!best || day > best) best = day;
  }
  return best;
}

function monitorEiaWeekEnding(): string | null {
  const inventories = getMonitorFeed().inventories;
  if (inventories.status !== "ok") return null;
  return dateAt(inventories.values, "us_commercial_crude.week_ending") ?? inventories.asOf;
}

/**
 * Stored EIA week-ending and NYMEX COT dates. ICE Brent is not used for lateness.
 * The WPSR week is the newest of the monitor inventories module and the stored
 * market snapshot, so a lagging file cannot disagree with the other stored week.
 */
export function storedReleaseDates(): { eiaWeekEnding: string | null; cotReportDate: string | null } {
  const snapshotWeek = getMarketSnapshot().eia.rows[0]?.weekEnding ?? null;
  return {
    eiaWeekEnding: newestDate(monitorEiaWeekEnding(), snapshotWeek),
    cotReportDate: nymexCotDate(getGlobalPositioningFeed()),
  };
}

/**
 * Same WPSR week the ticker and /eia-weekly use: live weekly when it loads,
 * otherwise the newest stored week. Homepage and dashboard status must call this.
 */
export async function currentReleaseDates(): Promise<{ eiaWeekEnding: string | null; cotReportDate: string | null }> {
  const stored = storedReleaseDates();
  const weekly = await getEiaWeekly();
  return {
    eiaWeekEnding: newestDate(weekly?.report.weekEnding, stored.eiaWeekEnding),
    cotReportDate: stored.cotReportDate,
  };
}
