/**
 * src/lib/eia.ts
 * ----------------------------------------------------------------------------
 * Typed, dependency-free client for the US Energy Information Administration
 * (EIA) Open Data API v2 (https://api.eia.gov/v2). Public-domain data, free
 * API key, no licence restriction — see https://www.eia.gov/opendata/.
 *
 * This file has THREE layers, kept deliberately separate so the middle two
 * can be unit-tested from fixtures with zero network access:
 *
 *   1. Network:    fetchWithRetry()            — timeout + retry/backoff, I/O only
 *   2. Parsing:    parseEiaResponse()           — untrusted JSON -> validated EiaObservation[]
 *   3. Transform:  buildDailySeriesResult() /
 *                  buildWeeklySeriesResult()    — pure arithmetic over validated observations
 *
 * High-level functions (getWtiSpot, getBrentSpot, getHenryHubSpot,
 * getUsCommercialCrudeStocks, getCushingStocks) wire all three layers
 * together for the update script and the live spot cache.
 *
 * Spot series RBRTE and RWTC are daily observations posted in a weekly batch
 * with the Weekly Petroleum Status Report. Checked 23 Nov 2026 on FRED:
 * DCOILBRENTEU and DCOILWTICO ran
 * through 17 Nov, updated 18 Nov, next release 25 Nov. They were also checked
 * on 29 Oct 2026 against those same FRED series (both sourced from EIA).
 * The 27 Oct 2026 prints are Brent 123.10 and WTI 103.37. That is a real
 * $19.73 Brent premium, not a swapped series, a unit conversion, or a
 * mismatched date. Weekly stock ids below were checked the same day against
 * EIA's public navigator titles. A live v2 data call still needs EIA_API_KEY;
 * without a key the routes answer API_KEY_MISSING. A wrong route or series
 * id fails loudly. This module never invents a fallback value.
 * ----------------------------------------------------------------------------
 */

import https from "node:https";

// ============================================================================
// Errors
// ============================================================================

/** Thrown when required configuration (the API key) is missing or invalid. */
export class EiaConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EiaConfigError";
  }
}

/** Thrown when the HTTP request to EIA fails (network, timeout, non-2xx after retries). */
export class EiaFetchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EiaFetchError";
  }
}

/** Thrown when an EIA response does not match the shape this module trusts. */
export class EiaValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "EiaValidationError";
  }
}

// ============================================================================
// Configuration
// ============================================================================

export const EIA_API_BASE = "https://api.eia.gov/v2";

/**
 * EIA's Akamai edge (`api-a.eia.gov`) has returned an HTML 403 "Access Denied"
 * to requests that omit a browser-like User-Agent. JSON API-key errors still
 * come back as JSON. Identify the client on every EIA call.
 */
export const EIA_USER_AGENT = "TheCrudeOracle/1.0 (+https://www.thecrudeoracle.com; EIA Open Data)";

export const EIA_REQUEST_HEADERS = {
  Accept: "application/json",
  "User-Agent": EIA_USER_AGENT,
} as const;

/** Akamai HTML 403s are retried. A JSON API_KEY_* 403 is a real key problem. */
export function isEiaEdgeBlock(status: number, bodyText: string): boolean {
  if (status !== 403) return false;
  return /Access Denied|edgesuite\.net|Akamai/i.test(bodyText) && !/"code"\s*:\s*"API_KEY_/i.test(bodyText);
}

/**
 * Successful spot responses are reused for two hours (inside the 1–3h window).
 * A slow EIA call must not be required on every homepage render.
 */
export const EIA_DATA_REVALIDATE_SECONDS = 2 * 60 * 60;

/**
 * Weekly Petroleum Status Report prints once a week. Six hours keeps the
 * Wednesday release fresh without re-reading the same week on every ISR tick.
 */
export const EIA_WEEKLY_REVALIDATE_SECONDS = 6 * 60 * 60;

/** EIA asks clients to stay under about 5 requests a second. Two in flight leaves headroom. */
export const EIA_MAX_CONCURRENT_REQUESTS = 2;

/** Spacing between request starts so a page render cannot burst past EIA's throttle. */
export const EIA_MIN_START_GAP_MS = process.env.VITEST === "true" ? 0 : 250;

/** After OVER_RATE_LIMIT, skip the network until EIA's ban window can clear. */
export const EIA_RATE_LIMIT_COOLDOWN_MS = 60_000;

const EIA_MAX_ROWS = 5_000;

/**
 * One attempt, a few seconds. A page render must not sit on a silent EIA
 * connection, and it must not multiply that wait with retries. Callers that
 * are not on the render path can still pass a longer timeoutMs or maxRetries.
 */
export const DEFAULT_TIMEOUT_MS = 4_000;

/** Render path does not retry. Pass maxRetries to opt back in. */
export const DEFAULT_MAX_RETRIES = 0;

/**
 * The scheduled price refresh is not on the page-render path. EIA's WTI
 * series timed out at the 4s render budget on 29 Dec 2026; this job waits
 * longer and retries transient failures. A failed series still writes nothing.
 */
export const UPDATE_TIMEOUT_MS = 15_000;
export const UPDATE_MAX_RETRIES = 3;

/**
 * Page renders keep the short single attempt. A production build waits longer
 * and retries, matching the scheduled price refresh: a slow EIA response must
 * not fail `next build`. Callers still fall back to stored prints if EIA
 * stays unreachable.
 */
export function eiaFetchBudget(): { timeoutMs: number; maxRetries: number } {
  if (process.env.NEXT_PHASE === "phase-production-build") {
    return { timeoutMs: UPDATE_TIMEOUT_MS, maxRetries: UPDATE_MAX_RETRIES };
  }
  return { timeoutMs: DEFAULT_TIMEOUT_MS, maxRetries: DEFAULT_MAX_RETRIES };
}

