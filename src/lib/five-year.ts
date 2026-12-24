import type { SeasonalSeries, SeasonalSuite } from "@/lib/eia-seasonal";
import type { HistoryPoint } from "@/lib/historical-series";

/** Observed five-year context. Null when the history is too short to compare. */
export interface FiveYearContext {
  current: number;
  average: number;
  min: number;
  max: number;
  unit: string;
  /** Short label, e.g. "5-year same-week average". */
  basis: string;
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function fromValues(current: number, sample: readonly number[], unit: string, basis: string): FiveYearContext | null {
  if (sample.length < 3) return null;
  const min = Math.min(...sample);
  const max = Math.max(...sample);
  const average = sample.reduce((sum, value) => sum + value, 0) / sample.length;
  return {
    current: round3(current),
    average: round3(average),
    min: round3(min),
    max: round3(max),
    unit,
    basis,
  };
}

/** Same ISO week over the previous five years, from the EIA seasonal band already on the site. */
export function fiveYearFromSeasonal(series: SeasonalSeries | undefined): FiveYearContext | null {
  if (!series) return null;
  const latest = series.points.at(-1);
  if (!latest) return null;
  const bands = series.bandsExCovid?.length ? series.bandsExCovid : series.bands;
  const band = bands.find((item) => item.isoWeek === latest.isoWeek);
  if (!band || band.mean == null || band.min == null || band.max == null || band.current == null) return null;
  if (band.count < 3) return null;
  return {
    current: band.current,
    average: band.mean,
    min: band.min,
    max: band.max,
    unit: "mb",
    basis: series.bandsExCovid?.length ? "5-year same-week average (ex-COVID)" : "5-year same-week average",
  };
}

/** Five-year context for a published spot ticker, only when the history loaded. */
export function fiveYearForTicker(
  ticker: string,
  history: { brent: HistoryPoint[]; wti: HistoryPoint[]; henryHub: HistoryPoint[] } | null,
): FiveYearContext | null {
  if (!history) return null;
  if (ticker === "BRN") return fiveYearFromHistory(history.brent, "$/bbl");
  if (ticker === "WTI") return fiveYearFromHistory(history.wti, "$/bbl");
  if (ticker === "HH") return fiveYearFromHistory(history.henryHub, "$/MMBtu");
  return null;
}

export function fiveYearFromSuite(suite: SeasonalSuite | null, seriesId: string): FiveYearContext | null {
  return fiveYearFromSeasonal(suite?.series.find((series) => series.id === seriesId));
}

/** Trailing five calendar years of daily prints. Needs a usable history, not a stub. */
export function fiveYearFromHistory(points: readonly HistoryPoint[], unit: string): FiveYearContext | null {
  if (points.length < 200) return null;
  const latest = points.at(-1);
  const oldest = points[0];
  if (!latest || !oldest) return null;
  const cutoff = new Date(`${latest.date}T00:00:00Z`);
  cutoff.setUTCFullYear(cutoff.getUTCFullYear() - 5);
  const start = cutoff.toISOString().slice(0, 10);
  // A one-year chart window is not a five-year sample.
  if (oldest.date > start) return null;
  const sample = points.filter((point) => point.date >= start).map((point) => point.value);
  return fromValues(latest.value, sample, unit, "5-year average");
}

export function fiveYearPlace(context: FiveYearContext): number {
  const span = context.max - context.min;
  if (span <= 0) return 50;
  return Math.min(100, Math.max(0, ((context.current - context.min) / span) * 100));
}

export function fiveYearDeltaLabel(context: FiveYearContext): string {
  const delta = context.current - context.average;
  const digits = Math.abs(delta) >= 10 ? 1 : 2;
  const text = Math.abs(delta).toLocaleString("en-GB", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
  const signed = delta > 0 ? `+${text}` : delta < 0 ? `−${text}` : text;
  return `${signed} ${context.unit} vs ${context.basis} ${context.average.toLocaleString("en-GB")} ${context.unit}`;
}
