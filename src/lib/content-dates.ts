import marketPrices from "../../data/market-prices.json";
import marketSnapshot from "../../data/market_snapshot.json";
import dailyBriefing from "../../data/daily-briefing.json";
import chartData from "../../data/chart-data.json";
import flowMap from "../../data/flow-map.json";
import newsToBarrels from "../../data/news-to-barrels.json";
import positioning from "../../data/positioning-engine.json";
import globalPositioning from "../../public/data/global_positioning.json";
import globalInventories from "../../public/data/global_inventories.json";
import nstaUkcs from "../../public/data/nsta_ukcs.json";
import steoSnapshot from "../../public/data/steo.json";
import { monitorLastData } from "@/lib/oracle-intelligence";
import hypothesis from "../../data/hypothesis-builder.json";
import portfolio from "../../data/virtual-portfolio.json";
import watchlist from "../../data/investment-watchlist.json";
import companyIntel from "../../data/company-intelligence.json";
import research from "../../data/research-library.json";
import vesselAttachments from "../../data/vessel-attachments.json";
import paperBook from "../../paper-book/report/dashboard.json";

function latest(...values: Array<string | undefined>): string | undefined {
  let best = -Infinity;
  let iso: string | undefined;
  for (const value of values) {
    if (!value) continue;
    const normalized = /^\d{4}-\d{2}$/.test(value)
      ? `${value}-01T00:00:00Z`
      : value.includes("T")
        ? value
        : `${value}T00:00:00Z`;
    const parsed = Date.parse(normalized);
    if (Number.isNaN(parsed) || parsed <= best) continue;
    best = parsed;
    iso = normalized;
  }
  return iso;
}

const priceRows = Array.isArray(marketPrices.prices) ? marketPrices.prices : [];
const brentPrint = priceRows.find((row) => row.ticker === "BRN")?.last_updated;
const wtiPrint = priceRows.find((row) => row.ticker === "WTI")?.last_updated;
const snapshotWeek =
  marketSnapshot.eia_us_crude_stocks?.rows?.[0] &&
  typeof marketSnapshot.eia_us_crude_stocks.rows[0].period === "string"
    ? `${marketSnapshot.eia_us_crude_stocks.rows[0].period}T00:00:00Z`
    : undefined;
const prices = marketPrices.meta.last_published;
const latestEiaPrint = latest(brentPrint, wtiPrint);
const briefing = dailyBriefing.briefings[0]?.last_updated;
const charts = chartData.meta.last_published;
const flows = latest(flowMap.meta.last_published, vesselAttachments.meta.last_published);
const news = newsToBarrels.meta.last_published;
const cotAt = latest(globalPositioning.fetched_utc, positioning.meta.last_published);
const jodiAt = globalInventories.fetched_utc;
const nstaAt = nstaUkcs.fetched_utc;
const steoAt = typeof steoSnapshot.release_date === "string" ? `${steoSnapshot.release_date}T00:00:00Z` : steoSnapshot.fetched_utc;
const hypothesisAt = hypothesis.meta.last_published;
const fund = portfolio.meta.last_published;
const watch = watchlist.meta.last_published;
const companies = companyIntel.meta.last_published;
const notes = research.meta.last_published;
const monitorAt = monitorLastData();
const tools = latest(flows, news, cotAt, jodiAt, nstaAt, steoAt, hypothesisAt, monitorAt ?? undefined);

/**
 * Content timestamps for sitemap lastmod. Uses real fetched timestamps from
 * scheduled public-agency feeds so Googlebot sees accurate freshness on /,
 * /crude-oil-prices, /north-sea, and all 9 /tools/* routes.
 */
export const ROUTE_LASTMOD: Record<string, string> = {
  "/": latest(prices, charts, fund, monitorAt ?? undefined)!,
  "/widget": latest(latestEiaPrint, snapshotWeek, cotAt, steoAt, monitorAt ?? undefined)!,
  "/daily": latestEiaPrint ?? prices,
  "/eia-weekly": snapshotWeek ?? prices,
  "/eia-weekly-petroleum-status": snapshotWeek ?? prices,
  "/dashboard": latest(prices, charts, watch, monitorAt ?? undefined)!,
  "/desk-bot": latest(prices, cotAt, nstaAt, monitorAt ?? undefined)!,
  "/daily-briefing": latest(briefing, prices, cotAt, steoAt, monitorAt ?? undefined) ?? briefing,
  "/watchlist": watch,
  "/company-intelligence": companies,
  "/tools": tools!,
  "/tools/balance-engine": latest(steoAt, charts, monitorAt ?? undefined)!,
  "/tools/curve-monitor": latest(prices, monitorAt ?? undefined)!,
  "/tools/event-study": latest(prices, monitorAt ?? undefined)!,
  "/tools/flow-map": flows!,
  "/tools/news-to-barrels": news,
  "/tools/positioning": cotAt!,
  "/tools/global-inventories": jodiAt,
  "/tools/ukcs-fiscal": nstaAt,
  "/tools/hypothesis-builder": hypothesisAt,
  ...(monitorAt ? { "/tools/public-data-monitor": monitorAt, "/tools/what-changed": monitorAt, "/tools/supply-news": monitorAt } : {}),
  "/portfolio": fund,
  "/portfolio/dashboard": fund,
  "/paper-book": paperBook.generated_at,
  "/crude-oil-prices": latest(prices, monitorAt ?? undefined)!,
  "/brent-wti-spread": latest(prices, monitorAt ?? undefined)!,
  "/cftc-cot-crude-oil": cotAt!,
  "/jodi-oil-global-supply-demand": jodiAt,
  "/gas-lng": latest(prices, charts, cotAt, nstaAt, monitorAt ?? undefined)!,
  "/opec-supply-risk": latest(steoAt, charts, monitorAt ?? undefined)!,
  "/uk-energy-security": latest(nstaAt, jodiAt)!,
  "/north-sea": nstaAt,
  "/oil-truth": notes,
  "/research-library": notes,
  "/chartbook": latest(notes, cotAt, jodiAt, nstaAt, steoAt, monitorAt ?? undefined)!,
  "/about": "2026-12-11T00:00:00Z",
  "/methodology": "2026-12-21T22:20:10Z",
  "/beta": "2026-12-11T00:00:00Z",
  "/advertise": "2026-12-29T00:00:00Z",
  "/media-kit": "2026-12-29T00:00:00Z",
  "/corrections": "2026-10-29T00:00:00Z",
  "/calendar": "2026-11-15T00:00:00Z",
  "/eia-preview/2026-12-23": "2026-12-23T00:00:00Z",
  "/subscribe": "2026-12-16T00:00:00Z",
  "/contact": "2026-12-11T00:00:00Z",
  "/privacy-policy": "2026-12-11T00:00:00Z",
  "/terms-of-use": "2026-12-11T00:00:00Z",
  "/financial-disclaimer": "2026-12-11T00:00:00Z",
  "/data-disclaimer": "2026-12-11T00:00:00Z",
  "/editorial-policy": "2026-12-11T00:00:00Z",
  "/data-sources": latest(nstaAt, jodiAt, cotAt, steoAt, monitorAt ?? undefined) ?? "2026-12-11T00:00:00Z",
};