/** Base delay for exponential backoff between retries (doubles each attempt, plus jitter). */
export const DEFAULT_RETRY_BASE_DELAY_MS = 1_000;

const PLACEHOLDER_KEYS = new Set(["replace_me"]);

/**
 * Strips surrounding whitespace and one pair of matching quotes. Netlify and
 * Vercel sometimes store the value with a trailing newline or wrapped quotes,
 * and EIA then rejects the request as an invalid key.
 */
function normalizeEiaKey(raw: string | undefined): string | null {
  if (raw == null) return null;
  let key = raw.trim();
  if (
    key.length >= 2 &&
    ((key.startsWith('"') && key.endsWith('"')) || (key.startsWith("'") && key.endsWith("'")))
  ) {
    key = key.slice(1, -1).trim();
  }
  if (!key || PLACEHOLDER_KEYS.has(key)) return null;
  return key;
}

/**
 * EIA_API_KEY is the canonical name. EIA_API is accepted when that is unset
 * (missing, blank, quoted-empty, or the example placeholder).
 */
export function readEiaApiKey(): string | null {
  return normalizeEiaKey(process.env.EIA_API_KEY) ?? normalizeEiaKey(process.env.EIA_API);
}

/**
 * Reads and validates the EIA API key from the environment. Never hardcode a
 * key in source — this throws loudly rather than silently proceeding keyless
 * (EIA's API rejects keyless requests, but we fail before even making the
 * network call so the error message is actionable).
 */
export function getApiKey(): string {
  const key = readEiaApiKey();
  if (!key) {
    throw new EiaConfigError(
      "EIA_API_KEY is not set (EIA_API is accepted when EIA_API_KEY is unset). " +
        "Get a free key at https://www.eia.gov/opendata/register.php " +
        "and set it in your environment (.env.local for local dev, a project env var in " +
        "Vercel/Netlify for production). See .env.example. Refusing to proceed without it."
    );
  }
  return key;
}

// ============================================================================
// Series identifiers
// ----------------------------------------------------------------------------
// Each series pins: the v2 API route, the `series` facet value, the frequency,
// unit handling, and a human-facing EIA page for attribution (used as
// `source_url` on the site — matches the existing convention in data/*.json).
// ============================================================================

export interface EiaSeriesDef {
  /** Stable key for this series within this module. */
  key: string;
  /** v2 API route, appended as `${EIA_API_BASE}/${route}/data/`. */
  route: string;
  /** The `facets[series][]` value that selects this exact series. */
  seriesId: string;
  /** EIA publication cadence for this series. */
  frequency: "daily" | "weekly";
  /** Human-readable description of what the series measures. */
  description: string;
  /** Units EIA is expected to report in the raw response (`units` field). */
  expectedUnits: string;
  /** Units this module reports after any conversion (matches data/*.json). */
  outputUnit: string;
  /** Optional conversion applied to the raw numeric value before use. */
  unitConversion?: (raw: number) => number;
  /** Human-facing EIA page used for on-site attribution (`source_url`). */
  sourcePageUrl: string;
  /** How confident this recollection is, absent live verification. */
  confidence: "high" | "medium";
  /** What a human should check before trusting this in production. */
  verificationNote: string;
}

function toMillionBarrels(rawThousandBarrels: number): number {
  return rawThousandBarrels / 1000;
}

/**
 * EIA labels thousand barrels as MBBL (M = thousand in petroleum statistics).
 * A value already in million barrels must not be divided again.
 */
export function isThousandBarrelUnits(units: string): boolean {
  const normalized = units.toUpperCase().replace(/[^A-Z]/g, "");
  return normalized === "MBBL" || normalized.includes("THOUSANDBARREL");
}

