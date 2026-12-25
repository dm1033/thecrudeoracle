import steoSnapshotJson from "../../public/data/steo.json";
import { cachedFeed } from "@/lib/cached-feed";
import { DEFAULT_MAX_RETRIES, DEFAULT_TIMEOUT_MS, EIA_API_BASE, fetchWithRetry, readEiaApiKey, redactApiKey } from "@/lib/eia";

/**
 * World oil balance from the EIA Short-Term Energy Outlook (STEO).
 * The site reads the EIA Open Data API when a key is set, and otherwise the
 * committed snapshot in public/data/steo.json, which is rebuilt from EIA's
 * published STEO workbook. STEO is EIA's own monthly publication: months
 * through the workbook's last historical month are EIA estimates, later
 * months are EIA forecasts. Nothing here is measured or forecast by The
 * Crude Oracle.
 *
 * Series labels and units shown on the site come from EIA, not from labels
 * typed here, so a wrong series id cannot be mislabelled: it simply does
 * not load.
 */

/** STEO series requested. `role` only decides where a series is used on the page. */
export const STEO_SERIES = [
  { id: "PAPR_WORLD", role: "world_supply" },
  { id: "PATC_WORLD", role: "world_demand" },
  { id: "PAPR_OPEC", role: "supply" },
  { id: "PAPR_NONOPEC", role: "supply" },
  { id: "COPR_OPEC", role: "supply" },
  { id: "COPRPUS", role: "supply" },
  { id: "COPS_OPEC", role: "supply" },
  { id: "PADI_OPEC", role: "supply" },
  { id: "PADI_NONOPEC", role: "supply" },
  { id: "PATC_OECD", role: "demand" },
  { id: "PATC_NON_OECD", role: "demand" },
  { id: "PASC_OECD_T3", role: "stocks" },
] as const;

export const STEO_SPARE_CAPACITY_METHODOLOGY_NOTE =
  "EIA defines OPEC surplus crude production capacity (COPS_OPEC) as volume that can be brought online within 30 days and sustained for at least 90 days. Following 2026 Strait of Hormuz transit disruptions and the UAE's formal exit from OPEC/OPEC+ effective 1 May 2026 (~4.2 mb/d capacity removed from OPEC totals), EIA reclassifies export-constrained Gulf barrels under unplanned production disruptions (PADI_OPEC) rather than available spare capacity — explaining why COPS_OPEC prints near 0.00–0.02 mb/d.";

export type SteoRole = (typeof STEO_SERIES)[number]["role"];

export interface SteoPoint {
  /** YYYY-MM */
  period: string;
  value: number;
}

export interface SteoSeries {
  id: string;
  role: SteoRole;
  /** EIA's own description of the series. */
  description: string;
  /** EIA's own unit for the series. */
  unit: string;
  /** Oldest first. */
  points: SteoPoint[];
}

export interface SteoRow {
  id: string;
  role: SteoRole;
  description: string;
  unit: string;
  /** Latest month that is an EIA estimate rather than a forecast. */
  latest: SteoPoint;
  yearAgo: SteoPoint | null;
  /** Latest minus the same month a year earlier. */
  changeOnYear: number | null;
  /** EIA forecast three months after `latest`, when published. */
  forecast: SteoPoint | null;
}

export interface SteoBalance {
  /** YYYY-MM of the latest estimated month shared by supply and demand. */
  period: string;
  supply: number;
  demand: number;
  /** Supply minus demand. Positive means supply exceeded demand. */
  balance: number;
  unit: string;
}

export interface SteoFeed {
  rows: SteoRow[];
  balance: SteoBalance | null;
  /** Newest estimated month across the rows, YYYY-MM. */
  asOf: string;
  fetchedAt: string;
  /** EIA STEO release date, YYYY-MM-DD, when the published snapshot names it. */
  releaseDate?: string | null;
  /** Next STEO release date printed by EIA, YYYY-MM-DD. */
  nextReleaseDate?: string | null;
  /** Workbook last historical month, YYYY-MM. Months after this are forecasts. */
  lastHistoricalMonth?: string | null;
  /**
   * Full monthly points behind the rows, oldest first per series.
   * Older fixtures omit it; the balance chart uses it when present.
   */
  series?: SteoSeries[];
}

export interface SteoSnapshot {
  series: SteoSeries[];
  releaseDate: string;
  nextReleaseDate: string | null;
  lastHistoricalMonth: string;
  fetchedAt: string;
}

