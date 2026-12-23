import { sliceRange, type SpotHistory } from "@/lib/historical-series";
import type { SeasonalSuite } from "@/lib/eia-seasonal";

/** Dashboard and weekly pages keep about one year of daily spots in the first HTML. */
export const DASHBOARD_CHART_POINTS = 260;
/** SeasonalChart only needs the latest weeks for the headline print and recent table. */
export const SEASONAL_RECENT_POINTS = 16;

export function tailPoints<T>(points: readonly T[], max: number): T[] {
  if (max <= 0) return [];
  return points.length > max ? points.slice(-max) : [...points];
}

export function trimSpotHistory(history: SpotHistory | null, range: "1Y" = "1Y"): SpotHistory | null {
  if (!history) return null;
  return {
    ...history,
    brent: sliceRange(history.brent, range),
    wti: sliceRange(history.wti, range),
    henryHub: sliceRange(history.henryHub, range),
    spread: sliceRange(history.spread, range),
  };
}

/**
 * Drop multi-year seasonal point arrays from the SSR payload. The chart draws
 * from bands; the latest weeks stay so the headline print remains server-rendered.
 */
export function compactSeasonalSuite(suite: SeasonalSuite | null, recent = SEASONAL_RECENT_POINTS): SeasonalSuite | null {
  if (!suite) return null;
  return {
    ...suite,
    series: suite.series.map((series) => ({
      ...series,
      points: tailPoints(series.points, recent),
    })),
  };
}
