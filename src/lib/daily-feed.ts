import { unstable_cache } from "next/cache";
import {
  EIA_DATA_REVALIDATE_SECONDS,
  logEiaFallback,
  readEiaApiKey,
  resetEiaTransport,
  type EiaObservation,
} from "@/lib/eia";
import { getSharedDailySpots, resetSharedDailySpotsCache } from "@/lib/eia-daily-spots";
import { buildDailyNote, isNoteDate, noteDates, type DailyNote, type PricePoint } from "@/lib/daily-note";
import { storedHenryHubHistory } from "@/lib/stored-henry-hub";
import { storedDailyNoteDates } from "@/lib/stored-daily-notes";

/** Same age cap as the homepage overlay. Older last-good prints are not shown as a morning note. */
const MAX_AGE_DAYS = 21;
const MEMORY_TTL_MS = EIA_DATA_REVALIDATE_SECONDS * 1000;

export interface SpotHistory {
  brent: PricePoint[];
  wti: PricePoint[];
  henryHub: PricePoint[] | null;
  fetchedAt: string;
}

export interface DailyFeed {
  history: SpotHistory;
  /** True when this read is a previous successful EIA payload after a failed refresh. */
  fallback: boolean;
}

export type DailyNoteResult =
  | {
      status: "ready";
      note: DailyNote;
      fetchedAt: string;
      fallback: boolean;
      archiveDates: string[];
    }
  | { status: "unavailable" }
  | { status: "missing"; latestDate: string | null };

interface MemoryEntry {
  at: number;
  value: SpotHistory;
}

let memory: MemoryEntry | null = null;
let pending: Promise<SpotHistory> | null = null;
let refreshFailed = false;
/** Last successful sitemap archive list. A later failed read must not drop these dates. */
let lastSitemapNoteDates: string[] = [];

function toPoints(rows: readonly EiaObservation[]): PricePoint[] {
  return rows.map((row) => ({ date: row.date.slice(0, 10), value: row.value }));
}

function newestBrent(history: SpotHistory): string {
  return history.brent.reduce((best, point) => (point.date > best ? point.date : best), "");
}

