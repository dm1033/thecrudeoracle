import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { briefingHeadlineDate } from "@/lib/briefing-date";
import { compactSeasonalSuite, tailPoints, trimSpotHistory } from "@/lib/chart-payload";
import {
  EIA_PREVIEW_META_DESCRIPTION,
  META_DESCRIPTION_MAX,
  METHODOLOGY_META_DESCRIPTION,
  RESEARCH_META_DESCRIPTIONS,
  clipMetaDescription,
  dailyArchiveDescription,
} from "@/lib/meta-copy";
import { MODULE_LANDINGS } from "@/lib/module-landings";
import { EIA_SPOT_STALE_AFTER_HOURS } from "@/lib/price-stamp";
import type { DailyNote } from "@/lib/daily-note";
import type { SeasonalSuite } from "@/lib/eia-seasonal";
import type { SpotHistory } from "@/lib/historical-series";

const note: DailyNote = {
  date: "2026-12-15",
  brent: {
    name: "Brent",
    seriesId: "RBRTE",
    unit: "USD/bbl",
    window: {
      latest: { date: "2026-12-15", value: 83.33 },
      day: { absolute: null, percent: null, versusDate: null, versusValue: null },
      week: { absolute: null, percent: null, versusDate: null, versusValue: null },
      month: { absolute: null, percent: null, versusDate: null, versusValue: null },
      lastFive: [{ date: "2026-12-15", value: 83.33 }],
    },
  },
  wti: {
    name: "WTI",
    seriesId: "RWTC",
    unit: "USD/bbl",
    window: {
      latest: { date: "2026-12-15", value: 77.73 },
      day: { absolute: null, percent: null, versusDate: null, versusValue: null },
      week: { absolute: null, percent: null, versusDate: null, versusValue: null },
      month: { absolute: null, percent: null, versusDate: null, versusValue: null },
      lastFive: [{ date: "2026-12-15", value: 77.73 }],
    },
  },
  henryHub: null,
  spread: { date: "2026-12-15", brent: 83.33, wti: 77.73, value: 5.6 },
  summary: [],
};