export const EIA_SERIES = {
  WTI_SPOT: {
    key: "WTI_SPOT",
    route: "petroleum/pri/spt",
    seriesId: "RWTC",
    frequency: "daily",
    description: "Cushing, OK WTI Spot Price FOB ($/bbl)",
    expectedUnits: "$/BBL",
    outputUnit: "USD/bbl",
    sourcePageUrl: "https://www.eia.gov/dnav/pet/hist/RWTCD.htm",
    confidence: "high",
    verificationNote:
      "petroleum/pri/spt, daily, data[0]=value, facets[series][]=RWTC, units $/BBL, no conversion. " +
      "29 Oct 2026: FRED DCOILWTICO (EIA source) printed 103.37 for 2026-10-27, matching this mapping.",
  },
  BRENT_SPOT: {
    key: "BRENT_SPOT",
    route: "petroleum/pri/spt",
    seriesId: "RBRTE",
    frequency: "daily",
    description: "Europe Brent Spot Price FOB ($/bbl)",
    expectedUnits: "$/BBL",
    outputUnit: "USD/bbl",
    sourcePageUrl: "https://www.eia.gov/dnav/pet/hist/RBRTED.htm",
    confidence: "high",
    verificationNote:
      "Same petroleum/pri/spt route as WTI. RBRTE, units $/BBL, no conversion. " +
      "29 Oct 2026: FRED DCOILBRENTEU (EIA source) printed 123.10 for 2026-10-27, matching this mapping. " +
      "The same-day WTI print was 103.37, so the wide Brent premium is the published spread.",
  },
  HENRY_HUB_SPOT: {
    key: "HENRY_HUB_SPOT",
    route: "natural-gas/pri/fut",
    seriesId: "RNGWHHD",
    frequency: "daily",
    description: "Henry Hub Natural Gas Spot Price ($/MMBtu)",
    expectedUnits: "$/MMBTU",
    outputUnit: "USD/MMBtu",
    sourcePageUrl: "https://www.eia.gov/dnav/ng/hist/rngwhhdD.htm",
    confidence: "high",
    verificationNote:
      "EIA publishes the Henry Hub spot on the natural-gas futures dataset, not a pri/spt route. " +
      "Route natural-gas/pri/fut, daily frequency, data[0]=value, facets[series][]=RNGWHHD. " +
      "A keyless request to /v2/natural-gas/pri/fut/data/ is rejected with API_KEY_MISSING, and " +
      "the same route plus RNGWHHD is the series EIA's browser and other public clients use for " +
      "the Henry Hub spot in $/MMBtu. There is no separate natural-gas/pri/spt series for this price.",
  },
  US_COMMERCIAL_CRUDE_STOCKS: {
    key: "US_COMMERCIAL_CRUDE_STOCKS",
    route: "petroleum/stoc/wstk",
    seriesId: "WCESTUS1",
    frequency: "weekly",
    description: "Weekly U.S. Ending Stocks excluding SPR of Crude Oil (thousand barrels)",
    expectedUnits: "MBBL",
    outputUnit: "mb", // million barrels
    unitConversion: toMillionBarrels,
    sourcePageUrl: "https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=WCESTUS1&f=W",
    confidence: "high",
    verificationNote:
      "29 Oct 2026: EIA navigator title is 'Weekly U.S. Ending Stocks excluding SPR of Crude Oil " +
      "(Thousand Barrels)' for WCESTUS1. Route petroleum/stoc/wstk. EIA's MBBL means thousand barrels; " +
      "this module divides by 1,000 and reports million barrels.",
  },
  US_GASOLINE_STOCKS: {
    key: "US_GASOLINE_STOCKS",
    route: "petroleum/stoc/wstk",
    seriesId: "WGTSTUS1",
    frequency: "weekly",
    description: "Weekly U.S. Ending Stocks of Total Gasoline (thousand barrels)",
    expectedUnits: "MBBL",
    outputUnit: "mb",
    unitConversion: toMillionBarrels,
    sourcePageUrl: "https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=WGTSTUS1&f=W",
    confidence: "high",
    verificationNote:
      "29 Oct 2026: EIA navigator title is 'Weekly U.S. Ending Stocks of Total Gasoline (Thousand Barrels)'. " +
      "Same petroleum/stoc/wstk route and thousand-barrel conversion as commercial crude.",
  },
  US_DISTILLATE_STOCKS: {
    key: "US_DISTILLATE_STOCKS",
    route: "petroleum/stoc/wstk",
    seriesId: "WDISTUS1",
    frequency: "weekly",
    description: "Weekly U.S. Ending Stocks of Distillate Fuel Oil (thousand barrels)",
    expectedUnits: "MBBL",
    outputUnit: "mb",
    unitConversion: toMillionBarrels,
    sourcePageUrl: "https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=WDISTUS1&f=W",
    confidence: "high",
    verificationNote:
      "29 Oct 2026: EIA navigator title is 'Weekly U.S. Ending Stocks of Distillate Fuel Oil (Thousand Barrels)'. " +
      "Same petroleum/stoc/wstk route and thousand-barrel conversion as commercial crude.",
  },
  CUSHING_CRUDE_STOCKS: {
    key: "CUSHING_CRUDE_STOCKS",
    route: "petroleum/stoc/wstk",
    seriesId: "W_EPC0_SAX_YCUOK_MBBL",
    frequency: "weekly",
    description: "Weekly Cushing, OK Ending Stocks excluding SPR of Crude Oil (thousand barrels)",
    expectedUnits: "MBBL",
    outputUnit: "mb",
    unitConversion: toMillionBarrels,
    sourcePageUrl: "https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=W_EPC0_SAX_YCUOK_MBBL&f=W",
    confidence: "high",
    verificationNote:
      "29 Oct 2026: EIA navigator title for W_EPC0_SAX_YCUOK_MBBL is 'Weekly Cushing, OK Ending Stocks " +
      "excluding SPR of Crude Oil (Thousand Barrels)'. The guessed id WCESTOK1 has no navigator page. " +
      "Same petroleum/stoc/wstk route and thousand-barrel conversion as commercial crude.",
  },
  US_SPR_CRUDE_STOCKS: {
    key: "US_SPR_CRUDE_STOCKS",
    route: "petroleum/stoc/wstk",
    seriesId: "WCSSTUS1",
    frequency: "weekly",
    description: "Weekly U.S. Ending Stocks of Crude Oil in SPR (thousand barrels)",
    expectedUnits: "MBBL",
    outputUnit: "mb",
    unitConversion: toMillionBarrels,
    sourcePageUrl: "https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=WCSSTUS1&f=W",
    confidence: "high",
    verificationNote:
      "Route petroleum/stoc/wstk, series WCSSTUS1 ('Weekly U.S. Ending Stocks of Crude Oil in SPR, Thousand Barrels').",
  },
  US_CRUDE_PRODUCTION: {
    key: "US_CRUDE_PRODUCTION",
    route: "petroleum/sum/sndw",
    seriesId: "WCRFPUS2",
    frequency: "weekly",
    description: "Weekly U.S. Field Production of Crude Oil (thousand barrels per day)",
    expectedUnits: "MBBL/D",
    outputUnit: "mb/d",
    unitConversion: toMillionBarrels,
    sourcePageUrl: "https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=WCRFPUS2&f=W",
    confidence: "high",
    verificationNote:
      "Route petroleum/sum/sndw, series WCRFPUS2 ('Weekly U.S. Field Production of Crude Oil, Thousand Barrels per Day').",
  },
  US_REFINERY_CRUDE_INPUTS: {
    key: "US_REFINERY_CRUDE_INPUTS",
    route: "petroleum/sum/sndw",
    seriesId: "WGIRIUS2",
    frequency: "weekly",
    description: "Weekly U.S. Gross Inputs into Refineries (thousand barrels per day)",
    expectedUnits: "MBBL/D",
    outputUnit: "mb/d",
    unitConversion: toMillionBarrels,
    sourcePageUrl: "https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=WGIRIUS2&f=W",
    confidence: "high",
    verificationNote:
      "Route petroleum/sum/sndw, series WGIRIUS2 ('Weekly U.S. Gross Inputs into Refineries, Thousand Barrels per Day').",
  },
  US_REFINERY_UTILIZATION: {
    key: "US_REFINERY_UTILIZATION",
    route: "petroleum/pnp/wiup",
    seriesId: "WPULEUS3",
    frequency: "weekly",
    description: "Weekly U.S. Percent Utilization of Refinery Operable Capacity (%)",
    expectedUnits: "PCT",
    outputUnit: "%",
    sourcePageUrl: "https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=WPULEUS3&f=W",
    confidence: "high",
    verificationNote:
      "Route petroleum/pnp/wiup, series WPULEUS3 ('Weekly U.S. Percent Utilization of Refinery Operable Capacity').",
  },
  US_CRUDE_IMPORTS: {
    key: "US_CRUDE_IMPORTS",
    route: "petroleum/move/wkly",
    seriesId: "WCRIMUS2",
    frequency: "weekly",
    description: "Weekly U.S. Imports of Crude Oil (thousand barrels per day)",
    expectedUnits: "MBBL/D",
    outputUnit: "mb/d",
    unitConversion: toMillionBarrels,
    sourcePageUrl: "https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=WCRIMUS2&f=W",
    confidence: "high",
    verificationNote:
      "Route petroleum/move/wkly, series WCRIMUS2 ('Weekly U.S. Imports of Crude Oil, Thousand Barrels per Day').",
  },
  US_CRUDE_EXPORTS: {
    key: "US_CRUDE_EXPORTS",
    route: "petroleum/move/wkly",
    seriesId: "WCREXUS2",
    frequency: "weekly",
    description: "Weekly U.S. Exports of Crude Oil (thousand barrels per day)",
    expectedUnits: "MBBL/D",
    outputUnit: "mb/d",
    unitConversion: toMillionBarrels,
    sourcePageUrl: "https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=WCREXUS2&f=W",
    confidence: "high",
    verificationNote:
      "Route petroleum/move/wkly, series WCREXUS2 ('Weekly U.S. Exports of Crude Oil, Thousand Barrels per Day').",
  },
  US_CRUDE_ADJUSTMENT: {
    key: "US_CRUDE_ADJUSTMENT",
    route: "petroleum/sum/sndw",
    seriesId: "WCRNTUS2",
    frequency: "weekly",
    description: "Weekly U.S. Unaccounted-for Crude Oil / Adjustment Factor (thousand barrels per day)",
    expectedUnits: "MBBL/D",
    outputUnit: "kb/d",
    sourcePageUrl: "https://www.eia.gov/dnav/pet/hist/LeafHandler.ashx?n=PET&s=WCRNTUS2&f=W",
    confidence: "high",
    verificationNote:
      "Route petroleum/sum/sndw, series WCRNTUS2 ('Weekly U.S. Unaccounted-for Crude Oil, Thousand Barrels per Day').",
  },
} as const satisfies Record<string, EiaSeriesDef>;

