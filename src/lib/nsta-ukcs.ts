import nstaJson from "../../public/data/nsta_ukcs.json";

export interface NstaBasinRow {
  basin_code: string;
  basin: string;
  field_count: number;
  oil_kbd: number;
  gas_mmscfd: number;
  total_kboed: number;
}

export interface NstaOperatorRow {
  operator_group: string;
  field_count: number;
  oil_kbd: number;
  condensate_kbd: number;
  gas_mmscfd: number;
  total_kboed: number;
}

export interface NstaFieldRow {
  field_name: string;
  basin_code: string;
  basin: string;
  operator_group: string;
  oil_kbd: number;
  condensate_kbd: number;
  gas_mmscfd: number;
  total_kboed: number;
}

export interface NstaMonthlyPoint {
  period: string;
  oil_kbd: number;
  condensate_kbd: number;
  liquids_kbd: number;
  gas_mmscfd: number;
  total_kboed: number;
  active_fields: number;
}

export interface NstaUkcsFeed {
  schema_version: string;
  fetched_utc: string;
  as_of: string;
  source_name: string;
  source_url: string;
  licence: string;
  summary: {
    period: string;
    oil_kbd: number;
    condensate_kbd: number;
    liquids_kbd: number;
    gas_mmscfd: number;
    total_kboed: number;
    active_fields: number;
    yoy_total_kboed_change: number | null;
    yoy_total_pct_change: number | null;
  };
  basins: NstaBasinRow[];
  top_operators: NstaOperatorRow[];
  top_fields: NstaFieldRow[];
  monthly_history: NstaMonthlyPoint[];
}

export interface OperatorListingLink {
  ticker: string;
  exchange: string;
  equity_note: string;
}

export const OPERATOR_LISTING_MAP: Record<string, OperatorListingLink> = {
  "NEO NEXT+ ENERGY": {
    ticker: "TTE",
    exchange: "Euronext / NYSE",
    equity_note: "TotalEnergies UK / NEO Next+ JV",
  },
  "ADURA ENERGY": {
    ticker: "SHEL / EQNR",
    exchange: "LSE / Oslo Børs",
    equity_note: "Shell UK & Equinor UK 50/50 JV",
  },
  "BP EXPLORATION": {
    ticker: "BP.",
    exchange: "LSE",
    equity_note: "100% BP plc UKCS operating subsidiary",
  },
  "HARBOUR ENERGY PLC": {
    ticker: "HBR",
    exchange: "LSE",
    equity_note: "Listed UKCS & international independent",
  },
  "ITHACA ENERGY": {
    ticker: "ITH",
    exchange: "LSE",
    equity_note: "Listed UKCS producer (incl. Eni UK assets)",
  },
  "SHELL PLC": {
    ticker: "SHEL",
    exchange: "LSE",
    equity_note: "Direct Shell-operated UKCS licences",
  },
  "ENQUEST PLC": {
    ticker: "ENQ",
    exchange: "LSE",
    equity_note: "Listed UKCS late-life & Magnus operator",
  },
  "SERICA ENERGY": {
    ticker: "SQZ",
    exchange: "AIM (LSE)",
    equity_note: "Listed UKCS Bruce/Triton hub independent",
  },
  "EQUINOR ASA": {
    ticker: "EQNR",
    exchange: "Oslo Børs / NYSE",
    equity_note: "Direct Equinor UKCS licences",
  },
  "APACHE CORPORATION": {
    ticker: "APA",
    exchange: "NASDAQ",
    equity_note: "APA Corp Forties / Beryl legacy assets",
  },
};

export function getNstaUkcsFeed(): NstaUkcsFeed {
  return nstaJson as NstaUkcsFeed;
}

export interface UkcsFiscalInput {
  /** Net entitlement production in kboe/d */
  productionKboed: number;
  /** Liquids share of production (0 to 1, remainder UK gas) */
  liquidsShare: number;
  /** Realised Dated Brent oil price ($/bbl) */
  brentUsdBbl: number;
  /** Realised UK NBP gas price ($/boe equivalent; ~5.8 MMBtu/boe) */
  gasUsdBoe: number;
  /** Unit lifting + tariff operating cost ($/boe) */
  opexUsdBoe: number;
  /** Annual qualifying ring-fence capital expenditure ($m/yr) */
  capexUsdM: number;
  /** Annual pre-tax decommissioning expenditure ($m/yr) */
  decomUsdM: number;
  /** Energy Profits Levy rate (default 0.38 for 38% headline EPL -> 78% total) */
  eplRate: number;
  /** EPL investment allowance uplift rate (0.00 post-Nov 2024 abolition of main uplift, 0.66 for decarbonisation) */
  eplUpliftRate: number;
}

