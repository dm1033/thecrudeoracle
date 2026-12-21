import { unstable_cache } from "next/cache";
import {
  DEFAULT_MAX_RETRIES,
  DEFAULT_TIMEOUT_MS,
  EIA_SERIES,
  EIA_WEEKLY_REVALIDATE_SECONDS,
  getWeeklyStockSeriesBatch,
  isThousandBarrelUnits,
  logEiaFallback,
  readEiaApiKey,
  recentEiaWindow,
  redactApiKey,
  resetEiaTransport,
  type EiaSeriesDef,
  type WeeklySeriesResult,
} from "@/lib/eia";

/** Same age cap as the daily note. A missed Wednesday release falls out of this window. */
const MAX_AGE_DAYS = 21;
const MEMORY_TTL_MS = EIA_WEEKLY_REVALIDATE_SECONDS * 1000;

const WEEKLY_SERIES: { def: EiaSeriesDef; name: string }[] = [
  { def: EIA_SERIES.US_COMMERCIAL_CRUDE_STOCKS, name: "US crude (ex-SPR)" },
  { def: EIA_SERIES.US_SPR_CRUDE_STOCKS, name: "Strategic Petroleum Reserve (SPR)" },
  { def: EIA_SERIES.CUSHING_CRUDE_STOCKS, name: "Cushing crude" },
  { def: EIA_SERIES.US_GASOLINE_STOCKS, name: "Total motor gasoline" },
  { def: EIA_SERIES.US_DISTILLATE_STOCKS, name: "Distillate fuel oil" },
];

const WEEKLY_FLOW_SERIES: { def: EiaSeriesDef; name: string; expectedUnitKind: "mbbld" | "pct" }[] = [
  { def: EIA_SERIES.US_CRUDE_PRODUCTION, name: "US field crude production", expectedUnitKind: "mbbld" },
  { def: EIA_SERIES.US_REFINERY_CRUDE_INPUTS, name: "Refinery gross crude inputs", expectedUnitKind: "mbbld" },
  { def: EIA_SERIES.US_REFINERY_UTILIZATION, name: "Refinery operable utilization", expectedUnitKind: "pct" },
  { def: EIA_SERIES.US_CRUDE_IMPORTS, name: "US crude oil imports", expectedUnitKind: "mbbld" },
  { def: EIA_SERIES.US_CRUDE_EXPORTS, name: "US crude oil exports", expectedUnitKind: "mbbld" },
  { def: EIA_SERIES.US_CRUDE_ADJUSTMENT, name: "EIA unaccounted-for crude (adjustment)", expectedUnitKind: "mbbld" },
];

export interface WeeklyStockLine {
  name: string;
  seriesId: string;
  sourceUrl: string;
  /** Week the stocks describe, YYYY-MM-DD. EIA's weekly period is the week-ending date. */
  weekEnding: string;
  /** Million barrels, three decimals, so a thousand-barrel integer stays exact. */
  millionBarrels: number;
  /** EIA's published thousand-barrel integer, before conversion. */
  thousandBarrels: number;
  previousWeekEnding: string | null;
  previousMillionBarrels: number | null;
  /** Million barrels, three decimals. Null when the prior week is missing. */
  changeMillionBarrels: number | null;
}

export interface WeeklyFlowLine {
  name: string;
  seriesId: string;
  sourceUrl: string;
  weekEnding: string;
  value: number;
  unit: string;
  previousWeekEnding: string | null;
  previousValue: number | null;
  change: number | null;
}

export interface SprReconciliation {
  weekEnding: string;
  commercialMb: number;
  commercialChangeMb: number | null;
  sprMb: number;
  sprChangeMb: number | null;
  totalCrudeMb: number;
  netTotalChangeMb: number | null;
}

export interface AdjustmentForensics {
  weekEnding: string;
  latestKbd: number;
  previousKbd: number | null;
  rolling4WeekKbd: number | null;
  recentWeeks: { weekEnding: string; kbd: number; rolling4WeekKbd: number | null }[];
}

export interface WeeklyHistoryRow {
  weekEnding: string;
  millionBarrels: number;
  changeMillionBarrels: number | null;
}

