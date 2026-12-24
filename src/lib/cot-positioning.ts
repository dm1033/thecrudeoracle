import globalPosJson from "../../public/data/global_positioning.json";

export type CrowdingRegime =
  | "crowded_long"
  | "stretched_long"
  | "neutral"
  | "stretched_short"
  | "crowded_short";

export interface CotHistoryPoint {
  date: string;
  net: number;
  long: number;
  short: number;
  open_interest: number | null;
}

export interface GlobalCotContract {
  id: string;
  code: string;
  instrument: string;
  benchmark_group: string;
  exchange: string;
  source_name: string;
  source_url: string;
  report_date: string;
  previous_report_date: string | null;
  open_interest: number | null;
  managed_money_long: number;
  managed_money_short: number;
  managed_money_net: number;
  net_change: number | null;
  prod_merc_long: number | null;
  prod_merc_short: number | null;
  prod_merc_net: number | null;
  mm_net_pct_open_interest: number | null;
  long_short_ratio: number | null;
  percentile_52w: number;
  zscore_52w: number | null;
  crowding_regime: CrowdingRegime;
  weeks_in_sample: number;
  range_52w_low: number;
  range_52w_high: number;
  history: CotHistoryPoint[];
}

export interface GlobalPositioningFeed {
  schema_version: string;
  fetched_utc: string;
  as_of: string;
  methodology: string;
  contracts: GlobalCotContract[];
}

export function getGlobalPositioningFeed(): GlobalPositioningFeed {
  return globalPosJson as GlobalPositioningFeed;
}

/**
 * ICE COT is still weekly. A gap larger than seven days means the ICE row is
 * behind the NYMEX print. CFTC itself is now twice a week, so a Brent–WTI
 * crowding spread is shown only when both legs share the same report date.
 */
export const COT_CYCLE_DAYS = 7;

export function cotDateGapDays(left: string, right: string): number | null {
  const a = Date.parse(`${left.slice(0, 10)}T00:00:00Z`);
  const b = Date.parse(`${right.slice(0, 10)}T00:00:00Z`);
  if (Number.isNaN(a) || Number.isNaN(b)) return null;
  return Math.abs(Math.round((a - b) / 86_400_000));
}

export function iceRowIsStale(iceDate: string, nymexDate: string | null | undefined): boolean {
  if (!nymexDate) return false;
  const gap = cotDateGapDays(iceDate, nymexDate);
  return gap != null && gap > COT_CYCLE_DAYS;
}

export function crowdingSpreadAllowed(
  brentDate: string | null | undefined,
  wtiDate: string | null | undefined
): boolean {
  if (!brentDate || !wtiDate) return false;
  const gap = cotDateGapDays(brentDate, wtiDate);
  return gap === 0;
}

export function nymexCotDate(feed: GlobalPositioningFeed): string | null {
  return feed.contracts.find((contract) => contract.id === "cftc-wti")?.report_date ?? null;
}

export function iceContractIsStale(contract: GlobalCotContract, nymexDate: string | null): boolean {
  return contract.exchange.includes("ICE") && iceRowIsStale(contract.report_date, nymexDate);
}

export function regimeLabel(regime: CrowdingRegime): string {
  switch (regime) {
    case "crowded_long":
      return "Crowded Long (Z ≥ +1.5)";
    case "stretched_long":
      return "Stretched Long (+0.75 to +1.5)";
    case "crowded_short":
      return "Crowded Short (Z ≤ −1.5)";
    case "stretched_short":
      return "Stretched Short (−0.75 to −1.5)";
    default:
      return "Balanced / Neutral";
  }
}
