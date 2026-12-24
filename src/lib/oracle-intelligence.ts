import raw from "../../public/data/oracle_intelligence.json";

/**
 * Reader for public/data/oracle_intelligence.json, written by
 * scripts/build_oracle_intelligence.py on a GitHub Actions schedule.
 *
 * The file is machine-written, so it is read defensively. A module is only
 * "ok" when it says so and carries a parseable data date; a value is only
 * returned when it is a finite number. Anything else reads as not loaded or
 * absent, and the page then shows no figure for it.
 */

export const MONITOR_MODULES = ["prices", "inventories", "positioning", "macro", "news", "gas_storage"] as const;
export type MonitorModuleName = (typeof MONITOR_MODULES)[number];

export interface MonitorHeadline {
  title: string;
  domain: string;
  url: string;
  seenUtc: string;
}

export type MonitorModule =
  | {
      status: "ok";
      /** Date of the newest data point in the module. */
      asOf: string;
      /** When the module was last fetched successfully. */
      fetchedUtc: string | null;
      sourceName: string;
      sourceUrl: string | null;
      values: Record<string, unknown>;
    }
  | { status: "not_loaded"; reason: string };

export type MonitorFeed = Record<MonitorModuleName, MonitorModule> & { notice: string | null };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isDateLike(value: unknown): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}/.test(value) && !Number.isNaN(Date.parse(value));
}

function httpsUrl(value: unknown): string | null {
  if (typeof value !== "string") return null;
  try {
    return new URL(value).protocol === "https:" ? value : null;
  } catch {
    return null;
  }
}

function parseModule(value: unknown): MonitorModule {
  if (!isRecord(value) || value.status !== "ok") {
    const reason = isRecord(value) && typeof value.reason === "string" ? value.reason.slice(0, 400) : "no data in the file";
    return { status: "not_loaded", reason };
  }
  if (!isDateLike(value.as_of) || !isRecord(value.values) || typeof value.source_name !== "string") {
    return { status: "not_loaded", reason: "the module in the file is incomplete" };
  }
  return {
    status: "ok",
    asOf: value.as_of,
    fetchedUtc: isDateLike(value.fetched_utc) ? value.fetched_utc : null,
    sourceName: value.source_name,
    sourceUrl: httpsUrl(value.source_url),
    values: value.values,
  };
}

export function parseMonitorFeed(input: unknown): MonitorFeed {
  const modules = isRecord(input) && isRecord(input.modules) ? input.modules : {};
  const feed = { notice: isRecord(input) && typeof input.notice === "string" ? input.notice : null } as MonitorFeed;
  for (const name of MONITOR_MODULES) feed[name] = parseModule(modules[name]);
  return feed;
}

export function getMonitorFeed(): MonitorFeed {
  return parseMonitorFeed(raw);
}

/** A finite number at a dotted path inside a module's values, or null. */
export function num(values: Record<string, unknown>, path: string): number | null {
  let current: unknown = values;
  for (const key of path.split(".")) {
    if (!isRecord(current)) return null;
    current = current[key];
  }
  return typeof current === "number" && Number.isFinite(current) ? current : null;
}

/** A date string at a dotted path, or null. */
export function dateAt(values: Record<string, unknown>, path: string): string | null {
  let current: unknown = values;
  for (const key of path.split(".")) {
    if (!isRecord(current)) return null;
    current = current[key];
  }
  return isDateLike(current) ? current : null;
}

/** Why the headline list is empty, when the file says so. */
export function headlineNote(values: Record<string, unknown>): string | null {
  const note = values.headlines_note;
  return typeof note === "string" && note.trim() ? note.trim() : null;
}

export function headlines(values: Record<string, unknown>): MonitorHeadline[] {
  const list = Array.isArray(values.headlines) ? values.headlines : [];
  return list.flatMap((item) => {
    if (!isRecord(item)) return [];
    const url = httpsUrl(item.url);
    if (!url || typeof item.title !== "string" || typeof item.domain !== "string" || !isDateLike(item.seen_utc)) return [];
    const title = item.title.trim();
    return title ? [{ title, domain: item.domain, url, seenUtc: item.seen_utc }] : [];
  });
}

