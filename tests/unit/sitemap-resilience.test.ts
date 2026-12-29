import { afterEach, describe, expect, it } from "vitest";
import sitemap, { sitemapEntries } from "@/app/sitemap";
import {
  listDailyNoteDatesForSitemap,
  resetDailyFeedCache,
  setLastSitemapNoteDates,
} from "@/lib/daily-feed";
import { SITE } from "@/lib/site";

afterEach(() => {
  resetDailyFeedCache();
  delete process.env.EIA_API_KEY;
  delete process.env.EIA_API;
});

describe("sitemap archive resilience", () => {
  it("keeps last-known note dates when a later read returns none", async () => {
    setLastSitemapNoteDates(["2026-12-22", "2026-12-21"]);
    process.env.EIA_API_KEY = "test-key-not-used";
    const dates = await listDailyNoteDatesForSitemap();
    expect(dates).toEqual(["2026-12-22", "2026-12-21"]);
    const entries = sitemapEntries(dates);
    expect(entries.some((entry) => entry.url === `${SITE.url}/daily/2026-12-22`)).toBe(true);
    expect(entries.some((entry) => entry.url === `${SITE.url}/daily/2026-12-21`)).toBe(true);
  });

  it("throws rather than publishing an archive-less sitemap when a key is set and no last-known list exists", async () => {
    process.env.EIA_API_KEY = "test-key-not-used";
    await expect(listDailyNoteDatesForSitemap()).rejects.toThrow(/archive dates unavailable/);
  });

  it("still builds a sitemap without archives when no EIA key is configured", async () => {
    delete process.env.EIA_API_KEY;
    delete process.env.EIA_API;
    const entries = await sitemap();
    expect(entries.some((entry) => entry.url === `${SITE.url}/daily`)).toBe(true);
    expect(entries.filter((entry) => /\/daily\/\d{4}-\d{2}-\d{2}$/.test(entry.url))).toEqual([]);
  });

  it("drops unpublished or invalid archive dates", () => {
    const entries = sitemapEntries(["2026-07-14", "not-a-date", "2026-02-31"]);
    expect(entries.some((entry) => entry.url === `${SITE.url}/daily/2026-07-14`)).toBe(true);
    expect(entries.some((entry) => entry.url.includes("not-a-date"))).toBe(false);
    expect(entries.some((entry) => entry.url.includes("2026-02-31"))).toBe(false);
  });
});
