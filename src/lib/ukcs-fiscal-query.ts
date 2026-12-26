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
  if (Array.isArray(value)) return value.length === 1 ? value[0] : null;
  return value ?? null;
}

function parseFinite(raw: string | null, min: number, max: number): number | null {
  if (raw == null || !/^([0-9]+(\.[0-9]*)?|\.[0-9]+)$/.test(raw.trim())) return null;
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
    if (raw instanceof URLSearchParams) return firstValue(raw.getAll(key));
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
  params.set("kboed", String(input.productionKboed));
  params.set("liquids", String(input.liquidsShare));
  params.set("brent", String(input.brentUsdBbl));
  params.set("gas", String(input.gasUsdBoe));
  params.set("opex", String(input.opexUsdBoe));
  params.set("capex", String(input.capexUsdM));
  params.set("decom", String(input.decomUsdM));
  params.set("epl", String(input.eplRate));
  params.set("uplift", String(input.eplUpliftRate));
  if (extras.fromNsta) params.set("src", "nsta");
  return params.toString();
}

/** A shared link can be edited. Only attribute unchanged current operator figures to NSTA. */
export function matchesOperator(state: UkcsFiscalQueryState, operators: NstaOperatorRow[]) {
  const op = operators.find((row) => row.operator_group === state.operator);
  return Boolean(op && state.fromNsta &&
    Number(op.total_kboed.toFixed(2)) === state.input.productionKboed &&
    Number(operatorLiquidsShare(op).toFixed(3)) === state.input.liquidsShare);
}
