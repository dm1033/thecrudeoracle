import type { GlobalInventoriesFeed, JodiEconomyRow, JodiMetric } from "@/lib/global-inventories";

/** Missing JODI submissions stay missing. A reported zero stays zero. */
export const JODI_NOT_REPORTED = "N/R";

export function formatJodiNumber(value: number | null | undefined, digits = 2): string {
  if (value == null || !Number.isFinite(value)) return JODI_NOT_REPORTED;
  return value.toLocaleString("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

export function jodiMetricValue(metric: JodiMetric | null): number | null {
  return metric == null ? null : metric.value;
}

export function jodiStockChange(row: JodiEconomyRow): number | null {
  return row.crude_closing_stocks_mb?.mom_change ?? null;
}

export interface JodiTableRow {
  country: string;
  production: number | null;
  productionPeriod: string | null;
  intake: number | null;
  intakePeriod: string | null;
  stockChange: number | null;
  stockPeriod: string | null;
}

export function jodiTableRows(feed: GlobalInventoriesFeed): JodiTableRow[] {
  return feed.economies.map((economy) => ({
    country: economy.country,
    production: jodiMetricValue(economy.crude_production_mbd),
    productionPeriod: economy.crude_production_mbd?.period ?? null,
    intake: jodiMetricValue(economy.refinery_intake_mbd),
    intakePeriod: economy.refinery_intake_mbd?.period ?? null,
    stockChange: jodiStockChange(economy),
    stockPeriod: economy.crude_closing_stocks_mb?.period ?? null,
  }));
}

function named(rows: JodiTableRow[], pick: (row: JodiTableRow) => number | null): string[] {
  return rows.filter((row) => pick(row) == null).map((row) => row.country);
}

/** Facts from the stored JODI file. No estimates for missing submissions. */
export function jodiSummary(feed: GlobalInventoriesFeed): string {
  const rows = jodiTableRows(feed);
  const reportedProduction = rows.filter((row) => row.production != null);
  const missingProduction = named(rows, (row) => row.production);
  const missingIntake = named(rows, (row) => row.intake);
  const missingStocks = named(rows, (row) => row.stockChange);
  const periods = Array.from(
    new Set(rows.flatMap((row) => [row.productionPeriod, row.intakePeriod, row.stockPeriod]).filter((period): period is string => Boolean(period))),
  ).sort();
  const lagging = feed.economies
    .filter((economy) => {
      const periodsForRow = [
        economy.crude_production_mbd?.period,
        economy.refinery_intake_mbd?.period,
        economy.crude_closing_stocks_mb?.period,
      ].filter((period): period is string => Boolean(period));
      return periodsForRow.some((period) => period !== feed.as_of);
    })
    .map((economy) => {
      const period =
        economy.crude_production_mbd?.period ??
        economy.refinery_intake_mbd?.period ??
        economy.crude_closing_stocks_mb?.period;
      return `${economy.country} (${period})`;
    });

  const parts = [
    `JODI-Oil file as of ${feed.as_of}, covering ${feed.economies.length} economies.`,
    reportedProduction.length
      ? `${reportedProduction.length} ${reportedProduction.length === 1 ? "economy reports" : "economies report"} crude production.`
      : "No economy in this file reports crude production.",
  ];
  if (missingProduction.length) {
    parts.push(`Crude production is not reported for ${missingProduction.join(", ")}.`);
  }
  if (missingIntake.length) {
    parts.push(`Refinery intake is not reported for ${missingIntake.join(", ")}.`);
  }
  if (missingStocks.length) {
    parts.push(`Crude stock change is not reported for ${missingStocks.join(", ")}.`);
  }
  if (lagging.length) {
    parts.push(`Figures for ${lagging.join(", ")} are from an earlier submitted month, not ${feed.as_of}.`);
  }
  if (periods.length > 1) {
    parts.push(`Submitted months in this table run from ${periods[0]} to ${periods[periods.length - 1]}.`);
  }
  parts.push("Missing submissions are marked N/R and are not estimated. A reported zero stays zero.");
  return parts.join(" ");
}
