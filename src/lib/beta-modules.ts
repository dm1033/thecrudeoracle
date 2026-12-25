import { getGlobalInventoriesFeed } from "@/lib/global-inventories";
import { getGlobalPositioningFeed } from "@/lib/cot-positioning";
import { getCurveFeed } from "@/lib/curve";
import { getEventStudy } from "@/lib/event-study";
import { getMonitorFeed } from "@/lib/oracle-intelligence";
import { loadEuropeanFlows } from "@/lib/european-flows";
import { getNstaUkcsFeed } from "@/lib/nsta-ukcs";
import { getSteoFeed } from "@/lib/steo";
import { whatChanged } from "@/lib/what-changed";
import type { AlertContext, ZScoreHit } from "@/lib/beta-alerts";

export const BETA_MODULES = [
  { id: "1", slug: "global-balance", title: "Global Balance", href: "/tools/balance-engine" },
  { id: "3", slug: "curve-spreads-cracks", title: "Curve, Spreads and Cracks", href: "/tools/curve-monitor" },
  { id: "5", slug: "positioning", title: "Dual CFTC and ICE positioning", href: "/tools/positioning" },
  { id: "7", slug: "supply-news", title: "Supply-route and chokepoint news", href: "/tools/supply-news" },
  { id: "8", slug: "what-changed", title: "What Changed", href: "/tools/what-changed" },
  { id: "9", slug: "global-inventories", title: "Global 4-hub and JODI inventories", href: "/tools/global-inventories" },
  { id: "10", slug: "event-study", title: "EIA stock-report event study", href: "/tools/event-study" },
  { id: "11", slug: "public-data", title: "Public data and macro correlation", href: "/tools/public-data-monitor" },
  { id: "12", slug: "ukcs-fiscal", title: "UKCS ring-fence and 78% EPL fiscal model", href: "/tools/ukcs-fiscal" },
] as const;

export type BetaModuleId = (typeof BETA_MODULES)[number]["id"];

const NOTE = "Open beta of figures the website already publishes. Delayed public data. No paid quota. Not a live exchange price.";

function unavailable(id: string, reason: string) {
  const entry = BETA_MODULES.find((item) => item.id === id);
  return {
    id,
    title: entry?.title ?? id,
    href: entry?.href ?? null,
    status: "unavailable" as const,
    reason,
    paid_quota: false,
    note: NOTE,
  };
}

export function betaModuleIndex() {
  return {
    paid_quota: false,
    note: NOTE,
    delivery: "Alert delivery is not live. Subscriptions are stored. A webhook URL, if saved, is not called.",
    modules: BETA_MODULES.map((item) => ({ ...item, path: `/api/beta/modules/${item.id}` })),
  };
}

