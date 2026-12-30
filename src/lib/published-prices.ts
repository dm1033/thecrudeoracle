import { unstable_cache } from "next/cache";
import {
  DEFAULT_MAX_RETRIES,
  DEFAULT_TIMEOUT_MS,
  EIA_DATA_REVALIDATE_SECONDS,
  EIA_SERIES,
  EiaFetchError,
  EiaValidationError,
  buildDailySeriesResult,
  getHenryHubSpot,
  logEiaFallback,
  readEiaApiKey,
  recentEiaWindow,
  redactApiKey,
  resetEiaTransport,
  type DailySpotFetch,
  type EiaObservation,
} from "@/lib/eia";
import {
  expireSharedDailySpotsCache,
  getSharedDailySpots,
  resetSharedDailySpotsCache,
  type SharedDailySpots,
} from "@/lib/eia-daily-spots";
import { marketPrices, type MarketPrice } from "@/lib/data";
import { seriesWindow, sortPoints, type PricePoint } from "@/lib/daily-note";
import { isPlaceholderPrice, priceAgeDays, priceFigureShown } from "@/lib/price-stamp";
import { storedHenryHubHistory } from "@/lib/stored-henry-hub";
import type { TapePrint } from "@/lib/desk-tape";

/** In-process copy of the shared snapshot. Fresh reads do not touch the network. */
const MEMORY_TTL_MS = EIA_DATA_REVALIDATE_SECONDS * 1000;

const PRICE_BOUNDS = { min: 0, max: 400 };
/** Henry Hub spot in $/MMBtu. Tighter than crude so an oil series cannot be labelled as gas. */
const HENRY_HUB_BOUNDS = { min: 0.5, max: 40 };
const PCT_BOUNDS = { min: -50, max: 50 };
/**
 * Hard reject for a print too old to overlay. The visible stale flag is 7 days
 * (see PriceStamp). A print inside this window is still shown, and flagged
 * when it is older than 7 days, instead of being swapped for a July desk mark.
 */
const MAX_AGE_DAYS = 21;

export interface HubPrint {
  date: string;
  value: number;
}

export interface PublishedPrices {
  prices: MarketPrice[];
  /** True when Brent and WTI on this read came from the EIA Open Data API. */
  eia: boolean;
  /** Newest manual desk mark still on the board (ISO). */
  manualUpdated: string;
  /** Observation time of the Brent/WTI EIA overlay, when `eia` is true. */
  eiaUpdated: string | null;
  /** Chronological EIA Brent and WTI prints. Empty when that overlay is off. */
  brentWtiHistory: TapePrint[];
  /** Chronological EIA Henry Hub prints. Empty when that series did not overlay. */
  henryHubHistory: HubPrint[];
}

interface MemoryEntry {
  at: number;
  value: PublishedPrices;
}

let memory: MemoryEntry | null = null;
let pending: Promise<PublishedPrices> | null = null;
let epoch = 0;
let lastFailure: { reason: string | null; latestPeriod: string | null } | null = null;

function configuredEiaKey(): boolean {
  return readEiaApiKey() !== null;
}

export interface EiaHealth {
  configured: boolean;
  ok: boolean;
  reason: string | null;
  latestPeriod: string | null;
}

function newestIso(prices: MarketPrice[]): string {
  return prices.reduce((best, price) => (price.last_updated > best ? price.last_updated : best), prices[0]?.last_updated ?? "");
}

function publishedBoard(prices: MarketPrice[]): MarketPrice[] {
  return prices.filter((price) => !isPlaceholderPrice(price));
}

function manualBoard(): PublishedPrices {
  return {
    prices: publishedBoard(marketPrices),
    eia: false,
    manualUpdated: newestIso(marketPrices),
    eiaUpdated: null,
    brentWtiHistory: [],
    henryHubHistory: [],
  };
}

function round2(value: number): number {
  return Math.round(value * 100) / 100;
}

/** Newest trade date present on both series. A newer print on only one side is not a spread. */
export function latestSharedDate(brent: readonly EiaObservation[], wti: readonly EiaObservation[]): string | null {
  const wtiDates = new Set(wti.map((row) => row.date));
  let best: string | null = null;
  for (const row of brent) {
    if (!wtiDates.has(row.date)) continue;
    if (!best || row.date > best) best = row.date;
  }
  return best;
}