export interface WeeklySeriesHistory {
  name: string;
  seriesId: string;
  sourceUrl: string;
  /** Newest first. Values are million barrels. */
  points: { date: string; millionBarrels: number }[];
}

export interface WeeklySnapshot {
  lines: WeeklyStockLine[];
  flows: WeeklyFlowLine[];
  sprReconciliation: SprReconciliation | null;
  adjustmentForensics: AdjustmentForensics | null;
  /** Recent US commercial crude weeks, newest first, from the same read as `lines`. */
  crudeHistory: WeeklyHistoryRow[];
  /** Full loaded history for each series that returned, newest first. */
  series: WeeklySeriesHistory[];
  /** Week-ending date of the US crude row, or the newest line when crude is absent. */
  weekEnding: string;
  fetchedAt: string;
}

export interface WeeklyFeed {
  report: WeeklySnapshot;
  /** True when this read is a previous successful EIA payload after a failed refresh. */
  fallback: boolean;
}

interface MemoryEntry {
  at: number;
  value: WeeklySnapshot;
}

let memory: MemoryEntry | null = null;
let pending: Promise<WeeklySnapshot> | null = null;
let refreshFailed = false;

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

function fresh(date: string, now = Date.now()): boolean {
  const parsed = Date.parse(`${date.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(parsed)) return false;
  const ageDays = (now - parsed) / 86_400_000;
  return ageDays >= -1 && ageDays <= MAX_AGE_DAYS;
}

function matchesFlowUnits(units: string, kind: "mbbld" | "pct"): boolean {
  const u = units.toUpperCase().replace(/\s+/g, "");
  if (kind === "pct") return u.includes("PCT") || u.includes("%") || u.includes("PERCENT");
  return u.includes("MBBL/D") || u.includes("MBBLD") || u.includes("THOUSANDBARRELSPERDAY");
}

function lineFrom(name: string, def: EiaSeriesDef, result: WeeklySeriesResult): WeeklyStockLine {
  if (!isThousandBarrelUnits(result.latest.units)) {
    throw new Error(`${def.seriesId} units '${result.latest.units}' are not thousand barrels`);
  }
  const previous = result.previous;
  return {
    name,
    seriesId: def.seriesId,
    sourceUrl: def.sourcePageUrl,
    weekEnding: result.latest.date.slice(0, 10),
    millionBarrels: round3(result.latest.value),
    thousandBarrels: result.latest.rawValue,
    previousWeekEnding: previous ? previous.date.slice(0, 10) : null,
    previousMillionBarrels: previous ? round3(previous.value) : null,
    changeMillionBarrels: previous ? round3(result.latest.value - previous.value) : null,
  };
}

function historyFrom(name: string, def: EiaSeriesDef, result: WeeklySeriesResult): WeeklySeriesHistory {
  return {
    name,
    seriesId: def.seriesId,
    sourceUrl: def.sourcePageUrl,
    points: result.observations.map((obs) => ({ date: obs.date.slice(0, 10), millionBarrels: round3(obs.value) })),
  };
}

export function reconcileSpr(lines: readonly WeeklyStockLine[]): SprReconciliation | null {
  const comm = lines.find((l) => l.seriesId === EIA_SERIES.US_COMMERCIAL_CRUDE_STOCKS.seriesId);
  const spr = lines.find((l) => l.seriesId === EIA_SERIES.US_SPR_CRUDE_STOCKS.seriesId);
  if (!comm || !spr || comm.weekEnding !== spr.weekEnding) return null;
  const netChange =
    comm.changeMillionBarrels != null && spr.changeMillionBarrels != null && comm.previousWeekEnding === spr.previousWeekEnding
      ? round3(comm.changeMillionBarrels + spr.changeMillionBarrels)
      : null;
  return {
    weekEnding: comm.weekEnding,
    commercialMb: comm.millionBarrels,
    commercialChangeMb: comm.changeMillionBarrels,
    sprMb: spr.millionBarrels,
    sprChangeMb: spr.changeMillionBarrels,
    totalCrudeMb: round3(comm.millionBarrels + spr.millionBarrels),
    netTotalChangeMb: netChange,
  };
}

export function buildAdjustmentForensics(obsNewestFirst: readonly { date: string; value: number }[]): AdjustmentForensics | null {
  if (!obsNewestFirst.length) return null;
  const slice = obsNewestFirst.slice(0, 16);
  const recentWeeks = slice.map((item, idx) => {
    const window4 = obsNewestFirst.slice(idx, idx + 4);
    const rolling =
      window4.length === 4
        ? round2(window4.reduce((sum, w) => sum + w.value, 0) / 4)
        : null;
    return {
      weekEnding: item.date.slice(0, 10),
      kbd: round2(item.value),
      rolling4WeekKbd: rolling,
    };
  });
  return {
    weekEnding: recentWeeks[0].weekEnding,
    latestKbd: recentWeeks[0].kbd,
    previousKbd: recentWeeks[1]?.kbd ?? null,
    rolling4WeekKbd: recentWeeks[0].rolling4WeekKbd,
    recentWeeks,
  };
}

function groupByRoute<T extends { def: EiaSeriesDef }>(series: readonly T[]): T[][] {
  const groups = new Map<string, T[]>();
  for (const item of series) {
    const key = `${item.def.route}|${item.def.frequency}`;
    const group = groups.get(key);
    if (group) group.push(item);
    else groups.set(key, [item]);
  }
  return Array.from(groups.values());
}

async function loadSeriesGroups<T extends { def: EiaSeriesDef }>(
  series: readonly T[],
  window: { length?: number; start?: string },
  opts: { timeoutMs: number; maxRetries: number; cache: "no-store" }
): Promise<Array<{ item: T; result: WeeklySeriesResult | null; error: string | null }>> {
  const groups = groupByRoute(series);
  const settled = await Promise.allSettled(
    groups.map((group) => getWeeklyStockSeriesBatch(group.map((entry) => entry.def), { ...window, ...opts }))
  );
  const rows: Array<{ item: T; result: WeeklySeriesResult | null; error: string | null }> = [];
  settled.forEach((item, index) => {
    const group = groups[index];
    if (item.status === "rejected") {
      const detail = redactApiKey(item.reason instanceof Error ? item.reason.message : String(item.reason));
      for (const entry of group) rows.push({ item: entry, result: null, error: detail });
      return;
    }
    for (const entry of group) {
      const result = item.value.get(entry.def.seriesId) ?? null;
      rows.push({
        item: entry,
        result,
        error: result ? null : `EIA response for ${entry.def.seriesId} contained zero observation rows`,
      });
    }
  });
  return rows;
}

async function loadReport(): Promise<WeeklySnapshot> {
  if (!readEiaApiKey()) throw new Error("EIA API key is not set");
  const stockWindow = recentEiaWindow("weekly");
  const flowWindow = { start: new Date(Date.now() - 400 * 86_400_000).toISOString().slice(0, 10), length: 65 };
  const opts = { timeoutMs: DEFAULT_TIMEOUT_MS, maxRetries: DEFAULT_MAX_RETRIES, cache: "no-store" as const };

  const [stockRows, flowRows] = await Promise.all([
    loadSeriesGroups(WEEKLY_SERIES, stockWindow, opts),
    loadSeriesGroups(WEEKLY_FLOW_SERIES, flowWindow, opts),
  ]);

  const lines: WeeklyStockLine[] = [];
  const seriesHistory: WeeklySeriesHistory[] = [];
  let crudeHistory: WeeklyHistoryRow[] = [];
  const failures: string[] = [];

  for (const row of stockRows) {
    const series = row.item;
    if (!row.result) {
      failures.push(`${series.def.seriesId}: ${row.error ?? "EIA weekly stocks were not available"}`);
      continue;
    }
    try {
      lines.push(lineFrom(series.name, series.def, row.result));
      seriesHistory.push(historyFrom(series.name, series.def, row.result));
      if (series.def === EIA_SERIES.US_COMMERCIAL_CRUDE_STOCKS) {
        crudeHistory = row.result.observations.slice(0, 16).map((obs, obsIndex) => {
          const previous = row.result?.observations[obsIndex + 1];
          return {
            weekEnding: obs.date.slice(0, 10),
            millionBarrels: round3(obs.value),
            changeMillionBarrels: previous ? round3(obs.value - previous.value) : null,
          };
        });
      }
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      logEiaFallback("out-of-range", detail);
      failures.push(detail);
    }
  }

  if (!lines.length) {
    logEiaFallback("fetch error", failures.join("; ") || "EIA weekly stocks were not available");
    throw new Error("EIA weekly stocks were not available");
  }
  if (failures.length) logEiaFallback("fetch error", failures.join("; "));

  const flows: WeeklyFlowLine[] = [];
  let adjustmentForensics: AdjustmentForensics | null = null;

  for (const row of flowRows) {
    const spec = row.item;
    if (!row.result) continue;
    const res = row.result;
    if (!matchesFlowUnits(res.latest.units, spec.expectedUnitKind)) continue;
    const prev = res.previous;
    flows.push({
      name: spec.name,
      seriesId: spec.def.seriesId,
      sourceUrl: spec.def.sourcePageUrl,
      weekEnding: res.latest.date.slice(0, 10),
      value: round3(res.latest.value),
      unit: spec.def.outputUnit,
      previousWeekEnding: prev ? prev.date.slice(0, 10) : null,
      previousValue: prev ? round3(prev.value) : null,
      change: prev ? round3(res.latest.value - prev.value) : null,
    });
    if (spec.def === EIA_SERIES.US_CRUDE_ADJUSTMENT) {
      adjustmentForensics = buildAdjustmentForensics(res.observations);
    }
  }

  const crude = lines.find((line) => line.seriesId === EIA_SERIES.US_COMMERCIAL_CRUDE_STOCKS.seriesId) ?? lines[0];
  if (!fresh(crude.weekEnding)) {
    logEiaFallback("stale data", `US crude stocks week ${crude.weekEnding} is outside the ${MAX_AGE_DAYS}-day window`);
  }

  return {
    lines,
    flows,
    sprReconciliation: reconcileSpr(lines),
    adjustmentForensics,
    crudeHistory,
    series: seriesHistory,
    weekEnding: crude.weekEnding,
    fetchedAt: new Date().toISOString(),
  };
}

const loadCachedReport = unstable_cache(loadReport, ["eia-weekly-wpsr-v5"], {
  revalidate: EIA_WEEKLY_REVALIDATE_SECONDS,
  tags: ["eia-weekly", "eia-spot"],
});

async function refresh(): Promise<WeeklySnapshot> {
  if (!pending) {
    pending = (async () => {
      try {
        return await loadCachedReport();
      } catch (err) {
        if (err instanceof Error && err.message.includes("incrementalCache missing")) return loadReport();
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

function servable(report: WeeklySnapshot): boolean {
  return report.lines.length > 0 && Boolean(report.weekEnding) && Array.isArray(report.series);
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
 * Wednesday petroleum stocks & refinery/trade balance from the EIA API.
 * A warm snapshot is returned without waiting, including after it is due for
 * a refresh. A failed refresh keeps the last good snapshot and the page shows
 * that week-ending date. No desk marks.
 */
export async function getEiaWeekly(): Promise<WeeklyFeed | null> {
  if (!readEiaApiKey()) return null;
  if (memory && servable(memory.value)) {
    if (Date.now() - memory.at >= MEMORY_TTL_MS) refreshInBackground();
    return { report: memory.value, fallback: refreshFailed };
  }
  try {
    refreshFailed = false;
    return { report: await refresh(), fallback: false };
  } catch {
    refreshFailed = true;
    if (memory && servable(memory.value)) return { report: memory.value, fallback: true };
    return null;
  }
}

/** Drops the in-process snapshot. Used by tests. */
export function resetEiaWeeklyCache(): void {
  memory = null;
  pending = null;
  refreshFailed = false;
  resetEiaTransport();
}

/** Test helper: the next read should treat the in-process snapshot as stale. */
export function expireEiaWeeklyCache(): void {
  if (memory) memory.at = 0;
}
