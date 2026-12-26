import { EIA_SERIES } from "@/lib/eia";
import { isoWeekParts, type SeasonalSuite, type SeasonalWeek } from "@/lib/eia-seasonal";
import type { HistoryPoint, SpotHistory } from "@/lib/historical-series";

/**
 * Rules-based reading of the next weekly Brent move.
 * The rule is fixed: five dated votes, majority decides, ties are no call.
 * It is scored only on weeks whose outcome was not known when the call was made.
 * This is not a price target and not investment advice.
 */

const COVID_YEARS = new Set([2020, 2021]);
const LOOKBACK = 20;
const CRUDE_ID = EIA_SERIES.US_COMMERCIAL_CRUDE_STOCKS.seriesId;
const CUSHING_ID = EIA_SERIES.CUSHING_CRUDE_STOCKS.seriesId;

export type ReadingCall = "higher" | "lower" | "no call";

export interface ReadingVote {
  id: string;
  label: string;
  detail: string;
  vote: -1 | 0 | 1;
}

export interface BarrelPrint {
  label: string;
  series: string;
  value: number;
  date: string;
  change: number | null;
  previousDate: string | null;
}

export interface ReadingRecord {
  scored: number;
  hits: number;
  misses: number;
  excluded: number;
  hitRate: number | null;
}

export interface BarrelReading {
  brent: BarrelPrint | null;
  wti: BarrelPrint | null;
  spread: number | null;
  spreadDate: string | null;
  decisionDate: string | null;
  referenceBrent: number | null;
  referenceDate: string | null;
  call: ReadingCall | null;
  votes: ReadingVote[];
  record: ReadingRecord | null;
}

function sign(value: number): -1 | 0 | 1 {
  if (value > 0) return 1;
  if (value < 0) return -1;
  return 0;
}

function lastOnOrBefore(points: readonly HistoryPoint[], date: string): HistoryPoint | null {
  let chosen: HistoryPoint | null = null;
  for (const point of points) {
    if (point.date <= date) chosen = point;
    else break;
  }
  return chosen;
}

function changeOver(points: readonly HistoryPoint[], date: string, lookback: number): number | null {
  let index = -1;
  for (let i = 0; i < points.length; i += 1) {
    if (points[i].date <= date) index = i;
    else break;
  }
  if (index < lookback) return null;
  return points[index].value - points[index - lookback].value;
}

function fiveYearMean(points: readonly SeasonalWeek[], date: string): number | null {
  const { isoYear, isoWeek } = isoWeekParts(date);
  const priorYears = Array.from(new Set(points.map((point) => point.isoYear).filter((year) => year < isoYear))).sort(
    (a, b) => b - a,
  );
  const exCovid = priorYears.filter((year) => !COVID_YEARS.has(year)).slice(0, 5);
  const years = new Set(exCovid.length >= 3 ? exCovid : priorYears.slice(0, 5));
  const sample = points.filter((point) => years.has(point.isoYear) && point.isoWeek === isoWeek).map((point) => point.value);
  if (sample.length < 3) return null;
  return sample.reduce((sum, value) => sum + value, 0) / sample.length;
}

function stockVote(value: number, mean: number | null): -1 | 0 | 1 | null {
  if (mean == null) return null;
  if (value < mean) return 1;
  if (value > mean) return -1;
  return 0;
}

function seriesById(suite: SeasonalSuite, id: string): SeasonalWeek[] | null {
  const series = suite.series.find((item) => item.id === id);
  return series?.points.length ? series.points : null;
}

function votesForWeek(
  crude: readonly SeasonalWeek[],
  cushing: readonly SeasonalWeek[] | null,
  brent: readonly HistoryPoint[],
  wti: readonly HistoryPoint[],
  index: number,
): ReadingVote[] {
  const point = crude[index];
  const votes: ReadingVote[] = [];
  const crudeMean = fiveYearMean(crude, point.date);
  const crudeVote = stockVote(point.value, crudeMean);
  if (crudeVote != null && crudeMean != null) {
    votes.push({
      id: "crude-stocks",
      label: "US commercial crude vs 5-year same week",
      detail: `${point.value.toFixed(3)} mb against a ${crudeMean.toFixed(3)} mb average, week ending ${point.date}. Below the average votes higher.`,
      vote: crudeVote,
    });
  }
  const cushingPoint = cushing?.find((item) => item.date === point.date);
  const cushingMean = cushing ? fiveYearMean(cushing, point.date) : null;
  const cushingVote = cushingPoint ? stockVote(cushingPoint.value, cushingMean) : null;
  if (cushingPoint && cushingVote != null && cushingMean != null) {
    votes.push({
      id: "cushing-stocks",
      label: "Cushing crude vs 5-year same week",
      detail: `${cushingPoint.value.toFixed(3)} mb against a ${cushingMean.toFixed(3)} mb average, week ending ${point.date}. Below the average votes higher.`,
      vote: cushingVote,
    });
  }
  const brentChange = changeOver(brent, point.date, LOOKBACK);
  if (brentChange != null) {
    votes.push({
      id: "brent-20",
      label: "Brent over the prior 20 prints",
      detail: `${brentChange >= 0 ? "+" : "−"}$${Math.abs(brentChange).toFixed(2)}/bbl through the last Brent print on or before ${point.date}.`,
      vote: sign(brentChange),
    });
  }
  const wtiChange = changeOver(wti, point.date, LOOKBACK);
  if (wtiChange != null) {
    votes.push({
      id: "wti-20",
      label: "WTI over the prior 20 prints",
      detail: `${wtiChange >= 0 ? "+" : "−"}$${Math.abs(wtiChange).toFixed(2)}/bbl through the last WTI print on or before ${point.date}.`,
      vote: sign(wtiChange),
    });
  }
  if (point.change != null) {
    votes.push({
      id: "crude-week",
      label: "US commercial crude, week on week",
      detail: `${point.change >= 0 ? "+" : "−"}${Math.abs(point.change).toFixed(3)} mb in the week ending ${point.date}. A draw votes higher.`,
      vote: point.change < 0 ? 1 : point.change > 0 ? -1 : 0,
    });
  }
  return votes;
}