export interface NewsTimelinePoint {
  /** ISO timestamp. */
  t: string;
  /** Share of all online news GDELT monitors that matched, in percent. */
  sharePct: number;
}

/** The seven-day coverage series from the news module. Malformed points are dropped. */
export function newsTimeline(values: Record<string, unknown>): NewsTimelinePoint[] {
  const list = Array.isArray(values.timeline) ? values.timeline : [];
  return list
    .flatMap((item) => {
      if (!isRecord(item) || !isDateLike(item.t)) return [];
      const share = typeof item.share_pct === "number" && Number.isFinite(item.share_pct) && item.share_pct >= 0 ? item.share_pct : null;
      return share == null ? [] : [{ t: item.t, sharePct: share }];
    })
    .sort((a, b) => a.t.localeCompare(b.t));
}

export interface NewsTerm {
  term: string;
  last24hPct: number;
  weekAveragePct: number;
  /** Last 24 hours divided by the seven-day average. */
  ratio: number;
  /** Time of the newest point in this term's own series. */
  asOf: string;
  /** When this term's figures were fetched. Terms are refreshed a few at a time. */
  fetchedUtc: string;
}

export interface NewsTermStatus {
  term: string;
  /** Null when this search term has no figure of its own in the file. */
  figures: NewsTerm | null;
  /** Why GDELT did not return this term, when the file recorded a reason. */
  missingReason: string | null;
}

/**
 * Every requested search term, in file order. A term GDELT did not return is
 * included with `figures: null` so the page can say so instead of hiding it.
 */
export function newsTermStatuses(values: Record<string, unknown>): NewsTermStatus[] {
  const figured = newsTerms(values);
  const byTerm = new Map(figured.map((row) => [row.term, row]));
  const requested = Array.isArray(values.search_terms)
    ? values.search_terms.flatMap((term) => (typeof term === "string" && term.trim() ? [term.trim()] : []))
    : [];
  const names = requested.length ? requested : figured.map((row) => row.term);
  const missing = new Map<string, string>();
  const listed = Array.isArray(values.terms_without_figures) ? values.terms_without_figures : [];
  for (const entry of listed) {
    if (!isRecord(entry) || typeof entry.term !== "string" || typeof entry.reason !== "string") continue;
    const term = entry.term.trim();
    const reason = entry.reason.trim();
    if (term && reason) missing.set(term, reason);
  }
  const seen = new Set<string>();
  const rows: NewsTermStatus[] = [];
  for (const term of names) {
    if (seen.has(term)) continue;
    seen.add(term);
    const figures = byTerm.get(term) ?? null;
    rows.push({ term, figures, missingReason: figures ? null : missing.get(term) ?? null });
  }
  for (const row of figured) {
    if (seen.has(row.term)) continue;
    rows.push({ term: row.term, figures: row, missingReason: null });
  }
  return rows;
}

/** Coverage for each search term on its own, when the feed loaded it. */
export function newsTerms(values: Record<string, unknown>): NewsTerm[] {
  const list = Array.isArray(values.terms) ? values.terms : [];
  return list.flatMap((item) => {
    if (!isRecord(item) || typeof item.term !== "string" || !item.term.trim()) return [];
    const last = num(item, "share_last_24h_pct");
    const week = num(item, "share_7d_average_pct");
    const ratio = num(item, "share_last_24h_vs_7d_average");
    if (last == null || week == null || ratio == null || last < 0 || week <= 0) return [];
    if (!isDateLike(item.as_of) || !isDateLike(item.fetched_utc)) return [];
    return [{ term: item.term.trim(), last24hPct: last, weekAveragePct: week, ratio, asOf: item.as_of, fetchedUtc: item.fetched_utc }];
  });
}

/** The newest data date across loaded modules, for the sitemap. Null when none has loaded. */
export function monitorLastData(feed: MonitorFeed = getMonitorFeed()): string | null {
  const dates = MONITOR_MODULES.flatMap((name) => {
    const entry = feed[name];
    return entry.status === "ok" ? [new Date(entry.asOf).toISOString()] : [];
  });
  return dates.sort().at(-1) ?? null;
}
