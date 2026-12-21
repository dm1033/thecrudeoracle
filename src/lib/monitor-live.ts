import {
  DEFAULT_MAX_RETRIES,
  DEFAULT_TIMEOUT_MS,
  EIA_SERIES,
  getDailySpotSeries,
  getDailySpotSeriesBatch,
  readEiaApiKey,
  redactApiKey,
  type EiaObservation,
  type EiaSeriesDef,
} from "@/lib/eia";
import { getEiaWeekly, type WeeklySeriesHistory } from "@/lib/eia-weekly";
import { getMonitorFeed, type MonitorFeed, type MonitorModule } from "@/lib/oracle-intelligence";

/**
 * Fills the monitor's EIA cards from the site's own EIA connection when the
 * scheduled file has no EIA data. The numbers are computed exactly as
 * scripts/build_oracle_intelligence.py computes them, from the same series,
 * and under the same rule: a figure that cannot be computed from fetched
 * observations is left out. Nothing is estimated.
 */

const SOURCE_PRICES = "U.S. Energy Information Administration, Open Data API v2";
const SOURCE_STOCKS = "EIA Weekly Petroleum Status Report";

/** New York Harbor spot products, in $/gal. Used only for the 3-2-1 crack. */
const PRODUCT = (key: string, seriesId: string, description: string): EiaSeriesDef => ({
  key,
  route: "petroleum/pri/spt",
  seriesId,
  frequency: "daily",
  description,
  expectedUnits: "$/GAL",
  outputUnit: "USD/gal",
  sourcePageUrl: "https://www.eia.gov/dnav/pet/pet_pri_spt_s1_d.htm",
  confidence: "medium",
  verificationNote: "Series id not yet confirmed against a live response; the crack is omitted if it does not load.",
});
const NYH_GASOLINE = PRODUCT("NYH_GASOLINE_SPOT", "EER_EPMRU_PF4_Y35NY_DPG", "New York Harbor conventional gasoline regular spot");
const NYH_DIESEL = PRODUCT("NYH_ULSD_SPOT", "EER_EPD2DXL0_PF4_Y35NY_DPG", "New York Harbor ultra-low sulfur No 2 diesel spot");

function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

function mean(values: number[]): number {
  return values.reduce((sum, v) => sum + v, 0) / values.length;
}

function sampleStd(values: number[]): number {
  const m = mean(values);
  return Math.sqrt(values.reduce((sum, v) => sum + (v - m) ** 2, 0) / (values.length - 1));
}

/**
 * Latest change in a newest-first series and how it compares with earlier
 * changes. `vsUsual` is the change divided by the standard deviation of the
 * earlier changes; null with fewer than `minimum` earlier changes or no spread.
 * Mirrors change_stats in scripts/build_oracle_intelligence.py.
 */
export function changeStats(
  values: number[],
  limit = 250,
  minimum = 20
): { change: number; vsUsual: number | null; compared: number } | null {
  if (values.length < 2) return null;
  const change = values[0] - values[1];
  const earlier: number[] = [];
  for (let i = 1; i < Math.min(values.length - 1, limit + 1); i += 1) earlier.push(values[i] - values[i + 1]);
  if (earlier.length < minimum) return { change, vsUsual: null, compared: earlier.length };
  const spread = sampleStd(earlier);
  return { change, vsUsual: spread > 0 ? round(change / spread, 2) : null, compared: earlier.length };
}

function changeBlock(observations: EiaObservation[], digits: number): Record<string, unknown> | null {
  const stats = changeStats(observations.map((o) => o.value));
  if (!stats) return null;
  const block: Record<string, unknown> = { change: round(stats.change, digits), previous_date: observations[1].date };
  if (stats.vsUsual != null) {
    block.vs_usual = stats.vsUsual;
    block.changes_compared = stats.compared;
  }
  return block;
}

function note(what: string, error: unknown): void {
  console.warn(`[monitor] ${what}: ${redactApiKey(error instanceof Error ? error.message : String(error))}`);
}