function fresh(date: string, now = Date.now()): boolean {
  const parsed = Date.parse(`${date.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(parsed)) return false;
  const ageDays = (now - parsed) / 86_400_000;
  return ageDays >= -1 && ageDays <= MAX_AGE_DAYS;
}

function servable(history: SpotHistory, now = Date.now()): boolean {
  return history.brent.length > 0 && history.wti.length > 0 && fresh(newestBrent(history), now);
}

async function loadHistory(): Promise<SpotHistory> {
  if (!readEiaApiKey()) {
    throw new Error("EIA API key is not set");
  }
  const spots = await getSharedDailySpots();
  if (!spots.brent || !spots.wti) {
    const detail = [spots.brentError, spots.wtiError].filter(Boolean).join("; ");
    logEiaFallback("fetch error", detail || "Brent or WTI spot was not available");
    throw new Error("EIA Brent or WTI spot was not available");
  }
  const liveHub = spots.hub ? toPoints(spots.hub.observations) : [];
  const storedHub = storedHenryHubHistory();
  const history: SpotHistory = {
    brent: toPoints(spots.brent.observations),
    wti: toPoints(spots.wti.observations),
    henryHub: liveHub.length ? liveHub : storedHub.length ? storedHub : null,
    fetchedAt: spots.fetchedAt,
  };
  const newest = newestBrent(history);
  if (!fresh(newest)) {
    logEiaFallback("stale data", `Brent print ${newest} is outside the ${MAX_AGE_DAYS}-day window`);
    throw new Error(`EIA Brent print ${newest} is outside the ${MAX_AGE_DAYS}-day window`);
  }
  return history;
}

const loadCachedHistory = unstable_cache(loadHistory, ["daily-note-eia-v2"], {
  revalidate: EIA_DATA_REVALIDATE_SECONDS,
  tags: ["daily-note", "eia-spot", "eia-brent-wti"],
});

async function refresh(): Promise<SpotHistory> {
  if (!pending) {
    pending = (async () => {
      try {
        return await loadCachedHistory();
      } catch (err) {
        if (err instanceof Error && err.message.includes("incrementalCache missing")) return loadHistory();
        throw err;
      }
    })()
      .then((value) => {
        memory = { at: Date.now(), value };
        return value;
      })
      .finally(() => {
        pending = null;
      });
  }
  return pending;
}

function refreshInBackground(): void {
  void refresh()
    .then(() => {
      refreshFailed = false;
    })
    .catch(() => {
      refreshFailed = true;
    });
}

/**
 * Brent, WTI and Henry Hub history from the EIA API.
 * A warm snapshot is returned without waiting, including after it is due for
 * a refresh. A failed refresh keeps the last good snapshot when that print is
 * still inside the age window. No desk marks.
 */
export async function getDailyFeed(): Promise<DailyFeed | null> {
  if (!readEiaApiKey()) return null;
  if (memory && servable(memory.value)) {
    if (Date.now() - memory.at >= MEMORY_TTL_MS) refreshInBackground();
    return { history: memory.value, fallback: refreshFailed };
  }
  try {
    refreshFailed = false;
    return { history: await refresh(), fallback: false };
  } catch {
    refreshFailed = true;
    if (memory && servable(memory.value)) return { history: memory.value, fallback: true };
    return null;
  }
}

export async function loadDailyNote(date: string): Promise<DailyNoteResult> {
  const feed = await getDailyFeed();
  if (!feed) return { status: "unavailable" };
  const archiveDates = noteDates(feed.history.brent);
  const asOf = date === "latest" ? archiveDates[0] : date;
  if (!asOf) return { status: "unavailable" };
  const note = buildDailyNote({
    asOf,
    brent: feed.history.brent,
    wti: feed.history.wti,
    henryHub: feed.history.henryHub,
    exact: true,
  });
  if (!note) return { status: "missing", latestDate: archiveDates[0] ?? null };
  return {
    status: "ready",
    note,
    fetchedAt: feed.history.fetchedAt,
    fallback: feed.fallback,
    archiveDates,
  };
}

function publishedNoteDates(history: SpotHistory): string[] {
  return noteDates(history.brent).filter((date) => {
    if (!isNoteDate(date)) return false;
    return Boolean(
      buildDailyNote({
        asOf: date,
        brent: history.brent,
        wti: history.wti,
        henryHub: history.henryHub,
        exact: true,
      }),
    );
  });
}

export async function listDailyNoteDates(): Promise<string[]> {
  try {
    const feed = await getDailyFeed();
    if (!feed) return [];
    return publishedNoteDates(feed.history);
  } catch {
    return [];
  }
}

/**
 * Dates for sitemap.xml. A transient EIA miss must not fail the production
 * build or publish an archive-less sitemap: reuse the last successful list,
 * then the stored archive dates from the public monitor file. An empty list
 * is returned only when none of those sources has a date.
 */
export async function listDailyNoteDatesForSitemap(): Promise<string[]> {
  const dates = await listDailyNoteDates();
  if (dates.length > 0) {
    lastSitemapNoteDates = dates;
    return dates;
  }
  if (lastSitemapNoteDates.length > 0) return lastSitemapNoteDates;
  const stored = storedDailyNoteDates();
  if (stored.length > 0) {
    lastSitemapNoteDates = stored;
    return stored;
  }
  return [];
}

/** Test helper: seed or clear the last successful sitemap archive list. */
export function setLastSitemapNoteDates(dates: readonly string[]): void {
  lastSitemapNoteDates = [...dates];
}

/** Drops the in-process snapshot. Used by tests. */
export function resetDailyFeedCache(): void {
  memory = null;
  pending = null;
  refreshFailed = false;
  lastSitemapNoteDates = [];
  resetSharedDailySpotsCache();
  resetEiaTransport();
}

/** Test helper: the next read should treat the in-process snapshot as stale. */
export function expireDailyFeedCache(): void {
  if (memory) memory.at = 0;
}
