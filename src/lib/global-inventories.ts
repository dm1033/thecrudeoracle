import globalInvJson from "../../public/data/global_inventories.json";

export interface JodiMetric {
  period: string;
  value: number;
  mom_change: number | null;
  previous_period: string | null;
  yoy_change: number | null;
  yoy_period: string | null;
}

export interface JodiEconomyRow {
  code: string;
  country: string;
  region: string;
  crude_closing_stocks_mb: JodiMetric | null;
  crude_stocks_raw_unit: string | null;
  product_closing_stocks_mb: JodiMetric | null;
  product_stocks_raw_unit: string | null;
  crude_production_mbd: JodiMetric | null;
  refinery_intake_mbd: JodiMetric | null;
  total_product_demand_mbd: JodiMetric | null;
}

export interface GlobalHubEntry {
  id: string;
  hub: string;
  agency: string;
  cadence: string;
  status: string;
  internal_href: string;
  source_url: string;
}

export interface GlobalInventoriesFeed {
  schema_version: string;
  fetched_utc: string;
  as_of: string;
  source_name: string;
  source_url: string;
  note: string;
  economies: JodiEconomyRow[];
  hub_directory: GlobalHubEntry[];
}

export function getGlobalInventoriesFeed(): GlobalInventoriesFeed {
  return globalInvJson as GlobalInventoriesFeed;
}
