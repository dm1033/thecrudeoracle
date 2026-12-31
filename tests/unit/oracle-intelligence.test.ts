import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import path from "node:path";
import { MONITOR_MODULES, headlineNote, headlines, monitorLastData, num, parseMonitorFeed, newsTerms, newsTermStatuses, newsTimeline } from "@/lib/oracle-intelligence";
import { visitorModuleReason } from "@/components/PublicDataMonitor";

const ok = (values: Record<string, unknown>, extra: Record<string, unknown> = {}) => ({
  status: "ok",
  as_of: "2026-11-10",
  fetched_utc: "2026-11-11T22:00:00Z",
  source_name: "Source",
  source_url: "https://example.org/",
  values,
  ...extra,
});

describe("parseMonitorFeed", () => {
  it("reads every module as not loaded when the file is missing or malformed", () => {
    for (const raw of [null, [], "x", {}, { modules: [] }, { modules: { prices: 5 } }]) {
      const feed = parseMonitorFeed(raw);
      for (const name of MONITOR_MODULES) expect(feed[name].status).toBe("not_loaded");
      expect(monitorLastData(feed)).toBeNull();
    }
  });

  it("keeps the stated reason for a module that has not loaded", () => {
    const feed = parseMonitorFeed({ modules: { macro: { status: "not_loaded", reason: "the FRED_API_KEY repository secret is not set" } } });
    expect(feed.macro).toEqual({ status: "not_loaded", reason: "the FRED_API_KEY repository secret is not set" });
  });

  it("reads a headline note and leaves the stored reason unchanged", () => {
    const feed = parseMonitorFeed({
      modules: { news: ok({ headlines: [], headlines_note: "  Headlines were not available on the last fetch.  " }) },
    });
    expect(feed.news.status).toBe("ok");
    if (feed.news.status === "ok") expect(headlineNote(feed.news.values)).toBe("Headlines were not available on the last fetch.");
    expect(visitorModuleReason("the AGSI_API_KEY repository secret is not set")).toBe(
      "EU gas storage (GIE AGSI+) is currently unavailable.",
    );
    expect(visitorModuleReason("EU gas storage is unavailable")).toBe("EU gas storage is unavailable");
  });

  it("rejects an ok module with no data date, no values or no source", () => {
    const feed = parseMonitorFeed({
      modules: {
        prices: ok({}, { as_of: "soon" }),
        inventories: ok({}, { values: null }),
        positioning: ok({}, { source_name: 7 }),
        macro: ok({ a: 1 }),
      },
    });
    expect(feed.prices.status).toBe("not_loaded");
    expect(feed.inventories.status).toBe("not_loaded");
    expect(feed.positioning.status).toBe("not_loaded");
    expect(feed.macro.status).toBe("ok");
  });

  it("drops a source link that is not https", () => {
    const feed = parseMonitorFeed({ modules: { news: ok({}, { source_url: "javascript:alert(1)" }) } });
    expect(feed.news.status === "ok" && feed.news.sourceUrl).toBeNull();
  });

  it("reports the newest data date across loaded modules", () => {
    const feed = parseMonitorFeed({ modules: { prices: ok({}), news: ok({}, { as_of: "2026-11-11T12:00:00Z" }) } });
    expect(monitorLastData(feed)).toBe("2026-11-11T12:00:00.000Z");
  });
});

describe("value readers", () => {
  it("num returns only finite numbers, at any depth", () => {
    const values = { a: 1.5, b: "2", c: null, d: { e: -3, f: Number.NaN }, g: 0 };
    expect(num(values, "a")).toBe(1.5);
    expect(num(values, "g")).toBe(0);
    expect(num(values, "d.e")).toBe(-3);
    for (const path of ["b", "c", "d.f", "d.x", "x.y", "a.b"]) expect(num(values, path)).toBeNull();
  });

  it("headlines keeps only complete https items", () => {
    const list = headlines({
      headlines: [
        { title: "Kept", domain: "a.example", url: "https://a.example/1", seen_utc: "2026-11-11T10:00:00Z" },
        { title: "http", domain: "b.example", url: "http://b.example/1", seen_utc: "2026-11-11T10:00:00Z" },
        { title: "script", domain: "c.example", url: "javascript:alert(1)", seen_utc: "2026-11-11T10:00:00Z" },
        { title: "  ", domain: "d.example", url: "https://d.example/1", seen_utc: "2026-11-11T10:00:00Z" },
        { title: "no date", domain: "e.example", url: "https://e.example/1" },
        null,
      ],
    });
    expect(list.map((item) => item.title)).toEqual(["Kept"]);
    expect(headlines({ headlines: "nope" })).toEqual([]);
  });
});

