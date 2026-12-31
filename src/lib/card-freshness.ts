import { formatLongDate } from "@/lib/daily-note";
import {
  expectedCotReportDate,
  expectedWpsrWeekEnding,
  lastPassedReleases,
  upcomingReleases,
} from "@/lib/release-calendar";

/** Hours after a scheduled release before a missing print is called delayed. */
export const RELEASE_GRACE_MS = 6 * 60 * 60 * 1000;

export type CardReleaseKind = "eia-wpsr" | "cftc-cot" | "eia-spot" | "fred-daily" | "steo" | "other";

export interface CardReleaseStatus {
  periodLabel: string;
  nextRelease: string;
  latestOfficial: boolean;
  missedRelease: boolean;
}

function dateOnly(value: string): string {
  return value.slice(0, 10);
}

function addUtcDays(isoDate: string, days: number): string {
  const parsed = Date.parse(`${isoDate}T00:00:00Z`);
  return new Date(parsed + days * 86_400_000).toISOString().slice(0, 10);
}

function weekdayUtc(isoDate: string): number {
  return new Date(`${isoDate}T00:00:00Z`).getUTCDay();
}

/** Next weekday after `from`, skipping Saturday and Sunday. */
export function nextWeekday(from: string): string {
  let cursor = addUtcDays(from, 1);
  while (weekdayUtc(cursor) === 0 || weekdayUtc(cursor) === 6) {
    cursor = addUtcDays(cursor, 1);
  }
  return cursor;
}

function previousWeekday(from: Date): string {
  let cursor = from.toISOString().slice(0, 10);
  do {
    cursor = addUtcDays(cursor, -1);
  } while (weekdayUtc(cursor) === 0 || weekdayUtc(cursor) === 6);
  return cursor;
}

function businessDaysBehind(asOf: string, now: Date): number {
  let cursor = dateOnly(asOf);
  const today = now.toISOString().slice(0, 10);
  let behind = 0;
  while (cursor < today && behind < 20) {
    cursor = addUtcDays(cursor, 1);
    if (weekdayUtc(cursor) !== 0 && weekdayUtc(cursor) !== 6) behind += 1;
  }
  return behind;
}

export function periodLabelFor(kind: CardReleaseKind, asOf: string): string {
  const day = dateOnly(asOf);
  if (kind === "eia-wpsr") return `Week ending ${formatLongDate(day)}`;
  if (kind === "cftc-cot") return `Report date ${formatLongDate(day)}`;
  if (kind === "steo") return asOf;
  return formatLongDate(day);
}

function missedWeekly(
  stored: string,
  now: Date,
  expectedForReleaseDay: (releaseDay: string) => string,
  releaseId: "eia-wpsr" | "cftc-cot",
): boolean {
  const last = lastPassedReleases(now).find((event) => event.id === releaseId);
  if (!last) return false;
  if (now.getTime() - new Date(last.at).getTime() < RELEASE_GRACE_MS) return false;
  return dateOnly(stored) < expectedForReleaseDay(last.at.slice(0, 10));
}

export function cardReleaseStatus(
  kind: CardReleaseKind,
  asOf: string,
  now: Date = new Date(),
  extras?: { steoNext?: string | null; periodLabel?: string; steoRelease?: string | null },
): CardReleaseStatus {
  const periodLabel = extras?.periodLabel ?? periodLabelFor(kind, asOf);
  if (kind === "eia-wpsr" || kind === "eia-spot") {
    const next = upcomingReleases(now).find((event) => event.id === "eia-wpsr");
    const missedRelease = missedWeekly(asOf, now, expectedWpsrWeekEnding, "eia-wpsr");
    return {
      periodLabel,
      nextRelease: next ? next.whenUk : "next EIA Weekly Petroleum Status Report",
      latestOfficial: !missedRelease,
      missedRelease,
    };
  }
  if (kind === "cftc-cot") {
    const next = upcomingReleases(now).find((event) => event.id === "cftc-cot");
    const missedRelease = missedWeekly(asOf, now, expectedCotReportDate, "cftc-cot");
    return {
      periodLabel,
      nextRelease: next ? next.whenUk : "next CFTC Commitments of Traders report",
      latestOfficial: !missedRelease,
      missedRelease,
    };
  }
  if (kind === "fred-daily") {
    const missedRelease = businessDaysBehind(asOf, now) > 4;
    const next = nextWeekday(now.toISOString().slice(0, 10));
    return {
      periodLabel,
      nextRelease: formatLongDate(next),
      latestOfficial: !missedRelease,
      missedRelease,
    };
  }
  if (kind === "steo") {
    const next = extras?.steoNext ?? null;
    const release = extras?.steoRelease ?? dateOnly(asOf);
    const missedRelease = Boolean(next && next < now.toISOString().slice(0, 10) && release < next);
    return {
      periodLabel,
      nextRelease: next ? `EIA STEO ${formatLongDate(next)}` : "next monthly EIA STEO release",
      latestOfficial: !missedRelease,
      missedRelease,
    };
  }
  return {
    periodLabel,
    nextRelease: "next official release",
    latestOfficial: true,
    missedRelease: false,
  };
}

export function releaseKindForCard(id: string): CardReleaseKind {
  if (id === "us-crude" || id === "cushing") return "eia-wpsr";
  if (id === "wti-positioning") return "cftc-cot";
  if (id === "brent" || id === "wti" || id === "henry-hub" || id === "crack-321") return "eia-spot";
  if (id === "dollar" || id === "real-yield") return "fred-daily";
  if (id.startsWith("steo-")) return "steo";
  return "other";
}
