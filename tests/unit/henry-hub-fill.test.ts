import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { marketPrices } from "@/lib/data";
import { resetDailyFeedCache } from "@/lib/daily-feed";
import type { PricePoint } from "@/lib/daily-note";
import { priceFigureShown } from "@/lib/price-stamp";
import { getPublishedPrices, mergeHenryHubPrint, resetPublishedPricesCache, type PublishedPrices } from "@/lib/published-prices";

const NOW = Date.parse("2026-12-07T12:00:00Z");
const SECRET = "SECRETKEYVALUE";

/** Prints behind the 1 Dec 2026 $3.14 Henry Hub figure on the daily note. */
const DECEMBER_HUB: PricePoint[] = [
  { date: "2026-10-30", value: 2.42 },
  { date: "2026-11-24", value: 3.3 },
  { date: "2026-11-25", value: 3.29 },
  { date: "2026-11-27", value: 3.29 },
  { date: "2026-11-30", value: 3.1 },
  { date: "2026-12-01", value: 3.14 },
];

function deskBoard(): PublishedPrices {
  return {
    prices: marketPrices.map((price) => ({ ...price })),
    eia: true,
    manualUpdated: "2026-07-15T07:00:00Z",
    eiaUpdated: "2026-12-01T00:00:00Z",
    brentWtiHistory: [{ date: "2026-12-01", brent: 98.28, wti: 86.72 }],
    henryHubHistory: [],
  };
}

function daysAgo(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

function payload(series: string, rows: Array<{ period: string; value: number }>) {
  return {
    response: {
      data: rows.map((row) => ({
        period: row.period,
        series,
        value: String(row.value),
        units: series === "RNGWHHD" ? "$/MMBTU" : "$/BBL",
      })),
    },
  };
}

describe("mergeHenryHubPrint", () => {
  it("copies the daily-note Henry Hub print when the board still has the July desk mark", () => {
    const board = deskBoard();
    const merged = mergeHenryHubPrint(board, DECEMBER_HUB, NOW);
    const hub = merged.prices.find((price) => price.ticker === "HH");
    expect(hub).toMatchObject({
      price: 3.14,
      currency: "USD/MMBtu",
      daily_change: 1.29,
      weekly_change: -4.85,
      monthly_change: 29.75,
      trend: "up",
      last_updated: "2026-12-01T00:00:00Z",
      data_type: "delayed",
      source: "EIA Open Data API — Henry Hub Natural Gas Spot Price ($/MMBtu)",
      source_url: "https://www.eia.gov/dnav/ng/hist/rngwhhdD.htm",
    });
    expect(priceFigureShown(hub!, NOW)).toBe(true);
    expect(merged.henryHubHistory.map((point) => point.date)).toEqual(DECEMBER_HUB.map((point) => point.date));
    expect(merged.eia).toBe(true);
    expect(merged.prices.find((price) => price.ticker === "BRN")?.price).toBe(79.15);
    expect(marketPrices.find((price) => price.ticker === "HH")?.price).toBe(2.91);
  });

  it("leaves the board unchanged when the history is empty", () => {
    const board = deskBoard();
    expect(mergeHenryHubPrint(board, [], NOW)).toBe(board);
    expect(mergeHenryHubPrint(board, null, NOW)).toBe(board);
    expect(board.prices.find((price) => price.ticker === "HH")?.price).toBe(2.91);
  });

  it("rejects a print outside the Henry Hub bounds or the percent bounds", () => {
    const board = deskBoard();
    const wild = [
      { date: "2026-11-30", value: 70 },
      { date: "2026-12-01", value: 80 },
    ];
    const tiny = [
      { date: "2026-11-30", value: 0.02 },
      { date: "2026-12-01", value: 0.01 },
    ];
    const spike = [
      { date: "2026-11-30", value: 1 },
      { date: "2026-12-01", value: 3.14 },
    ];
    expect(mergeHenryHubPrint(board, wild, NOW)).toBe(board);
    expect(mergeHenryHubPrint(board, tiny, NOW)).toBe(board);
    expect(mergeHenryHubPrint(board, spike, NOW)).toBe(board);
  });

  it("rejects a print older than the overlay window", () => {
    const board = deskBoard();
    const stale = [
      { date: "2026-10-01", value: 3.1 },
      { date: "2026-10-02", value: 3.14 },
    ];
    expect(mergeHenryHubPrint(board, stale, NOW)).toBe(board);
  });

  it("does not replace a Henry Hub print the overlay already made showable", () => {
    const board = deskBoard();
    board.prices = board.prices.map((price) =>
      price.ticker === "HH"
        ? {
            ...price,
            price: 3.5,
            last_updated: "2026-12-01T00:00:00Z",
            data_type: "delayed",
            source: "EIA Open Data API — Henry Hub Natural Gas Spot Price ($/MMBtu)",
          }
        : price
    );
    board.henryHubHistory = [{ date: "2026-12-01", value: 3.5 }];
    expect(mergeHenryHubPrint(board, DECEMBER_HUB, NOW)).toBe(board);
  });
});

describe("published prices Henry Hub fallback", () => {
  beforeEach(() => {
    resetPublishedPricesCache();
    resetDailyFeedCache();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  afterEach(() => {
    resetPublishedPricesCache();
    resetDailyFeedCache();
    delete process.env.EIA_API_KEY;
    delete process.env.EIA_API;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("uses the daily-note history when the price-board Henry Hub read fails", async () => {
    process.env.EIA_API_KEY = SECRET;
    const latest = daysAgo(1);
    const prior = daysAgo(2);
    const week = daysAgo(8);
    const month = daysAgo(31);
    let hubCalls = 0;
    vi.stubGlobal("fetch", (input: RequestInfo | URL) => {
      const seriesIds = new URL(String(input)).searchParams.getAll("facets[series][]");
      if (seriesIds.includes("RNGWHHD")) {
        hubCalls += 1;
        if (hubCalls === 1) return Promise.reject(new Error("hub overlay missed"));
        return Promise.resolve(
          new Response(
            JSON.stringify(
              payload("RNGWHHD", [
                { period: month, value: 2.42 },
                { period: week, value: 3.3 },
                { period: prior, value: 3.1 },
                { period: latest, value: 3.14 },
              ])
            ),
            { status: 200 }
          )
        );
      }
      const data = (seriesIds.length ? seriesIds : ["RWTC"]).flatMap((series) => {
        const value = series === "RBRTE" ? 98.28 : 86.72;
        return payload(series, [{ period: latest, value }]).response.data;
      });
      return Promise.resolve(new Response(JSON.stringify({ response: { data } }), { status: 200 }));
    });

    const feed = await getPublishedPrices();
    const hub = feed.prices.find((price) => price.ticker === "HH");
    expect(feed.eia).toBe(true);
    expect(feed.prices.find((price) => price.ticker === "BRN")?.price).toBe(98.28);
    expect(feed.prices.find((price) => price.ticker === "WTI")?.price).toBe(86.72);
    expect(hub).toMatchObject({
      price: 3.14,
      daily_change: 1.29,
      weekly_change: -4.85,
      monthly_change: 29.75,
      last_updated: `${latest}T00:00:00Z`,
      data_type: "delayed",
    });
    expect(priceFigureShown(hub!)).toBe(true);
    expect(hubCalls).toBe(2);
    expect(marketPrices.find((price) => price.ticker === "HH")?.price).toBe(2.91);
  });
});
