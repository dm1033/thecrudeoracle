import type { MetadataRoute } from "next";
import { ROUTE_LASTMOD } from "@/lib/content-dates";
import { listDailyNoteDatesForSitemap } from "@/lib/daily-feed";
import { isNoteDate } from "@/lib/daily-note";
import { researchNotes } from "@/lib/data";
import { getEiaWeekly } from "@/lib/eia-weekly";
import { getPublishedPrices } from "@/lib/published-prices";
import { getMarketSnapshot } from "@/lib/market-snapshot";
import { getSteoFeed, steoVerifiedAt } from "@/lib/steo";
import { getGlobalPositioningFeed } from "@/lib/cot-positioning";
import { SITE } from "@/lib/site";

/** Same window as the daily note. Dated note URLs refresh with that read. */
export const revalidate = 7200;

const ROUTES: { path: string; priority: number; changeFrequency: MetadataRoute.Sitemap[0]["changeFrequency"] }[] = [
  { path: "/", priority: 1.0, changeFrequency: "daily" },
  { path: "/widget", priority: 0.9, changeFrequency: "daily" },
  { path: "/daily", priority: 0.9, changeFrequency: "daily" },
  { path: "/eia-weekly", priority: 0.9, changeFrequency: "weekly" },
  { path: "/eia-weekly-petroleum-status", priority: 0.9, changeFrequency: "weekly" },
  { path: "/eia-preview/2026-12-23", priority: 0.7, changeFrequency: "weekly" },
  { path: "/brent-wti-spread", priority: 0.9, changeFrequency: "daily" },
  { path: "/cftc-cot-crude-oil", priority: 0.8, changeFrequency: "weekly" },
  { path: "/jodi-oil-global-supply-demand", priority: 0.8, changeFrequency: "monthly" },
  { path: "/chartbook", priority: 0.9, changeFrequency: "monthly" },
  { path: "/calendar", priority: 0.6, changeFrequency: "weekly" },
  { path: "/dashboard", priority: 0.9, changeFrequency: "daily" },
  { path: "/desk-bot", priority: 0.9, changeFrequency: "daily" },
  { path: "/daily-briefing", priority: 0.9, changeFrequency: "daily" },
  { path: "/watchlist", priority: 0.8, changeFrequency: "weekly" },
  { path: "/company-intelligence", priority: 0.8, changeFrequency: "weekly" },
  { path: "/tools", priority: 0.8, changeFrequency: "weekly" },
  { path: "/tools/balance-engine", priority: 0.8, changeFrequency: "daily" },
  { path: "/tools/curve-monitor", priority: 0.8, changeFrequency: "daily" },
  { path: "/tools/positioning", priority: 0.8, changeFrequency: "weekly" },
  { path: "/tools/global-inventories", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/ukcs-fiscal", priority: 0.8, changeFrequency: "monthly" },
  { path: "/tools/public-data-monitor", priority: 0.8, changeFrequency: "daily" },
  { path: "/tools/what-changed", priority: 0.8, changeFrequency: "daily" },
  { path: "/tools/supply-news", priority: 0.7, changeFrequency: "daily" },
  { path: "/tools/event-study", priority: 0.7, changeFrequency: "weekly" },
  { path: "/paper-book", priority: 0.6, changeFrequency: "monthly" },
  { path: "/crude-oil-prices", priority: 0.9, changeFrequency: "daily" },
  { path: "/gas-lng", priority: 0.8, changeFrequency: "daily" },
  { path: "/opec-supply-risk", priority: 0.8, changeFrequency: "daily" },
  { path: "/uk-energy-security", priority: 0.7, changeFrequency: "weekly" },
  { path: "/north-sea", priority: 0.8, changeFrequency: "monthly" },
  { path: "/oil-truth", priority: 0.7, changeFrequency: "monthly" },
  { path: "/research-library", priority: 0.8, changeFrequency: "weekly" },
  { path: "/subscribe", priority: 0.8, changeFrequency: "monthly" },
  { path: "/about", priority: 0.5, changeFrequency: "monthly" },
  { path: "/methodology", priority: 0.6, changeFrequency: "monthly" },
  { path: "/beta", priority: 0.4, changeFrequency: "monthly" },
  { path: "/advertise", priority: 0.5, changeFrequency: "monthly" },
  { path: "/media-kit", priority: 0.5, changeFrequency: "monthly" },
  { path: "/corrections", priority: 0.3, changeFrequency: "yearly" },
  { path: "/contact", priority: 0.5, changeFrequency: "monthly" },
  { path: "/privacy-policy", priority: 0.2, changeFrequency: "yearly" },
  { path: "/terms-of-use", priority: 0.2, changeFrequency: "yearly" },
  { path: "/financial-disclaimer", priority: 0.2, changeFrequency: "yearly" },
  { path: "/data-disclaimer", priority: 0.2, changeFrequency: "yearly" },
  { path: "/data-sources", priority: 0.6, changeFrequency: "monthly" },
  { path: "/editorial-policy", priority: 0.3, changeFrequency: "yearly" },
];

function isoDay(value: string | null | undefined): string | undefined {
  if (!value) return undefined;
  const day = value.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? `${day}T00:00:00Z` : undefined;
}

function latestStamp(...values: Array<string | undefined>): string | undefined {
  let best = -Infinity;
  let iso: string | undefined;
  for (const value of values) {
    if (!value) continue;
    const parsed = Date.parse(value);
    if (Number.isNaN(parsed) || parsed <= best) continue;
    best = parsed;
    iso = value;
  }
  return iso;
}

export async function sitemapLastmods(): Promise<Record<string, string>> {
  const lastmods = { ...ROUTE_LASTMOD };
  const [prices, weekly, steo] = await Promise.all([getPublishedPrices(), getEiaWeekly(), getSteoFeed()]);
  const snapshot = getMarketSnapshot();
  const positioning = getGlobalPositioningFeed();
  const eiaPrint = isoDay(prices.eiaUpdated) ?? isoDay(prices.prices.find((row) => row.ticker === "BRN")?.last_updated);
  const wpsr = isoDay(weekly?.report.weekEnding) ?? isoDay(snapshot.eia.rows[0]?.weekEnding);
  const cot = isoDay(positioning.as_of);
  const steoAt = steo ? isoDay(steoVerifiedAt(steo)) : undefined;
  if (eiaPrint) lastmods["/daily"] = eiaPrint;
  if (wpsr) {
    lastmods["/eia-weekly"] = wpsr;
    lastmods["/eia-weekly-petroleum-status"] = wpsr;
  }
  const widget = latestStamp(eiaPrint, wpsr, cot, steoAt, lastmods["/widget"]);
  if (widget) lastmods["/widget"] = widget;
  return lastmods;
}

export function sitemapEntries(
  noteDates: readonly string[],
  lastmods: Record<string, string> = ROUTE_LASTMOD,
): MetadataRoute.Sitemap {
  const entries: MetadataRoute.Sitemap = ROUTES.map((route) => {
    const stamp = lastmods[route.path];
    return {
      url: `${SITE.url}${route.path === "/" ? "" : route.path}`,
      ...(stamp ? { lastModified: new Date(stamp) } : {}),
      changeFrequency: route.changeFrequency,
      priority: route.priority,
    };
  });
  const seen = new Set(entries.map((entry) => entry.url));
  for (const date of noteDates) {
    if (!isNoteDate(date)) continue;
    const url = `${SITE.url}/daily/${date}`;
    if (seen.has(url)) continue;
    seen.add(url);
    entries.push({
      url,
      lastModified: new Date(`${date}T00:00:00Z`),
      changeFrequency: "weekly",
      priority: 0.5,
    });
  }
  for (const note of researchNotes.filter((n) => n.status === "published")) {
    const url = `${SITE.url}/research-library/${note.id}`;
    if (seen.has(url)) continue;
    seen.add(url);
    entries.push({
      url,
      lastModified: new Date(`${note.date}T00:00:00Z`),
      changeFrequency: "monthly",
      priority: 0.7,
    });
  }
  return entries;
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [dates, lastmods] = await Promise.all([listDailyNoteDatesForSitemap(), sitemapLastmods()]);
  return sitemapEntries(dates, lastmods);
}