const PERIOD = /^\d{4}-\d{2}$/;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function shiftMonth(period: string, months: number): string {
  const [year, month] = period.split("-").map(Number);
  const date = new Date(Date.UTC(year, month - 1 + months, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, "0")}`;
}

/** Groups an EIA v2 STEO response into series. Rows that are not well-formed are dropped. */
export function parseSteoResponse(json: unknown): SteoSeries[] {
  const rows = isRecord(json) && isRecord(json.response) && Array.isArray(json.response.data) ? json.response.data : [];
  const byId = new Map<string, SteoSeries>();
  for (const row of rows) {
    if (!isRecord(row)) continue;
    const { seriesId, period, seriesDescription, unit } = row;
    const wanted = STEO_SERIES.find((series) => series.id === seriesId);
    const value = typeof row.value === "number" ? row.value : typeof row.value === "string" && row.value.trim() !== "" ? Number(row.value) : NaN;
    if (!wanted || typeof period !== "string" || !PERIOD.test(period) || !Number.isFinite(value)) continue;
    if (typeof seriesDescription !== "string" || !seriesDescription.trim() || typeof unit !== "string" || !unit.trim()) continue;
    let series = byId.get(wanted.id);
    if (!series) {
      series = { id: wanted.id, role: wanted.role, description: seriesDescription.trim(), unit: unit.trim(), points: [] };
      byId.set(wanted.id, series);
    }
    if (!series.points.some((point) => point.period === period)) series.points.push({ period, value });
  }
  const order = STEO_SERIES.map((series) => series.id as string);
  return Array.from(byId.values())
    .map((series) => ({ ...series, points: series.points.sort((a, b) => a.period.localeCompare(b.period)) }))
    .sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

function parseSnapshotSeries(value: unknown): SteoSeries[] {
  if (!Array.isArray(value)) return [];
  const byId = new Map<string, SteoSeries>();
  for (const row of value) {
    if (!isRecord(row)) continue;
    const wanted = STEO_SERIES.find((series) => series.id === row.id);
    if (!wanted || typeof row.description !== "string" || !row.description.trim()) continue;
    if (typeof row.unit !== "string" || !row.unit.trim() || !Array.isArray(row.points)) continue;
    const points: SteoPoint[] = [];
    for (const point of row.points) {
      if (!isRecord(point) || typeof point.period !== "string" || !PERIOD.test(point.period)) continue;
      const amount = typeof point.value === "number" ? point.value : NaN;
      if (!Number.isFinite(amount) || points.some((item) => item.period === point.period)) continue;
      points.push({ period: point.period, value: amount });
    }
    if (!points.length) continue;
    byId.set(wanted.id, {
      id: wanted.id,
      role: wanted.role,
      description: row.description.trim(),
      unit: row.unit.trim(),
      points: points.sort((a, b) => a.period.localeCompare(b.period)),
    });
  }
  const order = STEO_SERIES.map((series) => series.id as string);
  return Array.from(byId.values()).sort((a, b) => order.indexOf(a.id) - order.indexOf(b.id));
}

/** Reads the committed EIA STEO snapshot. Malformed files return null. */
export function parseSteoSnapshot(json: unknown): SteoSnapshot | null {
  if (!isRecord(json)) return null;
  const releaseDate = typeof json.release_date === "string" && ISO_DAY.test(json.release_date) ? json.release_date : null;
  const lastHistoricalMonth =
    typeof json.last_historical_month === "string" && PERIOD.test(json.last_historical_month) ? json.last_historical_month : null;
  const fetchedAt = typeof json.fetched_utc === "string" && json.fetched_utc.trim() ? json.fetched_utc.trim() : null;
  const series = parseSnapshotSeries(json.series);
  if (!releaseDate || !lastHistoricalMonth || !fetchedAt || !series.length) return null;
  const nextReleaseDate =
    typeof json.next_release_date === "string" && ISO_DAY.test(json.next_release_date) ? json.next_release_date : null;
  return { series, releaseDate, nextReleaseDate, lastHistoricalMonth, fetchedAt };
}

export function readSteoSnapshot(): SteoSnapshot | null {
  return parseSteoSnapshot(steoSnapshotJson);
}

/** Last verified stamp: the EIA release date when known, otherwise the fetch time. */
export function steoVerifiedAt(feed: SteoFeed): string {
  return feed.releaseDate ? `${feed.releaseDate}T00:00:00Z` : feed.fetchedAt;
}

/**
 * Builds the rows for the page. `currentPeriod` is the current calendar month
 * (YYYY-MM): months before it are treated as EIA estimates, the rest as EIA
 * forecasts. When EIA's last historical month is known, that month is the
 * latest estimate even if the calendar has already moved on.
 */
export function buildSteoFeed(
  series: SteoSeries[],
  currentPeriod: string,
  fetchedAt: string,
  lastHistoricalMonth?: string | null
): SteoFeed | null {
  const cutoff = lastHistoricalMonth && PERIOD.test(lastHistoricalMonth) ? shiftMonth(lastHistoricalMonth, 1) : currentPeriod;
  const rows: SteoRow[] = [];
  for (const item of series) {
    const estimated = item.points.filter((point) => point.period < cutoff);
    const latest = estimated.at(-1);
    if (!latest) continue;
    const find = (period: string) => item.points.find((point) => point.period === period) ?? null;
    const yearAgo = find(shiftMonth(latest.period, -12));
    rows.push({
      id: item.id,
      role: item.role,
      description: item.description,
      unit: item.unit,
      latest,
      yearAgo,
      changeOnYear: yearAgo ? latest.value - yearAgo.value : null,
      forecast: find(shiftMonth(latest.period, 3)),
    });
  }
  if (!rows.length) return null;

  const supply = rows.find((row) => row.role === "world_supply");
  const demand = rows.find((row) => row.role === "world_demand");
  const balance =
    supply && demand && supply.latest.period === demand.latest.period && supply.unit === demand.unit
      ? {
          period: supply.latest.period,
          supply: supply.latest.value,
          demand: demand.latest.value,
          balance: supply.latest.value - demand.latest.value,
          unit: supply.unit,
        }
      : null;

  return {
    rows,
    balance,
    asOf: rows.map((row) => row.latest.period).sort().at(-1)!,
    fetchedAt,
    lastHistoricalMonth: lastHistoricalMonth && PERIOD.test(lastHistoricalMonth) ? lastHistoricalMonth : null,
    series,
  };
}

export function buildSteoUrl(apiKey: string, start: string, end: string): string {
  const url = new URL(`${EIA_API_BASE}/steo/data/`);
  url.searchParams.set("api_key", apiKey);
  url.searchParams.set("frequency", "monthly");
  url.searchParams.append("data[0]", "value");
  for (const series of STEO_SERIES) url.searchParams.append("facets[seriesId][]", series.id);
  url.searchParams.set("start", start);
  url.searchParams.set("end", end);
  url.searchParams.set("sort[0][column]", "period");
  url.searchParams.set("sort[0][direction]", "asc");
  url.searchParams.set("offset", "0");
  url.searchParams.set("length", "1000");
  return url.toString();
}

const RENDER = { timeoutMs: DEFAULT_TIMEOUT_MS, maxRetries: DEFAULT_MAX_RETRIES, cache: "no-store" as const };

function attachSnapshotMeta(feed: SteoFeed, snapshot: SteoSnapshot | null): SteoFeed {
  if (!snapshot || snapshot.lastHistoricalMonth !== feed.asOf) return feed;
  return {
    ...feed,
    releaseDate: snapshot.releaseDate,
    nextReleaseDate: snapshot.nextReleaseDate,
    lastHistoricalMonth: snapshot.lastHistoricalMonth,
  };
}

async function loadApiSeries(now: Date): Promise<SteoSeries[] | null> {
  const apiKey = readEiaApiKey();
  if (!apiKey) return null;
  const current = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  const json = await fetchWithRetry(buildSteoUrl(apiKey, shiftMonth(current, -15), shiftMonth(current, 6)), RENDER);
  const series = parseSteoResponse(json);
  return series.length ? series : null;
}

async function loadSteo(now: Date): Promise<SteoFeed> {
  const snapshot = readSteoSnapshot();
  const current = `${now.getUTCFullYear()}-${String(now.getUTCMonth() + 1).padStart(2, "0")}`;
  let series: SteoSeries[] | null = null;
  let fetchedAt = now.toISOString();
  try {
    series = await loadApiSeries(now);
  } catch (error) {
    console.warn(`[steo] API not loaded: ${redactApiKey(error instanceof Error ? error.message : String(error))}`);
  }
  if (!series?.length && snapshot) {
    series = snapshot.series;
    fetchedAt = snapshot.fetchedAt;
  }
  if (!series?.length) throw new Error("STEO feed was empty");
  const lastHistorical = snapshot?.lastHistoricalMonth ?? null;
  const feed = buildSteoFeed(series, current, fetchedAt, lastHistorical);
  if (!feed) throw new Error("STEO feed was empty");
  return attachSnapshotMeta(feed, snapshot);
}

const steoCache = cachedFeed({
  key: "eia-steo-v2",
  tags: ["eia-spot"],
  load: async () => {
    try {
      return await loadSteo(new Date());
    } catch (error) {
      console.warn(`[steo] not loaded: ${redactApiKey(error instanceof Error ? error.message : String(error))}`);
      throw error;
    }
  },
});

function sameUtcDay(now: Date): boolean {
  return now.toISOString().slice(0, 10) === new Date().toISOString().slice(0, 10);
}

/** The STEO world balance, or null when neither the API nor the snapshot loads. Never throws. */
export async function getSteoFeed(now = new Date()): Promise<SteoFeed | null> {
  if (!sameUtcDay(now)) {
    try {
      return await loadSteo(now);
    } catch (error) {
      console.warn(`[steo] not loaded: ${redactApiKey(error instanceof Error ? error.message : String(error))}`);
      return null;
    }
  }
  return steoCache.get();
}

export function formatSteoMonth(period: string): string {
  const [year, month] = period.split("-").map(Number);
  return new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month - 1, 1))
  );
}