export function pricesFromObservations(input: {
  brent: EiaObservation[];
  wti: EiaObservation[];
  hub?: EiaObservation[];
  gasoline?: EiaObservation[];
  diesel?: EiaObservation[];
}): { asOf: string; values: Record<string, unknown> } | null {
  const brent = input.brent[0];
  const wti = input.wti[0];
  if (!brent || !wti) return null;
  const values: Record<string, unknown> = {
    brent_usd_bbl: round(brent.value, 2),
    brent_date: brent.date,
    wti_usd_bbl: round(wti.value, 2),
    wti_date: wti.date,
  };
  // A spread only means something when both prints are for the same day.
  if (brent.date === wti.date) values.brent_wti_spread_usd_bbl = round(brent.value - wti.value, 2);

  const closes = input.wti.map((o) => o.value);
  if (closes.length >= 50) values.wti_50d_average_usd_bbl = round(mean(closes.slice(0, 50)), 2);
  if (closes.length >= 200) values.wti_200d_average_usd_bbl = round(mean(closes.slice(0, 200)), 2);
  if (closes.length >= 31) {
    const moves = Array.from({ length: 30 }, (_, i) => Math.abs(closes[i] - closes[i + 1]));
    values.wti_30d_average_daily_move_usd_bbl = round(mean(moves), 2);
  }

  const changes: Record<string, unknown> = {};
  const brentChange = changeBlock(input.brent, 2);
  if (brentChange) changes.brent = brentChange;
  const wtiChange = changeBlock(input.wti, 2);
  if (wtiChange) changes.wti = wtiChange;

  const hub = input.hub?.[0];
  if (hub) {
    values.henry_hub_usd_mmbtu = round(hub.value, 2);
    values.henry_hub_date = hub.date;
    const hubChange = changeBlock(input.hub ?? [], 2);
    if (hubChange) changes.henry_hub = hubChange;
  }
  if (Object.keys(changes).length) values.changes = changes;

  const gasoline = input.gasoline?.[0];
  const diesel = input.diesel?.[0];
  if (gasoline && diesel && gasoline.date === wti.date && diesel.date === wti.date) {
    values.crack_321_usd_bbl = round((2 * gasoline.value * 42 + diesel.value * 42 - 3 * wti.value) / 3, 2);
    values.crack_321_date = wti.date;
  }
  return { asOf: brent.date > wti.date ? brent.date : wti.date, values };
}

/** `observations` are newest first, already in million barrels. */
export function stockBlock(observations: EiaObservation[]): Record<string, unknown> | null {
  const latest = observations[0];
  if (!latest) return null;
  const block: Record<string, unknown> = { week_ending: latest.date, million_barrels: round(latest.value, 3) };
  const previous = observations[1];
  if (previous) {
    block.change_million_barrels = round(latest.value - previous.value, 3);
    block.previous_week_ending = previous.date;
    const stats = changeStats(observations.map((o) => o.value), 52);
    if (stats?.vsUsual != null) {
      block.change_vs_usual = stats.vsUsual;
      block.changes_compared = stats.compared;
    }
  }
  const history = observations.slice(0, 52).map((o) => o.value);
  if (history.length >= 26) {
    const spread = sampleStd(history);
    block.weeks_in_comparison = history.length;
    block.average_million_barrels = round(mean(history), 3);
    if (spread > 0) block.z_score = round((latest.value - mean(history)) / spread, 2);
  }
  return block;
}

function observationsFrom(history: WeeklySeriesHistory): EiaObservation[] {
  return history.points.map((point) => ({
    date: point.date,
    value: point.millionBarrels,
    rawValue: Math.round(point.millionBarrels * 1000),
    units: "MBBL",
    seriesId: history.seriesId,
    sourceUrl: history.sourceUrl,
  }));
}

async function inventoriesFromWeekly(fetchedUtc: string): Promise<MonitorModule | null> {
  const weekly = await getEiaWeekly();
  if (!weekly) return null;
  const crudeHistory = weekly.report.series.find((item) => item.seriesId === EIA_SERIES.US_COMMERCIAL_CRUDE_STOCKS.seriesId);
  const crude = crudeHistory ? stockBlock(observationsFrom(crudeHistory)) : null;
  if (!crude) return null;
  const values: Record<string, unknown> = { us_commercial_crude: crude };
  const cushingHistory = weekly.report.series.find((item) => item.seriesId === EIA_SERIES.CUSHING_CRUDE_STOCKS.seriesId);
  const cushing = cushingHistory ? stockBlock(observationsFrom(cushingHistory)) : null;
  if (cushing) values.cushing = cushing;
  return {
    status: "ok",
    asOf: String(crude.week_ending),
    fetchedUtc: weekly.report.fetchedAt || fetchedUtc,
    sourceName: SOURCE_STOCKS,
    sourceUrl: "https://www.eia.gov/petroleum/supply/weekly/",
    values,
  };
}

function preferNewer(live: MonitorModule | null | undefined, file: MonitorModule): MonitorModule {
  if (!live || live.status !== "ok") return file;
  if (file.status !== "ok") return live;
  return live.asOf.slice(0, 10) >= file.asOf.slice(0, 10) ? live : file;
}

async function optional<T>(what: string, run: () => Promise<T>): Promise<T | undefined> {
  try {
    return await run();
  } catch (error) {
    note(`${what} left out`, error);
    return undefined;
  }
}

const RENDER = { timeoutMs: DEFAULT_TIMEOUT_MS, maxRetries: DEFAULT_MAX_RETRIES, cache: "no-store" as const };