export type EiaSeriesKey = keyof typeof EIA_SERIES;

// ============================================================================
// Layer 1 — network (timeout + retry/backoff)
// ============================================================================

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Builds the fully-qualified EIA v2 API URL for a series, including the API key.
 *
 * Spot prices (petroleum/pri/spt for RBRTE and RWTC, natural-gas/pri/fut for
 * RNGWHHD) follow the current APIv2 query shape from
 * https://www.eia.gov/opendata/documentation.php:
 * frequency, data[0]=value, facets[series][], sort[0][column]=period desc.
 * `data[]=value` is documented as equivalent; this client sends `data[0]`.
 */
/**
 * Date window whose `length` covers every period from `start` through today.
 * EIA applies `length` to the filtered rows. A short length and no `start` can
 * be the oldest rows of the series, so a new weekly print never arrives.
 * Either sort direction still includes the newest print when `length` is at
 * least the number of periods in the window.
 */
export function recentEiaWindow(frequency: "daily" | "weekly", now = new Date()): { start: string; length: number } {
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  if (frequency === "weekly") {
    // 8 years covers 5 prior non-COVID ISO years when 2020–2021 are excluded.
    start.setUTCDate(start.getUTCDate() - 8 * 366);
    return { start: start.toISOString().slice(0, 10), length: 450 };
  }
  start.setUTCDate(start.getUTCDate() - 460);
  return { start: start.toISOString().slice(0, 10), length: 360 };
}

export function buildEiaDataUrl(seriesDef: EiaSeriesDef, opts: { length?: number; start?: string } = {}): string {
  return buildEiaSeriesUrl([seriesDef], opts);
}

/**
 * One EIA v2 request for every series that shares a route and frequency.
 * `length` is the per-series row budget; the request asks for that many rows
 * times the series count, capped at EIA's 5,000-row JSON limit.
 */
