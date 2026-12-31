import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { marketPrices } from "@/lib/data";
import { getMarketSnapshot } from "@/lib/market-snapshot";
import { buildSteoFeed, readSteoSnapshot } from "@/lib/steo";
import { buildWidgetDesk } from "@/lib/widget-desk";
import { WIDGET_DELAYED_NOTICE, WIDGET_URL } from "@/lib/widget-meta";
import type { PublishedPrices } from "@/lib/published-prices";

const snapshot = getMarketSnapshot();

function board(overrides: Partial<PublishedPrices> = {}): PublishedPrices {
  return {
    prices: marketPrices,
    eia: true,
    manualUpdated: marketPrices[0]?.last_updated ?? "",
    eiaUpdated: "2026-12-22T00:00:00Z",
    brentWtiHistory: [],
    henryHubHistory: [],
    ...overrides,
  };
}

describe("buildWidgetDesk", () => {
  it("reads delayed published marks and snapshot prints without inventing figures", () => {
    const steoSnap = readSteoSnapshot();
    expect(steoSnap).not.toBeNull();
    const steo = buildSteoFeed(steoSnap!.series, "2026-12", steoSnap!.fetchedAt, steoSnap!.lastHistoricalMonth);
    const desk = buildWidgetDesk({
      prices: board(),
      weekly: null,
      snapshot,
      steo: steo
        ? { ...steo, releaseDate: steoSnap!.releaseDate, nextReleaseDate: steoSnap!.nextReleaseDate }
        : null,
    });

    const brent = marketPrices.find((price) => price.ticker === "BRN");
    const wti = marketPrices.find((price) => price.ticker === "WTI");
    expect(desk.brent.value).toBe(brent?.price.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
    expect(desk.wti.value).toBe(wti?.price.toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 }));
    const sameDay = Boolean(brent && wti && brent.last_updated.slice(0, 10) === wti.last_updated.slice(0, 10));
    expect(desk.spread.value).toBe(
      sameDay && brent && wti
        ? (Math.round((brent.price - wti.price) * 100) / 100).toLocaleString("en-GB", { minimumFractionDigits: 2, maximumFractionDigits: 2 })
        : null
    );
    expect(desk.crudeStocks.value).toBe(snapshot.eia.rows[0]?.millionBarrels.toFixed(1));
    expect(desk.wtiManagedMoney.value).toBe(snapshot.cftc.rows[0]?.net.toLocaleString("en-GB"));
    expect(desk.steoBalance.value).toBeTruthy();
    expect(desk.steoBalance.asOf).toBeTruthy();
    expect(desk.delayedNotice).toBe(WIDGET_DELAYED_NOTICE);
    expect(desk.delayedNotice.toLowerCase()).toContain("delayed public data");
    expect(desk.brent.change).toMatch(/%$/);
    expect(desk.wti.change).toMatch(/%$/);
    expect(desk.henryHub.change == null || /%$/.test(desk.henryHub.change)).toBe(true);
    expect(desk.brent.asOf).toBeTruthy();
    expect(desk.crudeStocks.asOf).toBeTruthy();
    expect(desk.wtiManagedMoney.asOf).toBeTruthy();
  });

  it("withholds the Brent–WTI spread when the two spots do not share a trade date", () => {
    const prices = marketPrices.map((price) =>
      price.ticker === "WTI" ? { ...price, last_updated: "2026-12-21T00:00:00Z" } : price
    );
    const desk = buildWidgetDesk({
      prices: board({ prices }),
      weekly: null,
      snapshot,
      steo: null,
    });
    expect(desk.spread.value).toBeNull();
    expect(desk.henryHub.value).toBeNull();
    expect(desk.steoBalance.value).toBeNull();
  });
});

describe("widget PWA files", () => {
  it("publishes a standalone widget manifest with start_url /widget", () => {
    const manifest = JSON.parse(readFileSync(path.resolve(__dirname, "../../public/widget.webmanifest"), "utf8")) as {
      start_url: string;
      display: string;
      theme_color: string;
      icons: { src: string; sizes: string }[];
    };
    expect(manifest.start_url).toBe("/widget");
    expect(manifest.display).toBe("standalone");
    expect(manifest.theme_color).toBe("#090b0e");
    expect(manifest.icons.some((icon) => icon.sizes === "512x512")).toBe(true);
    expect(WIDGET_URL).toBe("https://www.thecrudeoracle.com/widget");
  });

  it("keeps the site-wide manifest start_url on the homepage", () => {
    const manifest = JSON.parse(readFileSync(path.resolve(__dirname, "../../public/manifest.json"), "utf8")) as {
      start_url: string;
    };
    expect(manifest.start_url).toBe("/");
  });
});
