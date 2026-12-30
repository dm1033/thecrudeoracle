import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { GET } from "@/app/feed.xml/route";
import {
  buildRssDocument,
  buildRssPayload,
  EDITOR_LINE,
  renderRss,
  resetRssCache,
  RSS_CACHE_CONTROL,
  RSS_DELAYED_LINE,
  RSS_EMPTY_CACHE_CONTROL,
  RSS_NOTE_LIMIT,
  rssItemsForNotes,
  setLastRssItems,
  type RssItem,
} from "@/lib/rss";
import { FEED_URL } from "@/lib/seo";
import { SITE } from "@/lib/site";

const history = {
  brent: [
    { date: "2026-07-13", value: 79 },
    { date: "2026-07-14", value: 80 },
  ],
  wti: [
    { date: "2026-07-13", value: 75 },
    { date: "2026-07-14", value: 76 },
  ],
  henryHub: null,
};

afterEach(() => {
  resetRssCache();
  delete process.env.EIA_API_KEY;
  delete process.env.EIA_API;
});

describe("rss", () => {
  it("includes a daily note built from the prints it was given", () => {
    const items = rssItemsForNotes(history);
    expect(items.map((item) => item.link)).toEqual([
      `${SITE.url}/daily/2026-07-14`,
      `${SITE.url}/daily/2026-07-13`,
    ]);
    expect(items[0]?.description).toContain("EIA RBRTE");
    expect(items[0]?.description).toContain("80.00");
    expect(items[0]?.description).toContain("not investment advice");
    expect(items[0]?.description).toContain(RSS_DELAYED_LINE);
    expect(items[0]?.guid).toBe(`${SITE.url}/daily/2026-07-14`);
    expect(items[0]?.pubDate).toEqual(new Date("2026-07-14T00:00:00Z"));
    expect(items[0]?.description.toLowerCase()).not.toMatch(/\blive\b/);
  });

  it("caps the feed at the latest daily notes", () => {
    const brent = Array.from({ length: 40 }, (_, index) => {
      const date = new Date(Date.UTC(2026, 5, 1 + index)).toISOString().slice(0, 10);
      return { date, value: 80 + index };
    });
    const wti = brent.map((point) => ({ date: point.date, value: point.value - 4 }));
    const items = rssItemsForNotes({ brent, wti, henryHub: null });
    expect(items).toHaveLength(RSS_NOTE_LIMIT);
    expect(items[0]?.link).toBe(`${SITE.url}/daily/${brent[brent.length - 1]?.date}`);
  });

  it("escapes text and names the editor line exactly", () => {
    const item: RssItem = {
      title: "Tom & Jerry <desk>",
      link: `${SITE.url}/daily/2026-07-14`,
      guid: `${SITE.url}/daily/2026-07-14`,
      pubDate: new Date("2026-07-14T00:00:00Z"),
      description: `5 > 4 & "quoted"`,
      category: "Daily note",
    };
    const xml = renderRss([item]);
    expect(xml).toContain("Tom &amp; Jerry &lt;desk&gt;");
    expect(xml).toContain("5 &gt; 4 &amp; &quot;quoted&quot;");
    expect(xml).not.toContain("<desk>");
    expect(xml).toContain(`(${EDITOR_LINE})`);
    expect(xml).toContain(EDITOR_LINE);
    expect(EDITOR_LINE).toBe("David John Miller CEng");
    expect(xml).toContain(`href="${FEED_URL}"`);
    expect(xml.toLowerCase()).not.toMatch(/\blive\b/);
  });

  it("publishes a valid empty channel when EIA is unset", async () => {
    delete process.env.EIA_API_KEY;
    delete process.env.EIA_API;
    const payload = await buildRssPayload();
    const xml = payload.xml;
    expect(payload.source).toBe("empty-no-key");
    expect(payload.cacheable).toBe(true);
    expect(xml.startsWith("<?xml")).toBe(true);
    expect(xml).toContain("<rss version=\"2.0\"");
    expect(xml).toContain("David John Miller CEng");
    expect(xml).toContain("not financial advice");
    expect(xml.toLowerCase()).not.toMatch(/\blive\b/);
    expect(await buildRssDocument()).toBe(xml);
  });

  it("does not cache an empty channel when a keyed daily-history read fails", async () => {
    process.env.EIA_API_KEY = "test-key-not-used";
    const payload = await buildRssPayload(async () => null);
    expect(payload.source).toBe("empty-unavailable");
    expect(payload.cacheable).toBe(false);
    expect(payload.itemCount).toBe(0);
    expect(payload.xml).toContain("<rss version=\"2.0\"");
    expect(payload.xml).not.toContain("<item>");
    expect(payload.xml).not.toContain("<lastBuildDate>");
    expect(payload.xml).toContain("not financial advice");
  });

  it("keeps the previous daily notes when a later history read fails", async () => {
    const previous = rssItemsForNotes(history);
    setLastRssItems(previous);
    process.env.EIA_API_KEY = "test-key-not-used";
    const payload = await buildRssPayload(async () => null);
    expect(payload.source).toBe("previous");
    expect(payload.cacheable).toBe(true);
    expect(payload.itemCount).toBe(previous.length);
    expect(payload.xml).toContain(`${SITE.url}/daily/2026-07-14`);
    expect(payload.xml).toContain("<lastBuildDate>");
  });

  it("retries a failed history read once before giving up", async () => {
    process.env.EIA_API_KEY = "test-key-not-used";
    let calls = 0;
    const payload = await buildRssPayload(async () => {
      calls += 1;
      if (calls === 1) return null;
      return {
        history: { ...history, fetchedAt: "2026-07-14T00:00:00Z" },
        fallback: false,
      };
    });
    expect(calls).toBe(2);
    expect(payload.source).toBe("live");
    expect(payload.itemCount).toBe(2);
    expect(payload.xml).toContain(`${SITE.url}/daily/2026-07-14`);
  });

  it("serves the two-hour cache header when no EIA key is configured", async () => {
    delete process.env.EIA_API_KEY;
    delete process.env.EIA_API;
    const response = await GET();
    expect(response.headers.get("Cache-Control")).toBe(RSS_CACHE_CONTROL);
  });

  it("keeps pages on the two-hour prerender", () => {
    const read = (path: string) => readFileSync(resolve(process.cwd(), path), "utf8");
    for (const path of ["src/app/page.tsx", "src/app/layout.tsx", "src/app/sitemap.ts", "src/app/feed.xml/route.ts"]) {
      const source = read(path);
      expect(source, path).toContain("export const revalidate = 7200");
      expect(source, path).not.toContain("force-dynamic");
    }
    expect(read("src/app/page.tsx")).toContain("Free weekday morning oil brief");
    expect(read("src/app/layout.tsx")).toContain("verification: { google: googleVerification }");
    expect(read("src/app/about/page.tsx")).toContain(">David John Miller CEng<");
    expect(read("src/lib/eia.ts")).toContain("export const DEFAULT_TIMEOUT_MS = 4_000");
    expect(read("src/lib/eia.ts")).toContain("export const DEFAULT_MAX_RETRIES = 0");
    expect(read("src/app/feed.xml/route.ts")).toContain("payload.cacheable ? RSS_CACHE_CONTROL : RSS_EMPTY_CACHE_CONTROL");
    expect(read("src/app/feed.xml/route.ts")).toContain("unstable_noStore");
    expect(RSS_EMPTY_CACHE_CONTROL).toContain("s-maxage=60");
  });
});