export function buildEiaSeriesUrl(
  seriesDefs: readonly EiaSeriesDef[],
  opts: { length?: number; start?: string } = {}
): string {
  if (seriesDefs.length === 0) {
    throw new EiaConfigError("EIA series list is empty");
  }
  const route = seriesDefs[0].route;
  const frequency = seriesDefs[0].frequency;
  for (const def of seriesDefs) {
    if (def.route !== route || def.frequency !== frequency) {
      throw new EiaConfigError("EIA batched series must share a route and frequency");
    }
  }
  const apiKey = getApiKey();
  const perSeries = opts.length ?? 10;
  const length = Math.min(EIA_MAX_ROWS, perSeries * seriesDefs.length);
  const url = new URL(`${EIA_API_BASE}/${route}/data/`);
  url.searchParams.set("api_key", apiKey);
  url.searchParams.set("frequency", frequency === "daily" ? "daily" : "weekly");
  url.searchParams.append("data[0]", "value");
  for (const def of seriesDefs) url.searchParams.append("facets[series][]", def.seriesId);
  url.searchParams.set("sort[0][column]", "period");
  url.searchParams.set("sort[0][direction]", "desc");
  url.searchParams.set("offset", "0");
  url.searchParams.set("length", String(length));
  if (opts.start) url.searchParams.set("start", opts.start);
  return url.toString();
}

