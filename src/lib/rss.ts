import { getDailyFeed, type DailyFeed, type SpotHistory } from "@/lib/daily-feed";
import { buildDailyNote, formatLongDate, noteDates, type PricePoint } from "@/lib/daily-note";
import { readEiaApiKey } from "@/lib/eia";
import { FEED_TYPE, FEED_URL } from "@/lib/seo";
import { SITE } from "@/lib/site";

/** The about-page editor line, unchanged. */
export const EDITOR_LINE = "David John Miller CEng";

/** Latest daily notes in the feed. The archive pages use the same dates. */
export const RSS_NOTE_LIMIT = 25;

export const RSS_DELAYED_LINE =
  "Figures are delayed public EIA data. Information only, not financial advice.";

/** Successful feeds share the daily-note two-hour window. */
export const RSS_CACHE_CONTROL = "public, max-age=0, s-maxage=7200, stale-while-revalidate=86400";

/**
 * A failed empty read must not sit in the CDN for two hours. Retry within a
 * minute so a later successful EIA read can fill the channel.
 */
export const RSS_EMPTY_CACHE_CONTROL = "public, max-age=0, s-maxage=60, stale-while-revalidate=60";

export type RssBuildSource = "live" | "previous" | "empty-no-key" | "empty-unavailable";

export interface RssBuild {
  xml: string;
  itemCount: number;
  cacheable: boolean;
  source: RssBuildSource;
}

type FeedLoader = () => Promise<DailyFeed | null>;

export interface RssItem {
  title: string;
  link: string;
  guid: string;
  pubDate: Date;
  description: string;
  category: "Daily note";
}

/** Last successful note list. A later failed read must not publish an empty channel. */
let lastRssItems: RssItem[] = [];

interface NoteHistory {
  brent: readonly PricePoint[];
  wti: readonly PricePoint[];
  henryHub: readonly PricePoint[] | null;
}

function xmlText(value: string): string {
  return value
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** One item per Brent trade date that can be built from the prints. No invented rows. */
export function rssItemsForNotes(history: NoteHistory | null, limit = RSS_NOTE_LIMIT): RssItem[] {
  if (!history || history.brent.length === 0 || history.wti.length === 0) return [];
  const items: RssItem[] = [];
  for (const date of noteDates(history.brent)) {
    const note = buildDailyNote({
      asOf: date,
      brent: history.brent,
      wti: history.wti,
      henryHub: history.henryHub,
      exact: true,
    });
    if (!note) continue;
    const link = `${SITE.url}/daily/${note.date}`;
    items.push({
      title: `Daily morning note, ${formatLongDate(note.date)}`,
      link,
      guid: link,
      pubDate: new Date(`${note.date}T00:00:00Z`),
      description: `${note.summary.join(" ")} ${RSS_DELAYED_LINE}`,
      category: "Daily note",
    });
    if (items.length >= limit) break;
  }
  return items;
}

export function renderRss(items: readonly RssItem[]): string {
  const ordered = [...items].sort((a, b) => b.pubDate.getTime() - a.pubDate.getTime());
  const editor = `${SITE.contactEmail} (${EDITOR_LINE})`;
  const lastBuild = ordered[0] ? `    <lastBuildDate>${xmlText(ordered[0].pubDate.toUTCString())}</lastBuildDate>\n` : "";
  const body = ordered
    .map(
      (item) => `    <item>
      <title>${xmlText(item.title)}</title>
      <link>${xmlText(item.link)}</link>
      <guid isPermaLink="true">${xmlText(item.guid)}</guid>
      <pubDate>${xmlText(item.pubDate.toUTCString())}</pubDate>
      <category>${xmlText(item.category)}</category>
      <description>${xmlText(item.description)}</description>
    </item>`
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${xmlText(`${SITE.name} — weekday morning oil brief`)}</title>
    <link>${xmlText(SITE.url)}</link>
    <description>${xmlText(
      "Weekday morning notes from the daily archive. Figures are delayed public data. Information only, not financial advice."
    )}</description>
    <language>en-GB</language>
${lastBuild}    <managingEditor>${xmlText(editor)}</managingEditor>
    <webMaster>${xmlText(editor)}</webMaster>
    <atom:link href="${xmlText(FEED_URL)}" rel="self" type="${xmlText(FEED_TYPE)}"/>
${body}
  </channel>
</rss>
`;
}

async function readHistory(loadFeed: FeedLoader): Promise<SpotHistory | null> {
  try {
    const feed = await loadFeed();
    return feed?.history ?? null;
  } catch {
    return null;
  }
}

function rssBuild(items: readonly RssItem[], cacheable: boolean, source: RssBuildSource): RssBuild {
  switch (source) {
    case "live":
    case "previous":
    case "empty-no-key":
    case "empty-unavailable":
      return { xml: renderRss(items), itemCount: items.length, cacheable, source };
    default: {
      const exhaustive: never = source;
      return exhaustive;
    }
  }
}

/**
 * Daily notes from the same EIA history as /daily/YYYY-MM-DD.
 * A successful read replaces the stored item list. A failed read reuses that
 * list. With no EIA key the empty channel is honest for CI. With a key and no
 * previous items the empty channel is marked uncacheable so it is not served
 * for two hours.
 */
export async function buildRssPayload(loadFeed: FeedLoader = getDailyFeed): Promise<RssBuild> {
  let history = await readHistory(loadFeed);
  if (!history && readEiaApiKey()) {
    history = await readHistory(loadFeed);
  }
  const liveItems = rssItemsForNotes(history);
  if (liveItems.length > 0) {
    lastRssItems = liveItems;
    return rssBuild(liveItems, true, "live");
  }
  if (lastRssItems.length > 0) {
    return rssBuild(lastRssItems, true, "previous");
  }
  if (!readEiaApiKey()) {
    return rssBuild([], true, "empty-no-key");
  }
  return rssBuild([], false, "empty-unavailable");
}

/** XML document for callers that only need the body. */
export async function buildRssDocument(): Promise<string> {
  return (await buildRssPayload()).xml;
}

/** Test helper: seed or clear the last successful RSS item list. */
export function setLastRssItems(items: readonly RssItem[]): void {
  lastRssItems = [...items];
}

/** Drops the in-process RSS snapshot. Used by tests. */
export function resetRssCache(): void {
  lastRssItems = [];
}
