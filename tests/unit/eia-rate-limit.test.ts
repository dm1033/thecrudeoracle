import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  EIA_REQUEST_HEADERS,
  EIA_SERIES,
  buildEiaSeriesUrl,
  fetchWithRetry,
  resetEiaTransport,
} from "@/lib/eia";
import { expireEiaWeeklyCache, getEiaWeekly, resetEiaWeeklyCache } from "@/lib/eia-weekly";
import { getPublishedPrices, resetPublishedPricesCache } from "@/lib/published-prices";
import { marketPrices } from "@/lib/data";

const SECRET = "SECRETKEYVALUE";

function daysAgo(days: number): string {
  const date = new Date();
  date.setUTCDate(date.getUTCDate() - days);
  return date.toISOString().slice(0, 10);
}

function weeklyBody(input: RequestInfo | URL) {
  const seriesIds = new URL(String(input)).searchParams.getAll("facets[series][]");
  return {
    response: {
      data: seriesIds.flatMap((series) => [
        { period: daysAgo(5), series, value: series === "WPULEUS3" ? "91.2" : "412300", units: series === "WPULEUS3" ? "PCT" : "MBBL" },
        { period: daysAgo(12), series, value: series === "WPULEUS3" ? "90.4" : "410100", units: series === "WPULEUS3" ? "PCT" : "MBBL" },
      ]),
    },
  };
}

beforeEach(() => {
  process.env.EIA_API_KEY = SECRET;
  resetEiaTransport();
  resetPublishedPricesCache();
  resetEiaWeeklyCache();
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  resetEiaTransport();
  resetPublishedPricesCache();
  resetEiaWeeklyCache();
  delete process.env.EIA_API_KEY;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("EIA request batching and throttle", () => {
  it("puts every series for a shared route on one URL", () => {
    const url = new URL(
      buildEiaSeriesUrl([EIA_SERIES.BRENT_SPOT, EIA_SERIES.WTI_SPOT], { length: 10, start: "2026-01-01" })
    );
    expect(url.searchParams.getAll("facets[series][]")).toEqual(["RBRTE", "RWTC"]);
    expect(url.searchParams.get("length")).toBe("20");
    expect(url.searchParams.get("start")).toBe("2026-01-01");
  });

  it("keeps the PR 53 User-Agent and Accept headers", async () => {
    const seen: HeadersInit[] = [];
    vi.stubGlobal("fetch", (_input: RequestInfo | URL, init?: RequestInit) => {
      seen.push(init?.headers ?? {});
      return Promise.resolve(new Response(JSON.stringify({ response: { data: [] } }), { status: 200 }));
    });
    await fetchWithRetry("https://api.eia.gov/v2/fake");
    expect(seen[0]).toMatchObject(EIA_REQUEST_HEADERS);
  });

  it("coalesces identical in-flight URLs into one HTTP call", async () => {
    let calls = 0;
    vi.stubGlobal("fetch", () => {
      calls += 1;
      return new Promise((resolve) => {
        setTimeout(() => resolve(new Response(JSON.stringify({ ok: true }), { status: 200 })), 30);
      });
    });
    const [a, b] = await Promise.all([
      fetchWithRetry("https://api.eia.gov/v2/same"),
      fetchWithRetry("https://api.eia.gov/v2/same"),
    ]);
    expect(calls).toBe(1);
    expect(a).toEqual({ ok: true });
    expect(b).toEqual({ ok: true });
  });

  it("loads the weekly tape with one request per EIA route", async () => {
    const urls: string[] = [];
    vi.stubGlobal("fetch", (input: RequestInfo | URL) => {
      urls.push(String(input));
      return Promise.resolve(new Response(JSON.stringify(weeklyBody(input)), { status: 200 }));
    });
    const feed = await getEiaWeekly();
    expect(feed?.report.lines.length).toBeGreaterThan(0);
    expect(urls).toHaveLength(4);
    const stock = urls.find((url) => url.includes("/petroleum/stoc/wstk/"));
    expect(stock).toBeTruthy();
    expect(new URL(stock!).searchParams.getAll("facets[series][]")).toEqual([
      "WCESTUS1",
      "WCSSTUS1",
      "W_EPC0_SAX_YCUOK_MBBL",
      "WGTSTUS1",
      "WDISTUS1",
    ]);
  });

  it("stops calling EIA after a 429 and keeps the last weekly print", async () => {
    vi.stubGlobal("fetch", (input: RequestInfo | URL) => {
      return Promise.resolve(new Response(JSON.stringify(weeklyBody(input)), { status: 200 }));
    });
    const first = await getEiaWeekly();
    const stocks = first?.report.lines.find((line) => line.seriesId === "WCESTUS1")?.millionBarrels;
    expireEiaWeeklyCache();

    let calls = 0;
    vi.stubGlobal("fetch", () => {
      calls += 1;
      return Promise.resolve(
        new Response(JSON.stringify({ error: { code: "OVER_RATE_LIMIT", message: "You have exceeded your rate limit." } }), {
          status: 429,
          statusText: "Too Many Requests",
          headers: { "Retry-After": "60" },
        })
      );
    });
    const limited = await getEiaWeekly();
    expect(limited?.report.lines.find((line) => line.seriesId === "WCESTUS1")?.millionBarrels).toBe(stocks);
    await vi.waitFor(() => expect(calls).toBeGreaterThan(0));
    await new Promise((resolve) => setTimeout(resolve, 30));
    const afterLimit = calls;

    const again = await getEiaWeekly();
    expect(again?.report.lines.find((line) => line.seriesId === "WCESTUS1")?.millionBarrels).toBe(stocks);
    expect(calls).toBe(afterLimit);
  });

  it("does not invent a spot price when EIA answers 429", async () => {
    vi.stubGlobal("fetch", () =>
      Promise.resolve(
        new Response(JSON.stringify({ error: { code: "OVER_RATE_LIMIT" } }), {
          status: 429,
          statusText: "Too Many Requests",
        })
      )
    );
    const feed = await getPublishedPrices();
    expect(feed.eia).toBe(false);
    // No invented overlay: the Brent row is exactly the stored row, unchanged.
    expect(feed.prices.find((price) => price.ticker === "BRN")).toEqual(
      marketPrices.find((price) => price.ticker === "BRN")
    );
  });
});