/** Hides api_key query values, JSON echoes, and the live key itself. Safe to log. */
export function redactApiKey(text: string): string {
  let out = text.replace(/([?&]api_key=)[^&\s"'#]+/gi, "$1REDACTED");
  out = out.replace(/("api_key"\s*:\s*")[^"]*"/gi, '$1REDACTED"');
  const key = readEiaApiKey();
  if (key && key.length >= 8) out = out.split(key).join("REDACTED");
  return out;
}

export type EiaFallbackKind = "fetch error" | "non-200" | "empty data" | "stale data" | "out-of-range";

/** One console.error line per fallback. The detail is redacted before it is written. */
export function logEiaFallback(kind: EiaFallbackKind, detail: string): void {
  console.error(`[eia] fallback (${kind}): ${redactApiKey(detail)}`);
}

export interface FetchRetryOptions {
  timeoutMs?: number;
  maxRetries?: number;
  retryBaseDelayMs?: number;
  /**
   * `no-store` skips Next's per-URL data cache. A shared snapshot then caches
   * the combined read, so Brent, WTI and Henry Hub cannot come from different hours.
   */
  cache?: "no-store";
}

/**
 * An EiaFetchError that also carries whether the failure is worth retrying.
 * Kept internal — callers only ever see EiaFetchError (ClassifiedFetchError
 * IS an EiaFetchError), this subclass just lets fetchWithRetry's outer loop
 * decide retry-vs-fail-fast without re-deriving it from a caught exception
 * inside the same try that raised it (a bug caught by this module's own
 * fixture verification: raising inside a try was being re-caught by that
 * try's own catch and re-classified, silently turning "fail fast on 4xx"
 * into "retry every status". This split — classify in one place, decide
 * whether to retry in another — is what fixes that).
 */
class ClassifiedFetchError extends EiaFetchError {
  readonly transient: boolean;
  constructor(message: string, transient: boolean) {
    super(message);
    this.name = "ClassifiedFetchError";
    this.transient = transient;
  }
}

/**
 * Node's https client, not the fetch Next.js patches.
 * `cache: "no-store"` on that patched fetch sets the route revalidate to 0,
 * which forces every page that touches it to render dynamically. The shared
 * snapshot still skips Next's per-URL cache, and tests keep using global fetch.
 */
function directGet(url: string, timeoutMs: number, signal: AbortSignal): Promise<Response> {
  return new Promise((resolve, reject) => {
    if (signal.aborted) {
      const aborted = new Error("aborted");
      aborted.name = "AbortError";
      reject(aborted);
      return;
    }
    let settled = false;
    const finish = (err: Error | null, response?: Response) => {
      if (settled) return;
      settled = true;
      if (err) reject(err);
      else resolve(response as Response);
    };
    const req = https.get(url, { headers: { ...EIA_REQUEST_HEADERS } }, (res) => {
      const chunks: Buffer[] = [];
      res.on("data", (chunk: Buffer) => chunks.push(chunk));
      res.on("error", (err) => finish(err));
      res.on("end", () => {
        const headers = new Headers();
        const retryAfter = res.headers["retry-after"];
        if (typeof retryAfter === "string") headers.set("retry-after", retryAfter);
        finish(
          null,
          new Response(Buffer.concat(chunks), {
            status: res.statusCode ?? 0,
            statusText: res.statusMessage ?? "",
            headers,
          })
        );
      });
    });
    const abort = () => {
      const err = new Error("aborted");
      err.name = "AbortError";
      req.destroy();
      finish(err);
    };
    signal.addEventListener("abort", abort, { once: true });
    req.setTimeout(timeoutMs, abort);
    req.on("error", (err) => finish(err));
  });
}

function bypassNextFetch(cache: "no-store" | undefined, url: string): boolean {
  return cache === "no-store" && process.env.VITEST !== "true" && url.startsWith("https:");
}

/** Makes exactly one HTTP attempt. Never retries — that's fetchWithRetry's job. */
async function attemptFetchOnce(url: string, timeoutMs: number, cache?: "no-store"): Promise<unknown> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = bypassNextFetch(cache, url)
      ? await directGet(url, timeoutMs, controller.signal)
      : await fetch(url, {
          signal: controller.signal,
          headers: { ...EIA_REQUEST_HEADERS },
          // The shared snapshot uses `no-store` and caches the combined read.
          // Other callers keep a two-hour per-URL cache so a page render does not
          // wait on EIA when that URL was just read. Vitest stubs global fetch.
          ...(cache === "no-store"
            ? { cache: "no-store" as const }
            : { next: { revalidate: EIA_DATA_REVALIDATE_SECONDS, tags: ["eia-spot"] } }),
        });

    if (res.ok) {
      try {
        return await res.json();
      } catch (parseErr) {
        // A malformed body on a 2xx is not a transport problem — don't retry it.
        throw new EiaValidationError(
          `EIA API returned ${res.status} but the body was not valid JSON: ${
            parseErr instanceof Error ? parseErr.message : String(parseErr)
          }`
        );
      }
    }

    const bodyText = await res.text().catch(() => "");
    if (res.status === 429) noteRateLimit(res.headers.get("retry-after"));
    const transient = res.status === 429 || res.status >= 500 || isEiaEdgeBlock(res.status, bodyText);
    throw new ClassifiedFetchError(
      redactApiKey(`EIA API responded ${res.status} ${res.statusText} for ${url}: ${bodyText.slice(0, 500)}`),
      transient
    );
  } catch (err) {
    if (err instanceof EiaValidationError || err instanceof ClassifiedFetchError) throw err;
    const isAbort = err instanceof Error && err.name === "AbortError";
    // Network errors and timeouts are transient by nature — always retriable.
    throw new ClassifiedFetchError(
      redactApiKey(
        `EIA API request failed for ${url}: ${
          isAbort ? `timed out after ${timeoutMs}ms` : err instanceof Error ? err.message : String(err)
        }`
      ),
      true
    );
  } finally {
    clearTimeout(timer);
  }
}

let cooldownUntil = 0;
let activeRequests = 0;
let lastStartAt = 0;
const slotWaiters: Array<() => void> = [];
const inflightGets = new Map<string, Promise<unknown>>();

function retryAfterMs(header: string | null): number {
  if (!header) return EIA_RATE_LIMIT_COOLDOWN_MS;
  const trimmed = header.trim();
  if (/^\d+$/.test(trimmed)) {
    return Math.min(5 * 60_000, Math.max(15_000, Number(trimmed) * 1000));
  }
  const when = Date.parse(trimmed);
  if (!Number.isNaN(when)) {
    return Math.min(5 * 60_000, Math.max(15_000, when - Date.now()));
  }
  return EIA_RATE_LIMIT_COOLDOWN_MS;
}

function noteRateLimit(retryAfter: string | null): void {
  cooldownUntil = Math.max(cooldownUntil, Date.now() + retryAfterMs(retryAfter));
}

function rateLimitCoolingDown(): boolean {
  return Date.now() < cooldownUntil;
}

async function acquireSlot(): Promise<void> {
  while (activeRequests >= EIA_MAX_CONCURRENT_REQUESTS) {
    await new Promise<void>((resolve) => slotWaiters.push(resolve));
  }
  const wait = lastStartAt + EIA_MIN_START_GAP_MS - Date.now();
  if (wait > 0) await sleep(wait);
  activeRequests += 1;
  lastStartAt = Date.now();
}

function releaseSlot(): void {
  activeRequests = Math.max(0, activeRequests - 1);
  slotWaiters.shift()?.();
}

/** Drops in-flight bookkeeping and any 429 cooldown. Used by tests. */
export function resetEiaTransport(): void {
  cooldownUntil = 0;
  activeRequests = 0;
  lastStartAt = 0;
  slotWaiters.length = 0;
  inflightGets.clear();
}

async function fetchWithRetryUncoalesced(url: string, opts: FetchRetryOptions): Promise<unknown> {
  const timeoutMs = opts.timeoutMs ?? DEFAULT_TIMEOUT_MS;
  let maxRetries = opts.maxRetries ?? DEFAULT_MAX_RETRIES;
  const baseDelayMs = opts.retryBaseDelayMs ?? DEFAULT_RETRY_BASE_DELAY_MS;

  let lastError: EiaFetchError | null = null;

  for (let attempt = 0; attempt <= maxRetries; attempt++) {
    await acquireSlot();
    try {
      return await attemptFetchOnce(url, timeoutMs, opts.cache);
    } catch (err) {
      if (err instanceof EiaValidationError) {
        logEiaFallback("fetch error", err.message);
        throw err; // never retry a parse failure
      }
      const transient = err instanceof ClassifiedFetchError ? err.transient : true;
      const fetchErr = err instanceof EiaFetchError ? err : new EiaFetchError(err instanceof Error ? err.message : String(err));
      // Render path stays at zero retries for timeouts. An Akamai HTML 403 is
      // worth one extra attempt: the same key succeeds from other networks.
      // A 429 is not retried on the render path: another immediate call extends the ban.
      if (transient && /Access Denied|edgesuite\.net/i.test(fetchErr.message) && maxRetries < 1) {
        maxRetries = 1;
      }
      if (!transient || attempt === maxRetries) {
        const kind = /responded \d+/.test(fetchErr.message) ? "non-200" : "fetch error";
        logEiaFallback(kind, fetchErr.message);
        throw fetchErr;
      }
      lastError = fetchErr;
    } finally {
      releaseSlot();
    }

    const jitter = Math.floor(Math.random() * 250);
    const delay = baseDelayMs * 2 ** attempt + jitter;
    await sleep(delay);
  }

  // Unreachable in practice (the loop always returns or throws), but keeps
  // the function's return type honest for TypeScript's control-flow analysis.
  throw lastError ?? new EiaFetchError("EIA API request failed after retries");
}

/**
 * Fetches a URL with a hard timeout and bounded exponential-backoff retry.
 * Retries only on transient failures: network errors, timeouts, HTTP 429,
 * HTTP 5xx, and an Akamai HTML 403 from EIA's edge. Non-transient errors
 * (JSON API_KEY_* 403s, a bad series id) fail immediately without burning
 * retry budget.
 *
 * Identical in-flight URLs share one HTTP call. After a 429 the process
 * refuses further EIA calls until the cooldown ends, so a layout render
 * cannot keep the key banned.
 * Exported mainly so tests can monkey-patch globalThis.fetch and exercise
 * this path without a real network.
 */
export async function fetchWithRetry(url: string, opts: FetchRetryOptions = {}): Promise<unknown> {
  const pending = inflightGets.get(url);
  if (pending) return pending;
  if (rateLimitCoolingDown()) {
    const err = new EiaFetchError("EIA API rate limit cooldown active");
    logEiaFallback("fetch error", err.message);
    throw err;
  }
  const run = fetchWithRetryUncoalesced(url, opts).finally(() => {
    if (inflightGets.get(url) === run) inflightGets.delete(url);
  });
  inflightGets.set(url, run);
  return run;
}

// ============================================================================
// Layer 2 — parsing / strict runtime validation
// ============================================================================

export interface EiaObservation {
  /** Observation date/period exactly as published by EIA (YYYY-MM-DD). */
  date: string;
  /** Value after any unit conversion — this is what gets written to data/*.json. */
  value: number;
  /** Value exactly as returned by the API, before conversion. */
  rawValue: number;
  /** Units as reported by EIA for the raw value (pre-conversion). */
  units: string;
  /** The series id this observation belongs to. */
  seriesId: string;
  /** Human-facing EIA page for attribution. */
  sourceUrl: string;
}

function isRecord(x: unknown): x is Record<string, unknown> {
  return typeof x === "object" && x !== null && !Array.isArray(x);
}

/**
 * Validates an EIA v2 API response against the shape this module trusts, and
 * transforms it into typed, unit-converted observations sorted newest-first.
 * Never returns a value it could not verify — malformed rows are dropped
 * (not coerced), and a response with zero usable rows throws rather than
 * returning an empty/misleading result.
 */
export function parseEiaResponse(json: unknown, seriesDef: EiaSeriesDef): EiaObservation[] {
  if (!isRecord(json)) {
    throw new EiaValidationError(`EIA response for ${seriesDef.seriesId} was not a JSON object`);
  }

  if ("error" in json) {
    const detail = `EIA API error body for ${seriesDef.seriesId}: ${JSON.stringify(json["error"])}`;
    // Older gateway builds answered HTTP 200 with this envelope. The body is the signal.
    logEiaFallback("non-200", detail);
    throw new EiaValidationError(detail);
  }

  const response = json["response"];
  if (!isRecord(response)) {
    throw new EiaValidationError(`EIA response for ${seriesDef.seriesId} is missing a 'response' object`);
  }

  const data = response["data"];
  if (!Array.isArray(data)) {
    throw new EiaValidationError(`EIA response for ${seriesDef.seriesId} has a non-array 'response.data'`);
  }

  if (data.length === 0) {
    const detail = `EIA response for ${seriesDef.seriesId} contained zero observation rows`;
    logEiaFallback("empty data", detail);
    throw new EiaValidationError(detail);
  }

  const ISO_DATE = /^\d{4}-\d{2}-\d{2}/;
  const observations: EiaObservation[] = [];

  for (const row of data) {
    if (!isRecord(row)) continue;

    const period = row["period"];
    if (typeof period !== "string" || !ISO_DATE.test(period)) continue;

    const rowSeriesId = row["series"];
    // Defensive: don't trust the facet filter blindly — if the API echoes a
    // series id back and it doesn't match what we asked for, drop the row.
    if (typeof rowSeriesId === "string" && rowSeriesId !== seriesDef.seriesId) continue;

    const rawValueField = row["value"];
    if (rawValueField === null || rawValueField === undefined || rawValueField === "") continue; // not yet published
    const rawValue = typeof rawValueField === "number" ? rawValueField : Number(rawValueField);
    if (!Number.isFinite(rawValue)) continue;

    const units = typeof row["units"] === "string" ? (row["units"] as string) : seriesDef.expectedUnits;

    observations.push({
      date: period.slice(0, 10),
      rawValue,
      value: seriesDef.unitConversion ? seriesDef.unitConversion(rawValue) : rawValue,
      units,
      seriesId: seriesDef.seriesId,
      sourceUrl: seriesDef.sourcePageUrl,
    });
  }

  if (observations.length === 0) {
    const detail =
      `EIA response for ${seriesDef.seriesId} had ${data.length} row(s) but none had a usable ` +
      `numeric value for a matching series id — refusing to guess`;
    logEiaFallback("empty data", detail);
    throw new EiaValidationError(detail);
  }

  // Sort newest-first regardless of what the API returned (defensive; we also
  // ask for this via sort[0] in the request).
  observations.sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

  return observations;
}

// ============================================================================
// Layer 3 — pure transforms (arithmetic over already-validated observations)
// ============================================================================

function round(n: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(n * factor) / factor;
}

function pctChange(current: number, previous: number): number | null {
  if (previous === 0) return null;
  return round(((current - previous) / Math.abs(previous)) * 100, 2);
}

function dateOnlyToUtc(iso: string): Date {
  return new Date(`${iso.slice(0, 10)}T00:00:00Z`);
}

/** Finds the newest observation whose date is <= targetDate, searching a newest-first list. */
function findAtOrBefore(obs: readonly EiaObservation[], targetDate: Date): EiaObservation | null {
  for (const o of obs) {
    if (dateOnlyToUtc(o.date).getTime() <= targetDate.getTime()) return o;
  }
  return null;
}

export interface DailySeriesResult {
  latest: EiaObservation;
  priorDay: EiaObservation | null;
  weekAgo: EiaObservation | null;
  monthAgo: EiaObservation | null;
  dailyChangePct: number | null;
  weeklyChangePct: number | null;
  monthlyChangePct: number | null;
}

/** Daily result plus the validated observations, oldest values included, newest first. */
export interface DailySpotFetch extends DailySeriesResult {
  observations: EiaObservation[];
}

/** Pure — derives d/w/m % changes from a newest-first list of daily observations. */
export function buildDailySeriesResult(observations: readonly EiaObservation[]): DailySeriesResult {
  if (observations.length === 0) {
    throw new EiaValidationError("buildDailySeriesResult called with zero observations");
  }
  const latest = observations[0];
  const latestDate = dateOnlyToUtc(latest.date);
  const rest = observations.slice(1);

  const priorDay = rest[0] ?? null;
  const weekTarget = new Date(latestDate);
  weekTarget.setUTCDate(weekTarget.getUTCDate() - 7);
  const monthTarget = new Date(latestDate);
  monthTarget.setUTCDate(monthTarget.getUTCDate() - 30);

  const weekAgo = findAtOrBefore(rest, weekTarget);
  const monthAgo = findAtOrBefore(rest, monthTarget);

  return {
    latest,
    priorDay,
    weekAgo,
    monthAgo,
    dailyChangePct: priorDay ? pctChange(latest.value, priorDay.value) : null,
    weeklyChangePct: weekAgo ? pctChange(latest.value, weekAgo.value) : null,
    monthlyChangePct: monthAgo ? pctChange(latest.value, monthAgo.value) : null,
  };
}

export interface WeeklySeriesResult {
  latest: EiaObservation;
  previous: EiaObservation | null;
  changeAbs: number | null; // in outputUnit (e.g. million barrels), one decimal
  /** Newest first, including `latest`. */
  observations: EiaObservation[];
}

/** Pure — derives week-over-week absolute change from a newest-first list of weekly observations. */
export function buildWeeklySeriesResult(observations: readonly EiaObservation[]): WeeklySeriesResult {
  if (observations.length === 0) {
    throw new EiaValidationError("buildWeeklySeriesResult called with zero observations");
  }
  const latest = observations[0];
  const previous = observations[1] ?? null;
  return {
    latest,
    previous,
    changeAbs: previous ? round(latest.value - previous.value, 1) : null,
    observations: [...observations],
  };
}

// ============================================================================
// High-level convenience functions (network + parse + transform)
// ============================================================================

export async function getDailySpotSeries(
  seriesDef: EiaSeriesDef,
  opts: { length?: number; start?: string } & FetchRetryOptions = {}
): Promise<DailySpotFetch> {
  const batch = await getDailySpotSeriesBatch([seriesDef], opts);
  const result = batch.get(seriesDef.seriesId);
  if (!result) {
    throw new EiaValidationError(`EIA response for ${seriesDef.seriesId} contained zero observation rows`);
  }
  return result;
}

export async function getDailySpotSeriesBatch(
  seriesDefs: readonly EiaSeriesDef[],
  opts: { length?: number; start?: string } & FetchRetryOptions = {}
): Promise<Map<string, DailySpotFetch>> {
  const url = buildEiaSeriesUrl(seriesDefs, { length: opts.length ?? 45, start: opts.start });
  const json = await fetchWithRetry(url, opts);
  const out = new Map<string, DailySpotFetch>();
  for (const def of seriesDefs) {
    try {
      const observations = parseEiaResponse(json, def);
      out.set(def.seriesId, { ...buildDailySeriesResult(observations), observations });
    } catch {
      // parseEiaResponse already logged the unusable series. Other series in
      // the same payload can still be used.
    }
  }
  return out;
}

export async function getWeeklyStockSeries(
  seriesDef: EiaSeriesDef,
  opts: { length?: number; start?: string } & FetchRetryOptions = {}
): Promise<WeeklySeriesResult> {
  const batch = await getWeeklyStockSeriesBatch([seriesDef], opts);
  const result = batch.get(seriesDef.seriesId);
  if (!result) {
    throw new EiaValidationError(`EIA response for ${seriesDef.seriesId} contained zero observation rows`);
  }
  return result;
}

export async function getWeeklyStockSeriesBatch(
  seriesDefs: readonly EiaSeriesDef[],
  opts: { length?: number; start?: string } & FetchRetryOptions = {}
): Promise<Map<string, WeeklySeriesResult>> {
  const url = buildEiaSeriesUrl(seriesDefs, { length: opts.length ?? 6, start: opts.start });
  const json = await fetchWithRetry(url, opts);
  const out = new Map<string, WeeklySeriesResult>();
  for (const def of seriesDefs) {
    try {
      const observations = parseEiaResponse(json, def);
      out.set(def.seriesId, buildWeeklySeriesResult(observations));
    } catch {
      // Same as the daily batch: keep every series that parsed.
    }
  }
  return out;
}

type SeriesFetchOptions = { length?: number; start?: string } & FetchRetryOptions;

export function getWtiSpot(opts: SeriesFetchOptions = {}): Promise<DailySpotFetch> {
  return getDailySpotSeries(EIA_SERIES.WTI_SPOT, opts);
}

export function getBrentSpot(opts: SeriesFetchOptions = {}): Promise<DailySpotFetch> {
  return getDailySpotSeries(EIA_SERIES.BRENT_SPOT, opts);
}

export function getHenryHubSpot(opts: SeriesFetchOptions = {}): Promise<DailySpotFetch> {
  return getDailySpotSeries(EIA_SERIES.HENRY_HUB_SPOT, opts);
}

export function getUsCommercialCrudeStocks(opts: SeriesFetchOptions = {}): Promise<WeeklySeriesResult> {
  return getWeeklyStockSeries(EIA_SERIES.US_COMMERCIAL_CRUDE_STOCKS, opts);
}

export function getCushingStocks(opts: SeriesFetchOptions = {}): Promise<WeeklySeriesResult> {
  return getWeeklyStockSeries(EIA_SERIES.CUSHING_CRUDE_STOCKS, opts);
}
