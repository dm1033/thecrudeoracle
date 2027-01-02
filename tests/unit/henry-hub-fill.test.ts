import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import * as monitor from "@/lib/oracle-intelligence";
import { marketPrices } from "@/lib/data";
import { resetDailyFeedCache } from "@/lib/daily-feed";
import type { PricePoint } from "@/lib/daily-note";
import { priceFigureShown } from "@/lib/price-stamp";
import { getPublishedPrices, mergeHenryHubPrint, resetPublishedPricesCache, type PublishedPrices } from "@/lib/published-prices";

// Pin the stored board to July desk marks. The live board's marks move as
// data updates land (Brent/WTI already carry December EIA prints), and these
// tests are about the merge/fill logic when the board's Henry Hub row is a
// stale manual mark — not about whatever the board happens to hold today.
vi.mock("@/lib/data", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/data")>();
  const deskMarks: Record<string, number> = { BRN: 79.15, WTI: 75.4, HH: 2.91 };
  return {
    ...actual,
    marketPrices: actual.marketPrices.map((price) =>
      price.ticker in deskMarks
        ? { ...price, price: deskMarks[price.ticker], data_type: "manual", last_updated: "2026-07-15T07:00:00Z" }
        : price
    ),
  };
});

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

/**
 * Fixture board with July desk marks, independent of the live stored board:
 * the merge logic must be tested against a stale manual Henry Hub row even
 * after the stored board's marks move on.
 */
const DESK_MARKS: Record<string, number> = { BRN: 79.15, WTI: 75.4, HH: 2.91 };

function deskBoard(): PublishedPrices {
  return {
    prices: marketPrices.map((price) =>
      price.ticker in DESK_MARKS
        ? {
            ...price,
            price: DESK_MARKS[price.ticker],
            data_type: "manual",
            last_updated: "2026-07-15T07:00:00Z",
          }
        : { ...price }
    ),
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
    const storedHub = { ...marketPrices.find((price) => price.ticker === "HH") };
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
    // The stored board itself is not mutated by the merge.
    expect(marketPrices.find((price) => price.ticker === "HH")).toEqual(storedHub);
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
    const storedHub = { ...marketPrices.find((price) => price.ticker === "HH") };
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
    // Overlaying a print must not mutate the stored board.
    expect(marketPrices.find((price) => price.ticker === "HH")).toEqual(storedHub);
  });

  it("falls back to the stored EIA Henry Hub print when both live reads fail", async () => {
    // Keep the stored print and freshness window independent of scheduled refreshes.
    vi.spyOn(monitor, "getMonitorFeed").mockReturnValue(monitor.parseMonitorFeed({
      modules: { prices: {
        status: "ok", as_of: daysAgo(1), source_name: "EIA",
        values: { henry_hub_usd_mmbtu: 2.7, henry_hub_date: daysAgo(2) },
      } },
    }));
    process.env.EIA_API_KEY = SECRET;
    const latest = daysAgo(1);
    vi.stubGlobal("fetch", (input: RequestInfo | URL) => {
      const seriesIds = new URL(String(input)).searchParams.getAll("facets[series][]");
      if (seriesIds.includes("RNGWHHD")) return Promise.reject(new Error("hub overlay missed"));
      const data = (seriesIds.length ? seriesIds : ["RWTC"]).flatMap((series) => {
        const value = series === "RBRTE" ? 98.28 : 86.72;
        return payload(series, [{ period: latest, value }]).response.data;
      });
      return Promise.resolve(new Response(JSON.stringify({ response: { data } }), { status: 200 }));
    });

    const feed = await getPublishedPrices();
    const hub = feed.prices.find((price) => price.ticker === "HH");
    expect(hub?.price).toBe(2.7);
    expect(hub?.last_updated).toBe(`${daysAgo(2)}T00:00:00Z`);
    expect(hub?.data_type).toBe("delayed");
    expect(priceFigureShown(hub!)).toBe(true);
  });
});
