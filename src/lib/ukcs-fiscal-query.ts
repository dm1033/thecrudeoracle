import type { NstaOperatorRow, UkcsFiscalInput } from "@/lib/nsta-ukcs";

/** Default mid-cap UKCS independent scenario used when query params are absent or invalid. */
export const UKCS_FISCAL_DEFAULT_INPUT: UkcsFiscalInput = {
  productionKboed: 55,
  liquidsShare: 0.55,
  brentUsdBbl: 72,
  gasUsdBoe: 62,
  opexUsdBoe: 24,
  capexUsdM: 220,
  decomUsdM: 85,
  eplRate: 0.38,
  eplUpliftRate: 0.0,
};

export const UKCS_FISCAL_PARAM_KEYS = [
  "operator",
  "kboed",
  "liquids",
  "brent",
  "gas",
  "opex",
  "capex",
  "decom",
  "epl",
  "uplift",
  "src",
] as const;

export interface UkcsFiscalQueryState {
  input: UkcsFiscalInput;
  operator: string | null;
  fromNsta: boolean;
  /** True when at least one recognised query value was applied. */
  applied: boolean;
}

const OPERATOR_MAX = 80;

function firstValue(value: string | string[] | undefined): string | null {
  if (Array.isArray(value)) return value[0] ?? null;
  return value ?? null;
}

function parseFinite(raw: string | null, min: number, max: number): number | null {
  if (raw == null || raw.trim() === "") return null;
  const value = Number(raw);
  if (!Number.isFinite(value) || value < min || value > max) return null;
  return value;
}

function cleanOperator(raw: string | null): string | null {
  if (!raw) return null;
  const name = raw.trim().replace(/\s+/g, " ");
  if (!name || name.length > OPERATOR_MAX) return null;
  if (!/^[\w .,&+'’()/-]+$/.test(name)) return null;
  return name;
}

export function operatorLiquidsShare(op: Pick<NstaOperatorRow, "oil_kbd" | "condensate_kbd" | "total_kboed">): number {
  if (!(op.total_kboed > 0)) return 0;
  const liquids = op.oil_kbd + op.condensate_kbd;
  return Math.min(1, Math.max(0, liquids / op.total_kboed));
}

/** Deep-link from /north-sea into the fiscal calculator with NSTA PPRS gross operated figures. */
export function operatorFiscalHref(op: NstaOperatorRow): string {
  const params = new URLSearchParams({
    operator: op.operator_group,
    kboed: op.total_kboed.toFixed(2),
    liquids: operatorLiquidsShare(op).toFixed(3),
    src: "nsta",
  });
  return `/tools/ukcs-fiscal?${params.toString()}`;
}

export function defaultUkcsFiscalInput(defaultBrent = 72): UkcsFiscalInput {
  return {
    ...UKCS_FISCAL_DEFAULT_INPUT,
    brentUsdBbl: Math.round(defaultBrent * 10) / 10,
  };
}

/**
 * Read calculator query parameters. Invalid or missing values fall back to the
 * default preset (with the page's Brent reference) rather than inventing figures.
 */
export function parseUkcsFiscalSearchParams(
  raw: Record<string, string | string[] | undefined> | URLSearchParams,
  defaultBrent = 72,
): UkcsFiscalQueryState {
  const get = (key: string): string | null => {
    if (raw instanceof URLSearchParams) return raw.get(key);
    return firstValue(raw[key]);
  };

  const fallback = defaultUkcsFiscalInput(defaultBrent);
  const operator = cleanOperator(get("operator"));
  const src = get("src");
  const kboed = parseFinite(get("kboed"), 1, 500);
  const liquids = parseFinite(get("liquids"), 0, 1);
  const brent = parseFinite(get("brent"), 20, 150);
  const gas = parseFinite(get("gas"), 10, 150);
  const opex = parseFinite(get("opex"), 5, 80);
  const capex = parseFinite(get("capex"), 0, 2500);
  const decom = parseFinite(get("decom"), 0, 1500);
  const epl = parseFinite(get("epl"), 0, 0.5);
  const uplift = parseFinite(get("uplift"), 0, 1);

  const input: UkcsFiscalInput = {
    productionKboed: kboed ?? fallback.productionKboed,
    liquidsShare: liquids ?? fallback.liquidsShare,
    brentUsdBbl: brent ?? fallback.brentUsdBbl,
    gasUsdBoe: gas ?? fallback.gasUsdBoe,
    opexUsdBoe: opex ?? fallback.opexUsdBoe,
    capexUsdM: capex ?? fallback.capexUsdM,
    decomUsdM: decom ?? fallback.decomUsdM,
    eplRate: epl ?? fallback.eplRate,
    eplUpliftRate: uplift ?? fallback.eplUpliftRate,
  };

  const applied = [kboed, liquids, brent, gas, opex, capex, decom, epl, uplift].some((value) => value != null) || Boolean(operator);
  const fromNsta = src === "nsta" && Boolean(operator) && kboed != null && liquids != null;

  return { input, operator, fromNsta, applied };
}

export function serializeUkcsFiscalSearchParams(
  input: UkcsFiscalInput,
  extras: { operator?: string | null; fromNsta?: boolean } = {},
): string {
  const params = new URLSearchParams();
  if (extras.operator) params.set("operator", extras.operator);
  params.set("kboed", String(round(input.productionKboed, 2)));
  params.set("liquids", String(round(input.liquidsShare, 3)));
  params.set("brent", String(round(input.brentUsdBbl, 1)));
  params.set("gas", String(round(input.gasUsdBoe, 1)));
  params.set("opex", String(round(input.opexUsdBoe, 1)));
  params.set("capex", String(round(input.capexUsdM, 1)));
  params.set("decom", String(round(input.decomUsdM, 1)));
  params.set("epl", String(round(input.eplRate, 2)));
  params.set("uplift", String(round(input.eplUpliftRate, 2)));
  if (extras.fromNsta) params.set("src", "nsta");
  return params.toString();
}

function round(value: number, digits: number): number {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}
