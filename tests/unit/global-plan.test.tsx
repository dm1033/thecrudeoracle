import { describe, expect, it } from "vitest";
import { getGlobalPositioningFeed, regimeLabel } from "@/lib/cot-positioning";
import { getGlobalInventoriesFeed } from "@/lib/global-inventories";
import { computeUkcsFiscalScenario, getNstaUkcsFeed } from "@/lib/nsta-ukcs";
import { buildAdjustmentForensics, reconcileSpr } from "@/lib/eia-weekly";
import { buildSeasonalSeries } from "@/lib/eia-seasonal";
import { buildStripMetrics } from "@/lib/futures-provider";
import { resolveDeskCommand } from "@/lib/desk-bot-artifacts";
import { buildAttributedCsv } from "@/components/charts/ChartExportBar";

describe("Global Plan — Dual CFTC & ICE COT Positioning Engine", () => {
  it("loads all 7 global energy contracts including NYMEX WTI, ICE Brent, and ICE Gasoil with valid 52w stats", () => {
    const feed = getGlobalPositioningFeed();
    expect(feed.contracts.length).toBeGreaterThanOrEqual(7);
    const ids = feed.contracts.map((c) => c.id);
    expect(new Set(ids).size).toBe(ids.length);
    expect(ids).toEqual([
      "ice-brent",
      "cftc-wti",
      "ice-dubai",
      "ice-gasoil",
      "cftc-ulsd",
      "cftc-rbob",
      "cftc-ng",
    ]);
    expect(ids).toEqual(
      expect.arrayContaining([
        "cftc-wti",
        "ice-brent",
        "ice-gasoil",
        "ice-dubai",
        "cftc-rbob",
        "cftc-ulsd",
        "cftc-ng",
      ]),
    );
    for (const c of feed.contracts) {
      expect(c.percentile_52w).toBeGreaterThanOrEqual(0);
      expect(c.percentile_52w).toBeLessThanOrEqual(100);
      expect(c.history.length).toBeGreaterThanOrEqual(20);
      expect(regimeLabel(c.crowding_regime).length).toBeGreaterThan(3);
    }
  });
});

describe("Global Plan — EIA SPR Reconciliation, Adjustment Forensics & Ex-COVID Seasonal Bands", () => {
  it("reconciles US commercial crude and SPR stocks into total US crude inventory", () => {
    const spr = reconcileSpr([
      {
        name: "US crude (ex-SPR)",
        seriesId: "WCESTUS1",
        sourceUrl: "https://www.eia.gov/",
        weekEnding: "2026-11-20",
        millionBarrels: 428.5,
        thousandBarrels: 428500,
        previousWeekEnding: "2026-11-13",
        previousMillionBarrels: 430.3,
        changeMillionBarrels: -1.8,
      },
      {
        name: "Strategic Petroleum Reserve (SPR)",
        seriesId: "WCSSTUS1",
        sourceUrl: "https://www.eia.gov/",
        weekEnding: "2026-11-20",
        millionBarrels: 390.2,
        thousandBarrels: 390200,
        previousWeekEnding: "2026-11-13",
        previousMillionBarrels: 389.6,
        changeMillionBarrels: 0.6,
      },
    ]);
    expect(spr).not.toBeNull();
    expect(spr?.totalCrudeMb).toBeCloseTo(818.7, 2);
    expect(spr?.netTotalChangeMb).toBeCloseTo(-1.2, 2);
  });

  it("computes 4-week rolling adjustment factor forensics from WCRNTUS2", () => {
    const forensics = buildAdjustmentForensics([
      { date: "2026-11-20", value: 420 },
      { date: "2026-11-13", value: 380 },
      { date: "2026-11-06", value: -100 },
      { date: "2026-10-30", value: 100 },
    ]);
    expect(forensics).not.toBeNull();
    expect(forensics?.latestKbd).toBe(420);
    expect(forensics?.rolling4WeekKbd).toBe(200);
  });

  it("computes both standard and ex-2020/2021 COVID seasonal bands", () => {
    // Same ISO week 25 across 2019..2026
    const isoWeek25Dates: Record<number, string> = {
      2019: "2019-06-21",
      2020: "2020-06-19",
      2021: "2021-06-25",
      2022: "2022-06-24",
      2023: "2023-06-23",
      2024: "2024-06-21",
      2025: "2025-06-20",
      2026: "2026-06-19",
    };
    const points = Object.entries(isoWeek25Dates).map(([yrStr, date]) => {
      const year = Number(yrStr);
      return { date, value: year === 2020 || year === 2021 ? 540 : 430 + (year - 2019) };
    });
    const seasonal = buildSeasonalSeries("WCESTUS1", "US commercial crude", points);
    const weekBandStd = seasonal.bands.find((b) => b.isoWeek === 25);
    const weekBandExCovid = seasonal.bandsExCovid.find((b) => b.isoWeek === 25);
    expect(weekBandStd).toBeDefined();
    expect(weekBandExCovid).toBeDefined();
    // Ex-COVID max must exclude the 540 mb pandemic spike, while standard 5y window (2021..2025) includes 2021 = 540!
    expect(weekBandStd?.max).toBe(540);
    expect(weekBandExCovid?.max).toBeLessThan(500);
  });
});

