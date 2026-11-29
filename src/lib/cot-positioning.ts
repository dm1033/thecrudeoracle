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
