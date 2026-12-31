import { afterEach, describe, expect, it } from "vitest";
import sitemap, { sitemapEntries } from "@/app/sitemap";
import {
  listDailyNoteDatesForSitemap,
  resetDailyFeedCache,
  setLastSitemapNoteDates,
} from "@/lib/daily-feed";
import { storedDailyNoteDates } from "@/lib/stored-daily-notes";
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

  it("falls back to stored archive dates when a key is set and the live read returns none", async () => {
    process.env.EIA_API_KEY = "test-key-not-used";
    const dates = await listDailyNoteDatesForSitemap();
    expect(dates.length).toBeGreaterThan(0);
    const entries = sitemapEntries(dates);
    expect(entries.some((entry) => entry.url === `${SITE.url}/daily/${dates[0]}`)).toBe(true);
  });

  it("still builds a sitemap from stored archive dates when no EIA key is configured", async () => {
    delete process.env.EIA_API_KEY;
    delete process.env.EIA_API;
    const entries = await sitemap();
    expect(entries.some((entry) => entry.url === `${SITE.url}/daily`)).toBe(true);
    expect(entries.filter((entry) => /\/daily\/\d{4}-\d{2}-\d{2}$/.test(entry.url)).length).toBeGreaterThan(0);
  });

  it("keeps the live indexable archive window and drops noindex dates", async () => {
    const now = new Date("2026-12-31T12:00:00Z");
    const stored = storedDailyNoteDates(now);
    expect(stored).toContain("2025-11-04");
    expect(stored).toContain("2026-12-11");
    expect(stored).not.toContain("2024-11-15");
    expect(stored).not.toContain("2025-09-26");
    process.env.EIA_API_KEY = "test-key-not-used";
    const dates = await listDailyNoteDatesForSitemap();
    expect(dates).toContain("2025-11-04");
    expect(dates).toContain("2026-12-11");
    expect(dates).not.toContain("2024-11-15");
    expect(dates).not.toContain("2025-09-26");
    const entries = sitemapEntries(dates);
    expect(entries.some((entry) => entry.url === `${SITE.url}/daily/2025-11-04`)).toBe(true);
    expect(entries.some((entry) => entry.url === `${SITE.url}/daily/2026-12-11`)).toBe(true);
    expect(entries.some((entry) => entry.url === `${SITE.url}/daily/2024-11-15`)).toBe(false);
    expect(entries.some((entry) => entry.url === `${SITE.url}/daily/2025-09-26`)).toBe(false);
  });

  it("drops unpublished or invalid archive dates", () => {
    const entries = sitemapEntries(["2026-07-14", "not-a-date", "2026-02-31"]);
    expect(entries.some((entry) => entry.url === `${SITE.url}/daily/2026-07-14`)).toBe(true);
    expect(entries.some((entry) => entry.url.includes("not-a-date"))).toBe(false);
    expect(entries.some((entry) => entry.url.includes("2026-02-31"))).toBe(false);
  });
});