function onOrBefore(rows: readonly EiaObservation[], date: string): EiaObservation[] {
  return rows
    .filter((row) => row.date <= date)
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
}

function asOfSharedDate(rows: readonly EiaObservation[], date: string): DailySpotFetch {
  const observations = onOrBefore(rows, date);
  return { ...buildDailySeriesResult(observations), observations };
}

function brentWtiHistory(brent: readonly EiaObservation[], wti: readonly EiaObservation[]): TapePrint[] {
  const wtiByDate = new Map(wti.map((row) => [row.date, row.value]));
  const points: TapePrint[] = [];
  for (const row of brent) {
    const wtiValue = wtiByDate.get(row.date);
    if (wtiValue == null) continue;
    points.push({ date: row.date, brent: round2(row.value), wti: round2(wtiValue) });
  }
  points.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  return points;
}

function hubHistory(observations: readonly EiaObservation[]): HubPrint[] {
  return observations
    .map((row) => ({ date: row.date, value: round2(row.value) }))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
}

function inRange(value: number | null, bounds: { min: number; max: number }): boolean {
  if (value === null) return true;
  return Number.isFinite(value) && value >= bounds.min && value <= bounds.max;
}

function observationFresh(date: string): boolean {
  const parsed = Date.parse(`${date.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(parsed)) return false;
  const ageDays = (Date.now() - parsed) / 86_400_000;
  return ageDays >= -1 && ageDays <= MAX_AGE_DAYS;
}

/**
 * Same field mapping as scripts/update-eia-data.mjs. Returns null instead of
 * throwing so a bad series id never replaces the published desk mark.
 * Stale and out-of-range prints are logged before the desk mark is kept.
 */
function overlaySpot(
  price: MarketPrice,
  result: DailySpotFetch,
  description: string,
  sourceUrl: string,
  bounds: { min: number; max: number } = PRICE_BOUNDS
): { price: MarketPrice | null; reason: string | null } {
  const label = `${price.ticker} ${result.latest.seriesId}`;
  if (!observationFresh(result.latest.date)) {
    const reason = `${label} observation ${result.latest.date} is outside the ${MAX_AGE_DAYS}-day window`;
    logEiaFallback("stale data", reason);
    return { price: null, reason };
  }
  const next = round2(result.latest.value);
  if (!inRange(next, bounds)) {
    const reason = `${label} price ${next} is outside ${bounds.min}–${bounds.max}`;
    logEiaFallback("out-of-range", reason);
    return { price: null, reason };
  }
  if (!inRange(result.dailyChangePct, PCT_BOUNDS) || !inRange(result.weeklyChangePct, PCT_BOUNDS) || !inRange(result.monthlyChangePct, PCT_BOUNDS)) {
    const reason =
      `${label} percent change is outside ${PCT_BOUNDS.min}–${PCT_BOUNDS.max} ` +
      `(daily ${result.dailyChangePct}, weekly ${result.weeklyChangePct}, monthly ${result.monthlyChangePct})`;
    logEiaFallback("out-of-range", reason);
    return { price: null, reason };
  }

  const daily = result.dailyChangePct ?? price.daily_change;
  const trend = result.dailyChangePct === null ? price.trend : daily > 0 ? "up" : daily < 0 ? "down" : "flat";

  return {
    price: {
      ...price,
      price: next,
      daily_change: daily,
      weekly_change: result.weeklyChangePct ?? price.weekly_change,
      monthly_change: result.monthlyChangePct ?? price.monthly_change,
      trend,
      source: `EIA Open Data API — ${description}`,
      source_url: sourceUrl,
      last_updated: `${result.latest.date.slice(0, 10)}T00:00:00Z`,
      data_type: "delayed",
    },
    reason: null,
  };
}

function logThrownFallback(err: unknown): string {
  const detail = redactApiKey(err instanceof Error ? err.message : String(err));
  if (err instanceof EiaFetchError && /responded \d+/.test(detail)) {
    logEiaFallback("non-200", detail);
    return detail;
  }
  if (err instanceof EiaValidationError && /zero observation|none had a usable/i.test(detail)) {
    logEiaFallback("empty data", detail);
    return detail;
  }
  if (/EIA API error body/i.test(detail)) {
    logEiaFallback("non-200", detail);
    return detail;
  }
  logEiaFallback("fetch error", detail);
  return detail;
}

interface SpotProbe {
  ok: boolean;
  reason: string | null;
  latestPeriod: string | null;
  value: PublishedPrices | null;
}

function periodOf(result: DailySpotFetch | null): string | null {
  const date = result?.latest.date?.slice(0, 10);
  return date || null;
}

function newerPeriod(a: string | null, b: string | null): string | null {
  if (!a) return b;
  if (!b) return a;
  return a > b ? a : b;
}

async function probeSpots(): Promise<SpotProbe> {
  // One shared Brent/WTI read plus Henry Hub. The daily note uses the same snapshot.
  const reasons: string[] = [];
  let spots: SharedDailySpots;
  try {
    spots = await getSharedDailySpots();
  } catch (err) {
    reasons.push(logThrownFallback(err));
    return { ok: false, reason: reasons.join("; "), latestPeriod: null, value: null };
  }
  const brent = spots.brent;
  const wti = spots.wti;
  const hub = spots.hub;
  if (spots.brentError) reasons.push(logThrownFallback(new Error(spots.brentError)));
  if (spots.wtiError) reasons.push(logThrownFallback(new Error(spots.wtiError)));
  if (spots.hubError) reasons.push(logThrownFallback(new Error(spots.hubError)));

  const shared = brent && wti ? latestSharedDate(brent.observations, wti.observations) : null;
  const brentAsOf = brent && shared ? asOfSharedDate(brent.observations, shared) : null;
  const wtiAsOf = wti && shared ? asOfSharedDate(wti.observations, shared) : null;
  const latestPeriod = newerPeriod(shared, periodOf(hub));
  const brentPrice = marketPrices.find((price) => price.ticker === "BRN");
  const wtiPrice = marketPrices.find((price) => price.ticker === "WTI");
  const hubPrice = marketPrices.find((price) => price.ticker === "HH");
  const brentNext = brentAsOf && brentPrice ? overlaySpot(brentPrice, brentAsOf, EIA_SERIES.BRENT_SPOT.description, EIA_SERIES.BRENT_SPOT.sourcePageUrl) : null;
  const wtiNext = wtiAsOf && wtiPrice ? overlaySpot(wtiPrice, wtiAsOf, EIA_SERIES.WTI_SPOT.description, EIA_SERIES.WTI_SPOT.sourcePageUrl) : null;
  const hubNext =
    hub && hubPrice
      ? overlaySpot(hubPrice, hub, EIA_SERIES.HENRY_HUB_SPOT.description, EIA_SERIES.HENRY_HUB_SPOT.sourcePageUrl, HENRY_HUB_BOUNDS)
      : null;
  const brentMark = brentNext?.price ?? null;
  const wtiMark = wtiNext?.price ?? null;
  const hubMark = hubNext?.price ?? null;
  if (brentNext?.reason) reasons.push(brentNext.reason);
  if (wtiNext?.reason) reasons.push(wtiNext.reason);
  // Henry Hub fails on its own. A gas miss is already logged inside overlaySpot
  // or logThrownFallback, and it must not drop a good Brent/WTI print.
  if (!brent || !wti || !shared || !brentMark || !wtiMark) {
    if (hubNext?.reason) reasons.push(hubNext.reason);
    if (!reasons.length) reasons.push("Brent or WTI spot was rejected");
    return { ok: false, reason: reasons.join("; "), latestPeriod, value: null };
  }

  const prices = publishedBoard(
    marketPrices.map((price) => {
      if (price.ticker === "BRN") return brentMark;
      if (price.ticker === "WTI") return wtiMark;
      if (price.ticker === "HH" && hubMark) return hubMark;
      return price;
    })
  );
  const manual = prices.filter((price) => price.data_type !== "delayed");
  const value: PublishedPrices = {
    prices,
    eia: true,
    manualUpdated: newestIso(manual.length ? manual : marketPrices),
    eiaUpdated: `${shared}T00:00:00Z`,
    brentWtiHistory: brentWtiHistory(brent.observations, wti.observations),
    henryHubHistory: hubMark && hub ? hubHistory(hub.observations) : [],
  };
  return { ok: true, reason: null, latestPeriod, value };
}

class EiaProbeError extends Error {
  readonly latestPeriod: string | null;
  constructor(message: string, latestPeriod: string | null) {
    super(message);
    this.name = "EiaProbeError";
    this.latestPeriod = latestPeriod;
  }
}

/**
 * Copy a Henry Hub print the daily note already loaded onto the price board.
 * The tape, the gas card and thermal parity all read this board. When the
 * RNGWHHD overlay misses, the board keeps the July desk mark and the tape
 * hides it. The daily-note history is a separate EIA read of the same series.
 * This does not invent a price: it uses that history, with the same bounds
 * the overlay uses, and only when the board's own Henry Hub row is not
 * showable. A board that already has a showable print is returned unchanged.
 */
export function mergeHenryHubPrint(
  board: PublishedPrices,
  points: readonly PricePoint[] | null | undefined,
  now = Date.now()
): PublishedPrices {
  const current = board.prices.find((price) => price.ticker === "HH");
  if (!current || priceFigureShown(current, now)) return board;
  if (!points?.length) return board;

  const window = seriesWindow(points, "9999-12-31");
  if (!window) return board;
  const asOf = `${window.latest.date}T00:00:00Z`;
  const age = priceAgeDays(asOf, now);
  if (age == null || age < -1 || age > MAX_AGE_DAYS) return board;
  const value = round2(window.latest.value);
  if (!inRange(value, HENRY_HUB_BOUNDS)) return board;
  if (
    !inRange(window.day.percent, PCT_BOUNDS) ||
    !inRange(window.week.percent, PCT_BOUNDS) ||
    !inRange(window.month.percent, PCT_BOUNDS)
  ) {
    return board;
  }

  const daily = window.day.percent ?? current.daily_change;
  const next: MarketPrice = {
    ...current,
    price: value,
    daily_change: daily,
    weekly_change: window.week.percent ?? current.weekly_change,
    monthly_change: window.month.percent ?? current.monthly_change,
    trend: window.day.percent == null ? current.trend : daily > 0 ? "up" : daily < 0 ? "down" : "flat",
    source: `EIA Open Data API — ${EIA_SERIES.HENRY_HUB_SPOT.description}`,
    source_url: EIA_SERIES.HENRY_HUB_SPOT.sourcePageUrl,
    last_updated: asOf,
    data_type: "delayed",
  };
  const prices = board.prices.map((price) => (price.ticker === "HH" ? next : price));
  const manual = prices.filter((price) => price.data_type !== "delayed");
  return {
    ...board,
    prices,
    manualUpdated: newestIso(manual.length ? manual : marketPrices),
    henryHubHistory: sortPoints(points.filter((point) => point.date <= window.latest.date)).map((point) => ({
      date: point.date,
      value: point.value,
    })),
  };
}

/**
 * Fill Henry Hub from the daily-note history when the overlay did not land.
 * Skipped when the overlay already produced a showable print, so a successful
 * probe stays at three EIA calls. Not called when the whole probe throws.
 */
async function withHenryHub(board: PublishedPrices): Promise<PublishedPrices> {
  const hub = board.prices.find((price) => price.ticker === "HH");
  if (hub && priceFigureShown(hub)) return board;
  try {
    const window = recentEiaWindow("daily");
    const result = await getHenryHubSpot({
      ...window,
      timeoutMs: DEFAULT_TIMEOUT_MS,
      maxRetries: DEFAULT_MAX_RETRIES,
      cache: "no-store",
    });
    const filled = mergeHenryHubPrint(
      board,
      result.observations.map((row) => ({ date: row.date.slice(0, 10), value: row.value }))
    );
    return withStoredHenryHub(filled);
  } catch {
    return withStoredHenryHub(board);
  }
}

/**
 * When a live Henry Hub read fails, copy the stored EIA print from the
 * public monitor file, with its own trade date. The July desk mark is not
 * used: it is older than the figure window and the tape would hide it.
 */
export function withStoredHenryHub(board: PublishedPrices, now = Date.now()): PublishedPrices {
  return mergeHenryHubPrint(board, storedHenryHubHistory(), now);
}

/** Fresh Brent and WTI read. Throws on failure so a bad payload is not cached. */
async function loadFreshPrices(): Promise<PublishedPrices> {
  const probe = await probeSpots();
  if (!probe.value) {
    throw new EiaProbeError(probe.reason ?? "EIA spot overlay unavailable", probe.latestPeriod);
  }
  return withHenryHub(probe.value);
}

/**
 * Shared across server instances. A fresh hit returns without calling EIA.
 * A stale hit returns the last good snapshot and refreshes in the background.
 * Failures throw, which leaves the previous cache entry in place.
 */
// v3 drops a v2 snapshot that could keep Brent and WTI while Henry Hub stayed the July desk mark.
const loadCachedPrices = unstable_cache(loadFreshPrices, ["eia-brent-wti-hh-v3"], {
  revalidate: EIA_DATA_REVALIDATE_SECONDS,
  tags: ["eia-brent-wti"],
});

function isMissingNextCache(err: unknown): boolean {
  return err instanceof Error && err.message.includes("incrementalCache missing");
}

function remember(value: PublishedPrices, token: number): void {
  if (token !== epoch) return;
  memory = { at: Date.now(), value };
  lastFailure = null;
}

function noteFailure(err: unknown, token: number): void {
  if (token !== epoch) return;
  const latestPeriod = err instanceof EiaProbeError ? err.latestPeriod : null;
  const reason = redactApiKey(err instanceof Error ? err.message : String(err));
  lastFailure = { reason, latestPeriod };
}

function refreshShared(): Promise<PublishedPrices> {
  if (!pending) {
    const token = epoch;
    const run = (async () => {
      try {
        return await loadCachedPrices();
      } catch (err) {
        if (!isMissingNextCache(err)) throw err;
        return loadFreshPrices();
      }
    })()
      .then((value) => {
        remember(value, token);
        return value;
      })
      .catch((err) => {
        noteFailure(err, token);
        throw err;
      })
      .finally(() => {
        if (pending === run) pending = null;
      });
    pending = run;
  }
  return pending;
}

function snapshotServable(value: PublishedPrices): boolean {
  return Boolean(value.eia && value.eiaUpdated && observationFresh(value.eiaUpdated));
}

/**
 * Brent and WTI from EIA when a key is set.
 * A warm or stale snapshot is returned without waiting on the network.
 * A live timeout or error serves that last good snapshot instead of desk marks.
 */
export function getPublishedPrices(): Promise<PublishedPrices> {
  if (!configuredEiaKey()) return Promise.resolve(withStoredHenryHub(manualBoard()));
  if (memory && snapshotServable(memory.value)) {
    if (Date.now() - memory.at >= MEMORY_TTL_MS) {
      void refreshShared().catch(() => {});
    }
    return Promise.resolve(withStoredHenryHub(memory.value));
  }
  return refreshShared().catch(() => {
    if (memory && snapshotServable(memory.value)) return withStoredHenryHub(memory.value);
    return withStoredHenryHub(manualBoard());
  });
}

/** Brent/WTI probe for /api/eia-health. Uses the same cache. Never includes the API key. */
export async function checkEiaHealth(): Promise<EiaHealth> {
  if (!configuredEiaKey()) {
    return { configured: false, ok: false, reason: "EIA API key is not set", latestPeriod: null };
  }
  const feed = await getPublishedPrices();
  if (feed.eia && feed.eiaUpdated) {
    return { configured: true, ok: true, reason: null, latestPeriod: feed.eiaUpdated.slice(0, 10) };
  }
  return {
    configured: true,
    ok: false,
    reason: lastFailure?.reason ?? "EIA spot overlay unavailable",
    latestPeriod: lastFailure?.latestPeriod ?? null,
  };
}

/** Drops the in-process EIA overlay cache. Used by tests. */
export function resetPublishedPricesCache(): void {
  epoch += 1;
  memory = null;
  pending = null;
  lastFailure = null;
  resetSharedDailySpotsCache();
  resetEiaTransport();
}

/** Test helper: the next read should treat the in-process snapshot as stale. */
export function expirePublishedPricesCache(): void {
  if (memory) memory.at = Date.now() - MEMORY_TTL_MS - 1;
  expireSharedDailySpotsCache();
}
