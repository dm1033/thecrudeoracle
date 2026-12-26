import { getEiaWeekly } from "@/lib/eia-weekly";

export interface WeeklyPoint {
  /** Week-ending date, YYYY-MM-DD. */
  date: string;
  /** Million barrels. */
  value: number;
}

export interface SeasonalWeek {
  isoYear: number;
  isoWeek: number;
  date: string;
  value: number;
  /** This week minus the print exactly seven days earlier. Null when that print is absent. */
  change: number | null;
}

export interface SeasonalBand {
  isoWeek: number;
  min: number | null;
  max: number | null;
  mean: number | null;
  /** Sample size behind the band. */
  count: number;
  current: number | null;
  prior: number | null;
}

export interface SeasonalSeries {
  id: string;
  name: string;
  unit: "million barrels";
  points: SeasonalWeek[];
  bands: SeasonalBand[];
  /** Five-year seasonal band excluding distorted 2020–2021 COVID years. */
  bandsExCovid: SeasonalBand[];
  asOf: string | null;
}

export interface SeasonalSuite {
  series: SeasonalSeries[];
  fetchedAt: string;
}

/** A missing weekly observation is never a zero stock print. */
export function latestSeasonalPrint(suite: SeasonalSuite | null) {
  const series = suite?.series[0];
  const point = series?.points.at(-1);
  if (!series || !point?.date || !Number.isFinite(point.value)) return null;
  return { name: series.name, date: point.date, value: point.value, change: point.change };
}

const COVID_DISTORTION_YEARS = new Set([2020, 2021]);

/** ISO week of a YYYY-MM-DD date. Week 1 is the week of the year's first Thursday. */
export function isoWeekParts(date: string): { isoYear: number; isoWeek: number } {
  const parsed = new Date(`${date}T00:00:00Z`);
  const thursday = new Date(parsed);
  thursday.setUTCDate(parsed.getUTCDate() + 4 - (parsed.getUTCDay() || 7));
  const isoYear = thursday.getUTCFullYear();
  const yearStart = new Date(Date.UTC(isoYear, 0, 1));
  const isoWeek = Math.ceil(((thursday.getTime() - yearStart.getTime()) / 86_400_000 + 1) / 7);
  return { isoYear, isoWeek };
}

function shiftDays(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function round3(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function computeBands(dated: readonly SeasonalWeek[], currentYear: number, excludeCovid: boolean): SeasonalBand[] {
  const candidateYears = Array.from(new Set(dated.map((p) => p.isoYear)))
    .filter((yr) => yr < currentYear && (!excludeCovid || !COVID_DISTORTION_YEARS.has(yr)))
    .sort((a, b) => b - a)
    .slice(0, 5);
  const yearSet = new Set(candidateYears);
  const history = dated.filter((point) => yearSet.has(point.isoYear));

  const bands: SeasonalBand[] = [];
  for (let week = 1; week <= 53; week += 1) {
    const sample = history.filter((point) => point.isoWeek === week).map((point) => point.value);
    const current = dated.find((point) => point.isoYear === currentYear && point.isoWeek === week)?.value ?? null;
    const prior = dated.find((point) => point.isoYear === currentYear - 1 && point.isoWeek === week)?.value ?? null;
    if (!sample.length && current == null && prior == null) continue;
    bands.push({
      isoWeek: week,
      min: sample.length ? round3(Math.min(...sample)) : null,
      max: sample.length ? round3(Math.max(...sample)) : null,
      mean: sample.length ? round3(sample.reduce((sum, value) => sum + value, 0) / sample.length) : null,
      count: sample.length,
      current,
      prior,
    });
  }
  return bands;
}

/**
 * Builds both the standard 5-year ISO-week band and the non-COVID 5-year band
 * (excluding 2020–2021) from weekly stocks.
 */
export function buildSeasonalSeries(id: string, name: string, raw: readonly WeeklyPoint[]): SeasonalSeries {
  const points = [...raw].sort((a, b) => a.date.localeCompare(b.date));
  const byDate = new Map(points.map((point) => [point.date, point.value]));
  const dated = points.map((point) => {
    const prior = byDate.get(shiftDays(point.date, -7));
    return {
      ...isoWeekParts(point.date),
      date: point.date,
      value: point.value,
      change: prior == null ? null : round3(point.value - prior),
    };
  });
  const latest = dated.at(-1);
  const currentYear = latest?.isoYear ?? 0;

  return {
    id,
    name,
    unit: "million barrels",
    points: dated,
    bands: computeBands(dated, currentYear, false),
    bandsExCovid: computeBands(dated, currentYear, true),
    asOf: latest?.date ?? null,
  };
}

/** Multi-year EIA weekly stocks, from the same read as /eia-weekly. */
export async function getEiaSeasonalSuite(now = new Date()): Promise<SeasonalSuite | null> {
  const feed = await getEiaWeekly();
  if (!feed) return null;
  const series = feed.report.series
    .map((item) =>
      buildSeasonalSeries(
        item.seriesId,
        item.name,
        item.points.map((point) => ({ date: point.date, value: point.millionBarrels })),
      ),
    )
    .filter((item) => item.points.length > 0);
  return series.length ? { series, fetchedAt: feed.report.fetchedAt || now.toISOString() } : null;
}
