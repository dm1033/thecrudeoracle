import { describe, expect, it } from "vitest";
import { fiveYearDeltaLabel, fiveYearFromHistory, fiveYearFromSeasonal, fiveYearPlace } from "@/lib/five-year";
import type { SeasonalSeries } from "@/lib/eia-seasonal";

const series: SeasonalSeries = {
  id: "WCESTUS1",
  name: "Commercial crude",
  unit: "million barrels",
  points: [{ isoYear: 2026, isoWeek: 51, date: "2026-12-18", value: 423.3, change: 0.8 }],
  bands: [
    { isoWeek: 51, min: 400, max: 500, mean: 450, count: 5, current: 423.3, prior: 430 },
  ],
  bandsExCovid: [
    { isoWeek: 51, min: 410, max: 490, mean: 440, count: 4, current: 423.3, prior: 430 },
  ],
  asOf: "2026-12-18",
};

describe("five-year context", () => {
  it("uses the ex-COVID same-week band when that band exists", () => {
    const context = fiveYearFromSeasonal(series);
    expect(context?.average).toBe(440);
    expect(context?.min).toBe(410);
    expect(context?.max).toBe(490);
    expect(context?.basis).toContain("ex-COVID");
    expect(fiveYearDeltaLabel(context!)).toContain("vs 5-year same-week average");
    expect(fiveYearPlace(context!)).toBeGreaterThan(0);
  });

  it("does not treat a one-year price window as a five-year average", () => {
    const points = Array.from({ length: 260 }, (_, i) => ({
      date: `2026-${String(Math.floor(i / 22) + 1).padStart(2, "0")}-01`,
      value: 80 + i / 10,
    }));
    expect(fiveYearFromHistory(points, "$/bbl")).toBeNull();
  });

  it("computes a five-year average only when the history reaches back five years", () => {
    const points = Array.from({ length: 280 }, (_, i) => {
      const date = new Date(Date.UTC(2021, 0, 6 + i * 7));
      return { date: date.toISOString().slice(0, 10), value: 70 + (i % 10) };
    });
    const context = fiveYearFromHistory(points, "$/bbl");
    expect(context).not.toBeNull();
    expect(context?.basis).toBe("5-year average");
    expect(context?.current).toBe(points.at(-1)?.value);
  });
});