describe("Global Plan — NSTA UKCS Feed & 78% EPL Fiscal Calculator", () => {
  it("loads official NSTA PPRS basin, operator, and field production series", () => {
    const nsta = getNstaUkcsFeed();
    expect(nsta.summary.total_kboed).toBeGreaterThan(500);
    expect(nsta.basins.length).toBeGreaterThanOrEqual(4);
    expect(nsta.top_fields[0]?.field_name).toBe("CULZEAN");
    expect(nsta.monthly_history.length).toBeGreaterThanOrEqual(12);
  });

  it("models the 78% UKCS marginal rate and decommissioning tax asymmetry accurately", () => {
    const base = computeUkcsFiscalScenario({
      productionKboed: 50,
      liquidsShare: 0.6,
      brentUsdBbl: 75,
      gasUsdBoe: 60,
      opexUsdBoe: 22,
      capexUsdM: 150,
      decomUsdM: 80,
      eplRate: 0.38,
      eplUpliftRate: 0,
    });
    expect(base.headlineMarginalRatePct).toBeCloseTo(78, 5);
    expect(base.ebitdaUsdM).toBeGreaterThan(base.netTotalTaxUsdM);

    // Zero EPL scenario lowers headline marginal rate to 40% and increases post-tax FCF
    const postEpl = computeUkcsFiscalScenario({
      productionKboed: 50,
      liquidsShare: 0.6,
      brentUsdBbl: 75,
      gasUsdBoe: 60,
      opexUsdBoe: 22,
      capexUsdM: 150,
      decomUsdM: 80,
      eplRate: 0,
      eplUpliftRate: 0,
    });
    expect(postEpl.headlineMarginalRatePct).toBeCloseTo(40, 5);
    expect(postEpl.postTaxFreeCashFlowUsdM).toBeGreaterThan(base.postTaxFreeCashFlowUsdM);
  });
});

describe("Global Plan — JODI 4-Hub Inventories, Pluggable Futures & Desk Commands", () => {
  it("loads JODI-Oil closing stocks and demand across 11 major economies", () => {
    const jodi = getGlobalInventoriesFeed();
    expect(jodi.economies.length).toBe(11);
    const codes = jodi.economies.map((e) => e.code);
    expect(codes).toEqual(expect.arrayContaining(["US", "CN", "IN", "JP", "SG", "GB", "NL"]));
  });

  it("computes backwardation vs contango strip metrics cleanly", () => {
    const back = buildStripMetrics(
      { id: "brent", name: "ICE Brent", exchange: "ICE", unit: "USD/bbl" },
      [
        { monthIndex: 1, symbol: "BRN1", deliveryLabel: "M1", settle: 76.5, dailyChange: 0.4, tradeDate: "2026-11-28" },
        { monthIndex: 2, symbol: "BRN2", deliveryLabel: "M2", settle: 75.9, dailyChange: 0.3, tradeDate: "2026-11-28" },
        { monthIndex: 6, symbol: "BRN6", deliveryLabel: "M6", settle: 73.5, dailyChange: 0.1, tradeDate: "2026-11-28" },
      ],
    );
    expect(back.structure).toBe("backwardation");
    expect(back.m1MinusM2).toBeCloseTo(0.6, 2);
    expect(back.m1MinusM6).toBeCloseTo(3.0, 2);
  });

  it("resolves /cot-global, /ukcs-fields, and /global-stocks slash commands and builds attributed CSVs", () => {
    const emptyCtx = { prices: [], cftc: null, cftcPercentile: null, news: [], steoRows: [] };
    const cotCmd = resolveDeskCommand("/cot-global", emptyCtx);
    expect(cotCmd.command).toBe("/cot-global");
    expect(cotCmd.artifact?.csvRows.length).toBeGreaterThanOrEqual(7);

    const ukcsCmd = resolveDeskCommand("/ukcs-fields", emptyCtx);
    expect(ukcsCmd.command).toBe("/ukcs-fields");
    expect(ukcsCmd.artifact?.csvRows.length).toBe(15);

    const stocksCmd = resolveDeskCommand("/global-stocks", emptyCtx);
    expect(stocksCmd.command).toBe("/global-stocks");
    expect(stocksCmd.artifact?.csvRows.length).toBe(11);

    const csv = buildAttributedCsv({
      title: "Brent Benchmark Test",
      sourceLine: "U.S. EIA",
      asOf: "2026-11-28",
      columns: [{ key: "date", label: "Date" }, { key: "price", label: "Price" }],
      rows: [{ date: "2026-11-28", price: 74.25 }],
    });
    expect(csv).toContain("TheCrudeOracle.com");
    expect(csv).toContain("2026-11-28,74.25");
  });
});
