import { describe, expect, it } from "vitest";
import { buildBarrelReading, recordSentence } from "@/lib/barrel-reading";
import { buildSeasonalSeries, type SeasonalSuite } from "@/lib/eia-seasonal";
import type { SpotHistory } from "@/lib/historical-series";

function days(start: string, count: number, valueAt: (index: number) => number) {
  const points = [];
  const cursor = new Date(`${start}T00:00:00Z`);
  for (let index = 0; index < count; index += 1) {
    points.push({ date: cursor.toISOString().slice(0, 10), value: valueAt(index) });
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return points;
}

function weeks(start: string, count: number, valueAt: (index: number) => number) {
  const points = [];
  const cursor = new Date(`${start}T00:00:00Z`);
  for (let index = 0; index < count; index += 1) {
    points.push({ date: cursor.toISOString().slice(0, 10), value: valueAt(index) });
    cursor.setUTCDate(cursor.getUTCDate() + 7);
  }
  return points;
}

describe("barrel reading", () => {
  it("shows the latest delayed prints and scores only completed weeks", () => {
    const brent = days("2022-01-03", 80, (index) => 70 + index * 0.1);
    const wti = days("2022-01-03", 80, (index) => 68 + index * 0.1);
    const history: SpotHistory = {
      brent,
      wti,
      henryHub: [],
      spread: brent.map((point, index) => ({ date: point.date, value: point.value - wti[index].value })),
      fetchedAt: "2022-03-24T00:00:00Z",
    };
    const stockWeeks = weeks("2017-01-06", 280, (index) => 400 + (index % 9));
    const suite: SeasonalSuite = {
      fetchedAt: history.fetchedAt,
      series: [
        buildSeasonalSeries("WCESTUS1", "US crude (ex-SPR)", stockWeeks),
        buildSeasonalSeries("W_EPC0_SAX_YCUOK_MBBL", "Cushing crude", stockWeeks.map((point) => ({ ...point, value: point.value / 20 }))),
      ],
    };

    const reading = buildBarrelReading(history, suite);
    expect(reading.brent).toMatchObject({ value: brent.at(-1)?.value, date: brent.at(-1)?.date, series: "RBRTE" });
    expect(reading.wti?.series).toBe("RWTC");
    expect(reading.call === "higher" || reading.call === "lower" || reading.call === "no call").toBe(true);
    expect(reading.votes.length).toBeGreaterThan(0);
    expect(reading.record?.scored).toBeGreaterThan(0);
    expect((reading.record?.hits ?? 0) + (reading.record?.misses ?? 0)).toBe(reading.record?.scored);
  });

  it("withholds the reading when history is missing, and states the record in counts", () => {
    const reading = buildBarrelReading(null, null);
    expect(reading.call).toBeNull();
    expect(reading.record).toBeNull();
    expect(recordSentence({ scored: 10, hits: 6, misses: 4, excluded: 1, hitRate: 0.6 })).toContain("6 times and missed 4 times");
    expect(recordSentence({ scored: 10, hits: 4, misses: 6, excluded: 0, hitRate: 0.4 })).toContain("wrong more often");
  });
});