describe("public/data/oracle_intelligence.json", () => {
  const file = JSON.parse(readFileSync(path.resolve(__dirname, "../../public/data/oracle_intelligence.json"), "utf-8"));

  it("has every module, each either loaded with a data date or not loaded with a reason", () => {
    const feed = parseMonitorFeed(file);
    for (const name of MONITOR_MODULES) {
      const stated = file.modules?.[name]?.status;
      expect(["ok", "not_loaded"], name).toContain(stated);
      expect(feed[name].status, `${name} must survive the parser as written`).toBe(stated);
    }
  });

  it("names no broker and carries no trading-signal wording", () => {
    const text = JSON.stringify(file).toLowerCase();
    for (const banned of ["interactive brokers", "pepperstone", "ic markets", "ninjatrader", "fp markets", "plus500", "avatrade", "tradestation", "bullish", "bearish", "squeeze", "golden cross", "resistance"]) {
      expect(text, banned).not.toContain(banned);
    }
  });
});

describe("news coverage helpers", () => {
  it("reads the timeline oldest first and drops malformed points", () => {
    expect(
      newsTimeline({
        timeline: [
          { t: "2026-11-12T06:00:00Z", share_pct: 0.05 },
          { t: "2026-11-12T03:00:00Z", share_pct: 0.04 },
          { t: "not a date", share_pct: 0.1 },
          { t: "2026-11-12T09:00:00Z", share_pct: -1 },
          { t: "2026-11-12T12:00:00Z", share_pct: "0.2" },
          "junk",
        ],
      })
    ).toEqual([
      { t: "2026-11-12T03:00:00Z", sharePct: 0.04 },
      { t: "2026-11-12T06:00:00Z", sharePct: 0.05 },
    ]);
    expect(newsTimeline({})).toEqual([]);
  });

  it("reads per-term coverage only when every figure is present", () => {
    expect(
      newsTerms({
        terms: [
          { term: " Strait of Hormuz ", share_last_24h_pct: 0.03, share_7d_average_pct: 0.04, share_last_24h_vs_7d_average: 0.75, as_of: "2026-11-12T07:00:00Z", fetched_utc: "2026-11-14T10:00:00Z" },
          { term: "Red Sea tanker", share_last_24h_pct: 0.03, share_7d_average_pct: 0.04, share_last_24h_vs_7d_average: 0.75 },
          { term: "Suez Canal", share_last_24h_pct: 0.01, share_7d_average_pct: 0, share_last_24h_vs_7d_average: 1 },
          { term: "OPEC quota", share_last_24h_pct: 0.01 },
          { term: "", share_last_24h_pct: 0.01, share_7d_average_pct: 0.01, share_last_24h_vs_7d_average: 1 },
        ],
      })
    ).toEqual([
      { term: "Strait of Hormuz", last24hPct: 0.03, weekAveragePct: 0.04, ratio: 0.75, asOf: "2026-11-12T07:00:00Z", fetchedUtc: "2026-11-14T10:00:00Z" },
    ]);
    expect(newsTerms({ terms: "x" })).toEqual([]);
  });

  it("keeps a search term that has no figure, and does not invent one", () => {
    expect(
      newsTermStatuses({
        search_terms: ["Strait of Hormuz", "Suez Canal"],
        terms_without_figures: [{ term: "Suez Canal", reason: "api.gdeltproject.org answered HTTP 429" }],
        terms: [
          {
            term: "Strait of Hormuz",
            share_last_24h_pct: 0.03,
            share_7d_average_pct: 0.04,
            share_last_24h_vs_7d_average: 0.75,
            as_of: "2026-11-12T07:00:00Z",
            fetched_utc: "2026-11-14T10:00:00Z",
          },
        ],
      })
    ).toEqual([
      {
        term: "Strait of Hormuz",
        figures: {
          term: "Strait of Hormuz",
          last24hPct: 0.03,
          weekAveragePct: 0.04,
          ratio: 0.75,
          asOf: "2026-11-12T07:00:00Z",
          fetchedUtc: "2026-11-14T10:00:00Z",
        },
        missingReason: null,
      },
      { term: "Suez Canal", figures: null, missingReason: "api.gdeltproject.org answered HTTP 429" },
    ]);
  });
});