function callFromVotes(votes: readonly ReadingVote[]): ReadingCall {
  const total = votes.reduce((sum, vote) => sum + vote.vote, 0);
  if (total > 0) return "higher";
  if (total < 0) return "lower";
  return "no call";
}

function printFrom(label: string, series: string, points: readonly HistoryPoint[]): BarrelPrint | null {
  const latest = points.at(-1);
  if (!latest) return null;
  const previous = points.length > 1 ? points.at(-2) : undefined;
  return {
    label,
    series,
    value: latest.value,
    date: latest.date,
    change: previous ? Math.round((latest.value - previous.value) * 100) / 100 : null,
    previousDate: previous?.date ?? null,
  };
}

function scoreRecord(
  crude: readonly SeasonalWeek[],
  cushing: readonly SeasonalWeek[] | null,
  brent: readonly HistoryPoint[],
  wti: readonly HistoryPoint[],
): ReadingRecord {
  let hits = 0;
  let misses = 0;
  let excluded = 0;
  for (let index = 0; index < crude.length - 1; index += 1) {
    const decision = crude[index];
    const next = crude[index + 1];
    const reference = lastOnOrBefore(brent, decision.date);
    const outcome = lastOnOrBefore(brent, next.date);
    if (!reference || !outcome || outcome.date <= reference.date) {
      excluded += 1;
      continue;
    }
    const actual = sign(outcome.value - reference.value);
    const call = callFromVotes(votesForWeek(crude, cushing, brent, wti, index));
    if (actual === 0 || call === "no call") {
      excluded += 1;
      continue;
    }
    const predicted = call === "higher" ? 1 : -1;
    if (predicted === actual) hits += 1;
    else misses += 1;
  }
  const scored = hits + misses;
  return {
    scored,
    hits,
    misses,
    excluded,
    hitRate: scored ? hits / scored : null,
  };
}

export function buildBarrelReading(history: SpotHistory | null, seasonal: SeasonalSuite | null): BarrelReading {
  const brentPoints = history?.brent ?? [];
  const wtiPoints = history?.wti ?? [];
  const brent = printFrom("Brent", "RBRTE", brentPoints);
  const wti = printFrom("WTI", "RWTC", wtiPoints);
  const spreadPoint = history?.spread.at(-1) ?? null;
  const crude = seasonal ? seriesById(seasonal, CRUDE_ID) : null;
  const cushing = seasonal ? seriesById(seasonal, CUSHING_ID) : null;

  if (!crude || brentPoints.length < LOOKBACK + 1) {
    return {
      brent,
      wti,
      spread: spreadPoint ? Math.round(spreadPoint.value * 100) / 100 : null,
      spreadDate: spreadPoint?.date ?? null,
      decisionDate: null,
      referenceBrent: null,
      referenceDate: null,
      call: null,
      votes: [],
      record: null,
    };
  }

  const index = crude.length - 1;
  const decision = crude[index];
  const reference = lastOnOrBefore(brentPoints, decision.date);
  const votes = votesForWeek(crude, cushing, brentPoints, wtiPoints, index);
  return {
    brent,
    wti,
    spread: spreadPoint ? Math.round(spreadPoint.value * 100) / 100 : null,
    spreadDate: spreadPoint?.date ?? null,
    decisionDate: decision.date,
    referenceBrent: reference?.value ?? null,
    referenceDate: reference?.date ?? null,
    call: votes.length ? callFromVotes(votes) : null,
    votes,
    record: scoreRecord(crude, cushing, brentPoints, wtiPoints),
  };
}

export function recordSentence(record: ReadingRecord): string {
  if (!record.scored || record.hitRate == null) {
    return "The published history is too short to score this reading.";
  }
  const pct = (record.hitRate * 100).toFixed(1);
  const leftOut = record.excluded ? ` ${record.excluded} weeks were left out because Brent did not move, the vote tied, or the price history did not cover that week.` : "";
  const base = `On ${record.scored} scored weeks, the reading matched the next Brent move ${record.hits} times and missed ${record.misses} times (${pct}%).${leftOut}`;
  if (record.hits > record.misses) {
    return `${base} In this sample it was right more often than it was wrong, by ${record.hits - record.misses} weeks.`;
  }
  if (record.hits < record.misses) {
    return `${base} In this sample it was wrong more often than it was right.`;
  }
  return `${base} In this sample the right and wrong calls were equal.`;
}
