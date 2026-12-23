import { formatLongDate, type DailyNote } from "@/lib/daily-note";

/** Google typically displays about 160 characters of a meta description. */
export const META_DESCRIPTION_MAX = 160;

export function clipMetaDescription(text: string, max = META_DESCRIPTION_MAX): string {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max - 1);
  const lastSpace = cut.lastIndexOf(" ");
  const clipped = (lastSpace >= 80 ? cut.slice(0, lastSpace) : cut).trim();
  return `${clipped}…`;
}

/**
 * Unique archive description. Prices are included only when that trade date
 * actually has EIA prints. Empty dates stay factual and do not invent figures.
 */
export function dailyArchiveDescription(date: string, note: DailyNote | null): string {
  const dated = formatLongDate(date);
  if (!note) {
    return clipMetaDescription(
      `No EIA print for ${dated}. This archive page stays unindexed until EIA publishes that date. Not investment advice.`,
    );
  }
  const brent = note.brent.window.latest.value.toFixed(2);
  const wti = note.wti.window.latest.value.toFixed(2);
  return clipMetaDescription(
    `${dated} EIA spots: Brent $${brent}/bbl, WTI $${wti}/bbl. Delayed public data. Not investment advice.`,
  );
}

/** Short, accurate descriptions for the nine published research notes. */
export const RESEARCH_META_DESCRIPTIONS: Record<string, string> = {
  "brent-wti-cot-crowding-divergence-2026":
    "WTI stretched-short vs ICE Brent neutral: crowding gap, Cushing stocks and USGC export parity. Not advice.",
  "opec-spare-capacity-forensics-2026":
    "Why EIA STEO spare capacity fell below 1.0 mb/d in 2026: UAE exit, Hormuz constraints and outages. Not advice.",
  "energy-reserves-years-remaining":
    "Oil, gas and coal reserves by country, R/P ratios, and the production-to-reserves paradox. Educational, not advice.",
  "spare-capacity-2026":
    "Why 90-day sustainable spare capacity is more concentrated than nameplate estimates, and prompt-spread risk. Not advice.",
  "ukcs-fiscal-risk":
    "UKCS producer stress test across RFCT, SC, 78% EPL, capital allowances and decommissioning liabilities. Not advice.",
  "lng-wave":
    "2026–2029 LNG liquefaction additions vs Asian coal-to-gas switching thresholds. Educational research, not advice.",
  "tanker-cycle":
    "Ageing VLCC fleet, shipyard congestion and Atlantic-to-Asia tonne-miles vs tanker utilisation. Not advice.",
  "oil-101-demand":
    "Where oil demand sits: diesel, gasoline, petrochemicals, jet and bunkers, and why EVs displace one slice. Not advice.",
  "inventory-signals":
    "How desks read commercial vs SPR stocks, the EIA WCRNTUS2 adjustment, ex-COVID bands and JODI hubs. Not advice.",
};

export const METHODOLOGY_META_DESCRIPTION =
  "How COT Z-scores, ex-COVID stock bands, the EIA adjustment factor and spare capacity are calculated. Not advice.";

export const EIA_PREVIEW_META_DESCRIPTION =
  "API vs consensus vs five-year seasonal for the EIA WPSR due 23 Dec 2026, with SPR and CFTC context. Not advice.";