async function livePrices(fetchedUtc: string): Promise<MonitorModule | null> {
  const [crude, hub, products] = await Promise.all([
    getDailySpotSeriesBatch([EIA_SERIES.BRENT_SPOT, EIA_SERIES.WTI_SPOT], { length: 260, ...RENDER }),
    optional("Henry Hub", () => getDailySpotSeries(EIA_SERIES.HENRY_HUB_SPOT, { length: 260, ...RENDER })),
    optional("NY Harbor products", () =>
      getDailySpotSeriesBatch([NYH_GASOLINE, NYH_DIESEL], { length: 10, ...RENDER })
    ),
  ]);
  const brent = crude.get(EIA_SERIES.BRENT_SPOT.seriesId);
  const wti = crude.get(EIA_SERIES.WTI_SPOT.seriesId);
  if (!brent || !wti) return null;
  const built = pricesFromObservations({
    brent: brent.observations,
    wti: wti.observations,
    hub: hub?.observations,
    gasoline: products?.get(NYH_GASOLINE.seriesId)?.observations,
    diesel: products?.get(NYH_DIESEL.seriesId)?.observations,
  });
  if (!built) return null;
  return {
    status: "ok",
    asOf: built.asOf,
    fetchedUtc,
    sourceName: SOURCE_PRICES,
    sourceUrl: "https://www.eia.gov/opendata/",
    values: built.values,
  };
}

function gieKey(): string | null {
  const key = (process.env.AGSI_API_KEY || process.env.ALSI_API_KEY || "").trim();
  return key || null;
}

async function liveGasStorage(fetchedUtc: string): Promise<MonitorModule | null> {
  const key = gieKey();
  if (!key) return null;
  const response = await fetch("https://agsi.gie.eu/api?type=eu&size=5", {
    headers: {
      Accept: "application/json",
      "User-Agent": "TheCrudeOracle/1.0 (+https://www.thecrudeoracle.com; GIE AGSI+)",
      "x-key": key,
    },
    next: { revalidate: 7200 },
    signal: AbortSignal.timeout(8_000),
  });
  if (!response.ok) throw new Error(`GIE AGSI+ answered HTTP ${response.status}`);
  const payload: unknown = await response.json();
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) return null;
  const record = payload as { error?: unknown; data?: unknown };
  if (record.error) return null;
  if (!Array.isArray(record.data)) return null;
  let best: { day: string; full: number; trend: number | null } | null = null;
  for (const row of record.data) {
    if (!row || typeof row !== "object") continue;
    const item = row as { gasDayStart?: unknown; full?: unknown; trend?: unknown };
    const day = typeof item.gasDayStart === "string" ? item.gasDayStart.slice(0, 10) : "";
    const full = typeof item.full === "number" ? item.full : Number(item.full);
    const trendRaw = item.trend == null ? null : typeof item.trend === "number" ? item.trend : Number(item.trend);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(full) || full < 0 || full > 100) continue;
    if (!best || day > best.day) {
      best = { day, full, trend: trendRaw != null && Number.isFinite(trendRaw) ? trendRaw : null };
    }
  }
  if (!best) return null;
  const values: Record<string, unknown> = { eu_storage_pct_full: Math.round(best.full * 100) / 100 };
  if (best.trend != null) values.daily_change_pct_points = Math.round(best.trend * 100) / 100;
  return {
    status: "ok",
    asOf: best.day,
    fetchedUtc,
    sourceName: "Gas Infrastructure Europe, AGSI+",
    sourceUrl: "https://agsi.gie.eu/",
    values,
  };
}

/**
 * The feed the page renders. Prices fill in when the scheduled file has none.
 * Stocks prefer the live weekly read whenever it is as new as the file, so a
 * stuck snapshot cannot hide a Wednesday print. EU gas storage fills in from
 * GIE AGSI+ when the scheduled file has none and a GIE key is set.
 */
export async function getMonitorFeedWithLiveEia(): Promise<MonitorFeed> {
  const feed = getMonitorFeed();
  const fetchedUtc = new Date().toISOString();
  const eiaReady = Boolean(readEiaApiKey());
  const [prices, inventories, gas] = await Promise.all([
    eiaReady && feed.prices.status !== "ok" ? optional("prices", () => livePrices(fetchedUtc)) : null,
    eiaReady ? optional("inventories", () => inventoriesFromWeekly(fetchedUtc)) : undefined,
    feed.gas_storage.status === "ok" ? null : optional("gas_storage", () => liveGasStorage(fetchedUtc)),
  ]);
  return {
    ...feed,
    prices: prices ?? feed.prices,
    inventories: preferNewer(inventories, feed.inventories),
    gas_storage: gas ?? feed.gas_storage,
  };
}