export interface UkcsFiscalOutput {
  annualVolumeMmboe: number;
  blendedRealisedUsdBoe: number;
  grossRevenueUsdM: number;
  opexUsdM: number;
  ebitdaUsdM: number;
  rfctTaxUsdM: number;
  scTaxUsdM: number;
  eplTaxUsdM: number;
  decomTaxReliefUsdM: number;
  netTotalTaxUsdM: number;
  effectiveTaxRatePct: number;
  headlineMarginalRatePct: number;
  postTaxFreeCashFlowUsdM: number;
  postTaxNetbackUsdBoe: number;
  cashBreakevenBrentUsdBbl: number;
}

/**
 * Deterministic UKCS Ring-Fence Corporation Tax (30%) + Supplementary Charge (10%)
 * + Energy Profits Levy (default 38% -> 78% headline marginal rate) cash-flow model.
 * Models 100% first-year capital allowances against RFCT, SC, and EPL, plus
 * RFCT+SC (40%) decommissioning tax relief (EPL excludes decommissioning relief).
 */
export function computeUkcsFiscalScenario(input: UkcsFiscalInput): UkcsFiscalOutput {
  const prod = Math.max(0, input.productionKboed);
  const liq = Math.min(1, Math.max(0, input.liquidsShare));
  const annualVolumeMmboe = (prod * 365) / 1000;
  const blendedRealisedUsdBoe = liq * input.brentUsdBbl + (1 - liq) * input.gasUsdBoe;
  const grossRevenueUsdM = annualVolumeMmboe * blendedRealisedUsdBoe;
  const opexUsdM = annualVolumeMmboe * Math.max(0, input.opexUsdBoe);
  const ebitdaUsdM = grossRevenueUsdM - opexUsdM;

  const capex = Math.max(0, input.capexUsdM);
  const decom = Math.max(0, input.decomUsdM);
  const eplRate = Math.min(0.6, Math.max(0, input.eplRate));
  const uplift = Math.min(1.0, Math.max(0, input.eplUpliftRate));

  // Ring-Fence CT (30%) & Supplementary Charge (10%) allow 100% FYA capex and decom deduction
  const rfctTaxable = ebitdaUsdM - capex - decom;
  const rfctTaxUsdM = Math.max(0, rfctTaxable * 0.30);
  const scTaxUsdM = Math.max(0, rfctTaxable * 0.10);

  // Decommissioning relief where decom creates a ring-fence loss carryback against historic RFCT+SC (40%)
  const decomTaxReliefUsdM = rfctTaxable < 0 ? Math.min(decom * 0.40, Math.abs(rfctTaxable) * 0.40) : 0;

  // Energy Profits Levy (38%): allows 100% FYA capex + optional decarbonisation uplift, but NO decom relief
  const eplTaxable = ebitdaUsdM - capex * (1 + uplift);
  const eplTaxUsdM = Math.max(0, eplTaxable * eplRate);

  const netTotalTaxUsdM = Math.max(0, rfctTaxUsdM + scTaxUsdM + eplTaxUsdM - decomTaxReliefUsdM);
  const preTaxAfterCapexDecom = ebitdaUsdM - capex - decom;
  const effectiveTaxRatePct =
    ebitdaUsdM > 0 ? Math.min(150, (netTotalTaxUsdM / ebitdaUsdM) * 100) : 0;
  const headlineMarginalRatePct = (0.30 + 0.10 + eplRate) * 100;

  const postTaxFreeCashFlowUsdM = preTaxAfterCapexDecom - netTotalTaxUsdM;
  const postTaxNetbackUsdBoe =
    annualVolumeMmboe > 0 ? postTaxFreeCashFlowUsdM / annualVolumeMmboe : 0;

  // Approximate pre-tax oil breakeven ($/bbl) needed for FCF = 0 given current gas realization, opex, capex, decom
  const requiredGrossRev = opexUsdM + capex + decom;
  const gasRev = annualVolumeMmboe * (1 - liq) * input.gasUsdBoe;
  const oilMmboe = annualVolumeMmboe * liq;
  const cashBreakevenBrentUsdBbl =
    oilMmboe > 0 ? Math.max(0, (requiredGrossRev - gasRev) / oilMmboe) : 0;

  return {
    annualVolumeMmboe,
    blendedRealisedUsdBoe,
    grossRevenueUsdM,
    opexUsdM,
    ebitdaUsdM,
    rfctTaxUsdM,
    scTaxUsdM,
    eplTaxUsdM,
    decomTaxReliefUsdM,
    netTotalTaxUsdM,
    effectiveTaxRatePct,
    headlineMarginalRatePct,
    postTaxFreeCashFlowUsdM,
    postTaxNetbackUsdBoe,
    cashBreakevenBrentUsdBbl,
  };
}