describe("23 Dec 2026 audit copy and payload helpers", () => {
  it("keeps shortened research, methodology and EIA preview descriptions within 160 characters", () => {
    for (const [id, description] of Object.entries(RESEARCH_META_DESCRIPTIONS)) {
      expect(description.length, id).toBeLessThanOrEqual(META_DESCRIPTION_MAX);
    }
    expect(Object.keys(RESEARCH_META_DESCRIPTIONS)).toHaveLength(9);
    expect(METHODOLOGY_META_DESCRIPTION.length).toBeLessThanOrEqual(META_DESCRIPTION_MAX);
    expect(EIA_PREVIEW_META_DESCRIPTION.length).toBeLessThanOrEqual(META_DESCRIPTION_MAX);
    expect(clipMetaDescription("a".repeat(200)).length).toBeLessThanOrEqual(META_DESCRIPTION_MAX);
  });

  it("writes a unique daily archive description from that date's EIA prints", () => {
    const withPrints = dailyArchiveDescription("2026-12-15", note);
    expect(withPrints).toContain("15 Dec 2026");
    expect(withPrints).toContain("83.33");
    expect(withPrints).toContain("77.73");
    expect(withPrints.length).toBeLessThanOrEqual(META_DESCRIPTION_MAX);
    const empty = dailyArchiveDescription("2026-12-20", null);
    expect(empty).toContain("No EIA print");
    expect(empty).toContain("20 Dec 2026");
    expect(empty).not.toContain("83.33");
    expect(empty.length).toBeLessThanOrEqual(META_DESCRIPTION_MAX);
  });

  it("formats the briefing headline date without an ISO timestamp", () => {
    expect(briefingHeadlineDate("2026-12-15T00:00:00Z")).toBe("15 Dec 2026");
    expect(briefingHeadlineDate("2026-12-15")).toBe("15 Dec 2026");
  });

  it("drops Live from the delayed EIA module titles", () => {
    expect(MODULE_LANDINGS.spread.title).not.toMatch(/\bLive\b/);
    expect(MODULE_LANDINGS.eia.title).not.toMatch(/\bLive\b/);
    expect(MODULE_LANDINGS.spread.title).toContain("EIA Daily Spot");
    expect(MODULE_LANDINGS.eia.title).toContain("WPSR");
  });

  it("uses the same EIA spot stale window on both public-data-monitor price cards", () => {
    const monitor = readFileSync(resolve(process.cwd(), "src/components/PublicDataMonitor.tsx"), "utf8");
    const priceCards = monitor.match(/staleAfterHours=\{EIA_SPOT_STALE_AFTER_HOURS\}/g) ?? [];
    expect(priceCards.length).toBeGreaterThanOrEqual(2);
    expect(monitor).toMatch(/id="pdm-trend"[\s\S]*?staleAfterHours=\{EIA_SPOT_STALE_AFTER_HOURS\}/);
    expect(EIA_SPOT_STALE_AFTER_HOURS).toBe(240);
  });

  it("trims dashboard chart history to about one year and keeps seasonal headline points", () => {
    const points = Array.from({ length: 400 }, (_, i) => ({
      date: `2025-01-${String((i % 28) + 1).padStart(2, "0")}`,
      value: i,
    }));
    expect(tailPoints(points, 260)).toHaveLength(260);
    const history: SpotHistory = {
      brent: points.map((point, i) => ({ date: `2024-01-01`, value: i })),
      wti: [],
      henryHub: [],
      spread: [],
      fetchedAt: "2026-12-23T00:00:00Z",
    };
    history.brent = Array.from({ length: 800 }, (_, i) => {
      const date = new Date(Date.UTC(2024, 0, 1 + i)).toISOString().slice(0, 10);
      return { date, value: 70 + (i % 5) };
    });
    const trimmed = trimSpotHistory(history);
    expect(trimmed?.brent.length).toBeLessThan(history.brent.length);
    expect(trimmed?.brent.at(-1)?.date).toBe(history.brent.at(-1)?.date);

    const suite = {
      fetchedAt: "2026-12-23T00:00:00Z",
      series: [
        {
          id: "crude",
          name: "US commercial crude",
          unit: "million barrels",
          points: Array.from({ length: 40 }, (_, i) => ({
            date: `2026-01-${String((i % 28) + 1).padStart(2, "0")}`,
            value: 400 + i,
            change: 0.1,
          })),
          bands: [],
          bandsExCovid: [],
        },
      ],
    } as unknown as SeasonalSuite;
    const compact = compactSeasonalSuite(suite);
    expect(compact?.series[0]?.points).toHaveLength(16);
    expect(compact?.series[0]?.points.at(-1)?.value).toBe(439);
  });

  it("routes BRIEFING to the daily briefing and keeps a separate Subscribe CTA", () => {
    const chrome = readFileSync(resolve(process.cwd(), "src/components/shell/TerminalChrome.tsx"), "utf8");
    expect(chrome).toContain('href="/daily-briefing"');
    expect(chrome).toContain("BRIEFING");
    expect(chrome).toContain("SUBSCRIBE");
    expect(chrome).toMatch(/href="\/daily-briefing"[\s\S]{0,220}>\s*BRIEFING/);
    expect(chrome).toMatch(/href="\/subscribe"[\s\S]{0,220}>\s*SUBSCRIBE/);
    expect(chrome).toContain('{ label: "Briefing", href: "/daily-briefing" }');
    expect(chrome).toContain('{ label: "Subscribe", href: "/subscribe" }');
  });

  it("labels GIE AGSI+ as currently unavailable in llms.txt", () => {
    const llms = readFileSync(resolve(process.cwd(), "public/llms.txt"), "utf8");
    expect(llms).toMatch(/GIE AGSI\+ EU gas storage is a supported public feed, but it is currently unavailable until a free GIE API key/);
  });
});