export async function betaModulePayload(id: string): Promise<Record<string, unknown>> {
  const known = BETA_MODULES.some((item) => item.id === id);
  if (!known) return { status: "unavailable", reason: "Unknown module.", paid_quota: false };
  try {
    if (id === "1") {
      const feed = await getSteoFeed();
      if (!feed) return unavailable(id, "EIA STEO did not return a balance.");
      return {
        id,
        title: "Global Balance",
        href: "/tools/balance-engine",
        status: "ok",
        paid_quota: false,
        note: NOTE,
        source: "U.S. Energy Information Administration, Short-Term Energy Outlook",
        as_of: feed.asOf,
        release_date: feed.releaseDate ?? null,
        fetched_at: feed.fetchedAt,
        balance: feed.balance,
        rows: feed.rows.map((row) => ({
          id: row.id,
          role: row.role,
          description: row.description,
          unit: row.unit,
          latest: row.latest,
          year_ago: row.yearAgo,
          change_on_year: row.changeOnYear,
        })),
      };
    }
    if (id === "3") {
      const feed = await getCurveFeed();
      if (!feed) return unavailable(id, "EIA spot and crack series did not return.");
      return {
        id,
        title: "Curve, Spreads and Cracks",
        href: "/tools/curve-monitor",
        status: "ok",
        paid_quota: false,
        note: NOTE,
        source: "U.S. Energy Information Administration daily spot",
        as_of: feed.asOf,
        fetched_at: feed.fetchedAt,
        spots: feed.spots.map((row) => ({ id: row.id, description: row.description, unit: row.unit, latest: row.latest, change: row.change })),
        spreads: feed.spreads.map((row) => ({ key: row.key, label: row.label, method: row.method, latest: row.latest, change: row.change })),
        futures: feed.futures,
        futures_last_date: feed.futuresLastDate,
      };
    }
    if (id === "5") {
      const feed = getGlobalPositioningFeed();
      return {
        id,
        title: "Dual CFTC and ICE positioning",
        href: "/tools/positioning",
        status: "ok",
        paid_quota: false,
        note: NOTE,
        source: feed.methodology,
        as_of: feed.as_of,
        fetched_at: feed.fetched_utc,
        contracts: feed.contracts.map(({ history: _history, ...contract }) => contract),
      };
    }
    if (id === "7") {
      const news = getMonitorFeed().news;
      return {
        id,
        title: "Supply-route and chokepoint news",
        href: "/tools/supply-news",
        status: news.status === "ok" ? "ok" : "unavailable",
        paid_quota: false,
        note: NOTE,
        module: news,
      };
    }
    if (id === "8") {
      const feed = getMonitorFeed();
      const items = whatChanged(feed);
      return {
        id,
        title: "What Changed",
        href: "/tools/what-changed",
        status: items.length ? "ok" : "unavailable",
        reason: items.length ? null : "What Changed has no comparable move in the current file.",
        paid_quota: false,
        note: NOTE,
        items,
      };
    }
    if (id === "9") {
      const feed = getGlobalInventoriesFeed();
      return {
        id,
        title: "Global 4-hub and JODI inventories",
        href: "/tools/global-inventories",
        status: "ok",
        paid_quota: false,
        note: NOTE,
        source: feed.source_name,
        source_url: feed.source_url,
        as_of: feed.as_of,
        fetched_at: feed.fetched_utc,
        economies: feed.economies,
        hubs: feed.hub_directory,
      };
    }
    if (id === "10") {
      const study = await getEventStudy();
      if (!study) return unavailable(id, "The EIA event study did not return.");
      return {
        id,
        title: "EIA stock-report event study",
        href: "/tools/event-study",
        status: "ok",
        paid_quota: false,
        note: NOTE,
        source: "U.S. Energy Information Administration weekly stocks and daily spots",
        as_of: study.lastWeek,
        fetched_at: study.fetchedAt,
        weeks: study.weeks,
        first_week: study.firstWeek,
        last_week: study.lastWeek,
        groups: study.groups.map((group) => ({
          key: group.key,
          label: group.label,
          weeks: group.events.length,
          change_range: group.changeRange,
          wti: group.wti,
          spread: group.spread,
        })),
      };
    }
    if (id === "11") {
      const flows = await loadEuropeanFlows();
      return {
        id,
        title: "Public data and macro correlation",
        href: "/tools/public-data-monitor",
        status: "ok",
        paid_quota: false,
        note: NOTE,
        feed: getMonitorFeed(),
        european_flows: flows,
      };
    }
    const nsta = getNstaUkcsFeed();
    return {
      id: "12",
      title: "UKCS ring-fence and 78% EPL fiscal model",
      href: "/tools/ukcs-fiscal",
      status: "ok",
      paid_quota: false,
      note: NOTE,
      source: nsta.source_name,
      source_url: nsta.source_url,
      licence: nsta.licence,
      as_of: nsta.as_of,
      summary: nsta.summary,
      basins: nsta.basins,
      top_operators: nsta.top_operators,
      rates_in_model: {
        ring_fence_corporation_tax: 0.3,
        supplementary_charge: 0.1,
        energy_profits_levy: 0.38,
        headline_marginal: 0.78,
        scope: "UK Continental Shelf only. Norwegian and US Gulf Coast rates are not in this model.",
      },
    };
  } catch {
    return unavailable(id, "The module did not load.");
  }
}

export function alertContextFromDesk(wpsrWeek: string | null): AlertContext {
  const positioning = getGlobalPositioningFeed();
  const positioningHits: ZScoreHit[] = positioning.contracts.flatMap((contract) => {
    if (contract.zscore_52w == null) return [];
    return [{ id: contract.id, label: contract.instrument, as_of: contract.report_date, z: contract.zscore_52w }];
  });
  const changed = whatChanged(getMonitorFeed());
  const whatChangedHits: ZScoreHit[] = changed.flatMap((item) => {
    if (item.vsUsual == null) return [];
    return [{ id: item.id, label: item.label, as_of: item.asOf, z: item.vsUsual }];
  });
  return { wpsrWeek, positioning: positioningHits, whatChanged: whatChangedHits };
}
