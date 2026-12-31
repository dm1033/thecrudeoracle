/**
 * ENTSOG point nominations and GIE ALSI LNG send-out.
 * Flow and storage series only. No NBP or TTF price. Blank when a feed fails.
 */

import { GIE_ALSI_UNAVAILABLE } from "@/lib/gie-access";


export const ENTSOG_SOURCE = "ENTSOG Transparency Platform";
export const ENTSOG_URL = "https://transparency.entsog.eu/";
export const ALSI_SOURCE = "Gas Infrastructure Europe, ALSI";
export const ALSI_URL = "https://alsi.gie.eu/";

export interface NominationRow {
  point: string;
  operator: string;
  direction: string;
  periodFrom: string;
  periodTo: string;
  unit: string;
  value: number;
  updatedAt: string;
}

export interface NominationsCard {
  status: "ok" | "unavailable";
  reason: string | null;
  source: string;
  sourceUrl: string;
  /** Rows in this response that had a number. Not a European total. */
  rows: NominationRow[];
  numericRows: number;
  lag: string;
}

export interface SendOutCard {
  status: "ok" | "unavailable";
  reason: string | null;
  source: string;
  sourceUrl: string;
  gasDay: string | null;
  /** GIE ALSI `sendOut`, which the platform publishes in GWh/d. */
  sendOutGwhPerDay: number | null;
  lag: string;
}

export interface EuropeanFlows {
  retrievedAt: string;
  nominations: NominationsCard;
  sendOut: SendOutCard;
}

const NOMINATION_LAG =
  "Each row is one interconnection point on the ENTSOG gas day in that row's period. The platform timestamp is the last update, not an intraday price. Rows are not summed: entry and exit points would be counted twice. This is not an NBP or TTF price.";

const SENDOUT_LAG =
  "The gas day is the day GIE ALSI published. It is behind the clock. The figure is LNG terminal send-out, not an NBP or TTF price.";

const UNAVAILABLE = "The public feed did not return a figure.";
const ALSI_KEY_MISSING = GIE_ALSI_UNAVAILABLE;

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function finite(value: unknown): number | null {
  if (typeof value === "number" && Number.isFinite(value)) return value;
  if (typeof value === "string" && value.trim()) {
    const parsed = Number(value);
    return Number.isFinite(parsed) ? parsed : null;
  }
  return null;
}

export function parseEntsogNominations(payload: unknown, limit = 8): NominationsCard {
  const empty = (status: "ok" | "unavailable", reason: string | null, rows: NominationRow[] = []): NominationsCard => ({
    status,
    reason,
    source: ENTSOG_SOURCE,
    sourceUrl: ENTSOG_URL,
    rows,
    numericRows: rows.length,
    lag: NOMINATION_LAG,
  });
  if (!isRecord(payload) || !Array.isArray(payload.operationalData)) return empty("unavailable", UNAVAILABLE);
  const parsed: NominationRow[] = [];
  for (const item of payload.operationalData) {
    if (!isRecord(item)) continue;
    if (text(item.indicator) && text(item.indicator) !== "Nomination") continue;
    const value = finite(item.value);
    const point = text(item.pointLabel);
    const unit = text(item.unit);
    const periodFrom = text(item.periodFrom);
    const updatedAt = text(item.lastUpdateDateTime);
    if (value == null || !point || !unit || !periodFrom || !updatedAt) continue;
    parsed.push({
      point,
      operator: text(item.operatorLabel) ?? "",
      direction: text(item.directionKey) ?? "",
      periodFrom,
      periodTo: text(item.periodTo) ?? "",
      unit,
      value,
      updatedAt,
    });
  }
  if (!parsed.length) return empty("unavailable", "ENTSOG returned no nomination with a number.");
  const shown = [...parsed].sort((a, b) => b.periodFrom.localeCompare(a.periodFrom) || Math.abs(b.value) - Math.abs(a.value)).slice(0, limit);
  return {
    status: "ok",
    reason: null,
    source: ENTSOG_SOURCE,
    sourceUrl: ENTSOG_URL,
    rows: shown,
    numericRows: parsed.length,
    lag: NOMINATION_LAG,
  };
}

export function parseAlsiSendOut(payload: unknown): SendOutCard {
  const blank = (reason: string): SendOutCard => ({
    status: "unavailable",
    reason,
    source: ALSI_SOURCE,
    sourceUrl: ALSI_URL,
    gasDay: null,
    sendOutGwhPerDay: null,
    lag: SENDOUT_LAG,
  });
  if (!isRecord(payload)) return blank(UNAVAILABLE);
  if (typeof payload.error === "string" || (typeof payload.dataset === "string" && /error/i.test(payload.dataset))) {
    return blank(UNAVAILABLE);
  }
  if (!Array.isArray(payload.data)) return blank(UNAVAILABLE);
  let best: { gasDay: string; sendOut: number } | null = null;
  for (const item of payload.data) {
    if (!isRecord(item)) continue;
    const gasDay = text(item.gasDayStart)?.slice(0, 10) ?? null;
    const sendOut = finite(item.sendOut);
    if (!gasDay || !/^\d{4}-\d{2}-\d{2}$/.test(gasDay) || sendOut == null) continue;
    if (!best || gasDay > best.gasDay) best = { gasDay, sendOut };
  }
  if (!best) return blank(UNAVAILABLE);
  return {
    status: "ok",
    reason: null,
    source: ALSI_SOURCE,
    sourceUrl: ALSI_URL,
    gasDay: best.gasDay,
    sendOutGwhPerDay: best.sendOut,
    lag: SENDOUT_LAG,
  };
}

function dayOffset(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

async function readJson(url: string, headers: Record<string, string>): Promise<unknown | null> {
  try {
    const response = await fetch(url, {
      headers: { Accept: "application/json", "User-Agent": "TheCrudeOracle/1.0 (+https://www.thecrudeoracle.com)", ...headers },
      next: { revalidate: 7200 },
      signal: AbortSignal.timeout(8_000),
    });
    if (!response.ok) return null;
    return await response.json();
  } catch {
    return null;
  }
}

async function loadNominations(): Promise<NominationsCard> {
  const from = dayOffset(-2);
  const to = dayOffset(0);
  const base =
    "https://transparency.entsog.eu/api/v1/operationalData?limit=100&indicator=Nomination&periodType=day&timezone=CET" +
    `&from=${from}&to=${to}`;
  const merged: unknown[] = [];
  let sawArray = false;
  // The first page is often blank NA rows. Later pages carry the numbered nominations.
  for (const offset of [0, 1000]) {
    const payload = await readJson(`${base}&offset=${offset}`, {});
    if (!isRecord(payload) || !Array.isArray(payload.operationalData)) continue;
    sawArray = true;
    merged.push(...payload.operationalData);
    const card = parseEntsogNominations({ operationalData: merged });
    if (card.status === "ok" && card.rows.some((row) => row.value !== 0)) return card;
  }
  if (!sawArray) return parseEntsogNominations(null);
  return parseEntsogNominations({ operationalData: merged });
}

export async function loadEuropeanFlows(): Promise<EuropeanFlows> {
  const retrievedAt = new Date().toISOString();
  const nominations = await loadNominations();

  const key = (process.env.ALSI_API_KEY || process.env.AGSI_API_KEY || "").trim();
  const sendOut = key
    ? parseAlsiSendOut(await readJson("https://alsi.gie.eu/api?type=eu", { "x-key": key }))
    : { ...parseAlsiSendOut(null), reason: ALSI_KEY_MISSING };

  return { retrievedAt, nominations, sendOut };
}
