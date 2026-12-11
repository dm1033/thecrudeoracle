import { EIA_SERIES } from "@/lib/eia";
import { FUTURES_SERIES, SPOT_SERIES } from "@/lib/curve";
import { STEO_SERIES } from "@/lib/steo";
import { getGlobalPositioningFeed } from "@/lib/cot-positioning";
import { getGlobalInventoriesFeed } from "@/lib/global-inventories";
import { getNstaUkcsFeed } from "@/lib/nsta-ukcs";
import { companyIntel, researchNotes, watchlistCompanies } from "@/lib/data";
import { isSampleInstrument } from "@/lib/sample-marks";

export interface CoverageTelemetryItem {
  id: string;
  label: string;
  value: string;
  detail: string;
  source: string;
  asOf?: string | null;
  href: string;
}

export const VERIFIED_AGENCY_FEEDS = [
  "U.S. EIA Spot & NYH Cracks (API v2)",
  "U.S. EIA Weekly Petroleum Status Report & SPR",
  "U.S. EIA Short-Term Energy Outlook (STEO)",
  "CFTC Disaggregated COT (Futures Only)",
  "ICE Futures Europe Commitments of Traders",
  "UK North Sea Transition Authority (NSTA PPRS)",
  "JODI-Oil World Database (11 Economies)",
  "Federal Reserve Economic Data (FRED Macro)",
  "GIE AGSI+ European Gas Storage",
  "GDELT Project Chokepoint News Velocity",
  "SEC EDGAR / LSE RNS / Oslo Børs Regulatory Filings",
] as const;

export const LIVE_TOOL_COUNT = 9;

export interface PlatformCoverageSummary {
  agencyFeeds: number;
  eiaSeriesCount: number;
  cotContracts: number;
  cotAsOf: string;
  jodiEconomies: number;
  jodiHubs: number;
  jodiAsOf: string;
  nstaActiveFields: number;
  nstaBasins: number;
  nstaAsOf: string;
  watchlistIssuers: number;
  companyDossiers: number;
  liveTools: number;
  researchPapers: number;
  items: CoverageTelemetryItem[];
}

/**
 * Deterministic, 100% verifiable platform scope & dataset telemetry computed
 * directly from repository feeds — never estimated or fabricated reader traffic.
 */
export function getPlatformCoverageSummary(): PlatformCoverageSummary {
  const eiaIds = new Set<string>([
    ...Object.values(EIA_SERIES).map((s) => s.seriesId),
    ...SPOT_SERIES.map((s) => s.id),
    ...FUTURES_SERIES.map((s) => s.id),
    ...STEO_SERIES.map((s) => s.id),
  ]);

  const positioning = getGlobalPositioningFeed();
  const jodi = getGlobalInventoriesFeed();
  const nsta = getNstaUkcsFeed();

  const validWatchlist = watchlistCompanies.filter(
    (c) => !isSampleInstrument([c.ticker, c.company, c.market_cap, c.investment_theme]),
  );
  const validDossiers = companyIntel.filter(
    (c) => !isSampleInstrument([c.ticker, c.company, c.description, c.latest_update]),
  );
  const publishedPapers = researchNotes.filter((n) => n.status === "published");

  const items: CoverageTelemetryItem[] = [
    {
      id: "agency-feeds",
      label: "Official Statistical Feeds",
      value: `${VERIFIED_AGENCY_FEEDS.length}`,
      detail: "EIA, CFTC, ICE Europe, JODI, UK NSTA, FRED, AGSI+, GDELT & Filings",
      source: "Multi-Agency Registry",
      href: "/data-sources",
    },
    {
      id: "eia-series",
      label: "Automated EIA API v2 Series",
      value: `${eiaIds.size}`,
      detail: "Spot benchmarks, NYH cracks, WPSR commercial + SPR, WCRNTUS2 & STEO",
      source: "U.S. EIA Open Data API",
      href: "/eia-weekly",
    },
    {
      id: "cot-contracts",
      label: "Dual CFTC & ICE COT Markets",
      value: `${positioning.contracts.length}`,
      detail: "NYMEX WTI, ICE Brent, Gasoil, RBOB, ULSD, Henry Hub & ICE Dubai 52w Z-scores",
      source: "CFTC + ICE Futures Europe",
      asOf: positioning.as_of,
      href: "/tools/positioning",
    },
    {
      id: "jodi-economies",
      label: "Global Storage Economies",
      value: `${jodi.economies.length}`,
      detail: `Closing crude & product stocks, intake & demand + ${jodi.hub_directory.length} storage hubs`,
      source: "JODI-Oil World Database",
      asOf: jodi.as_of,
      href: "/tools/global-inventories",
    },
    {
      id: "ukcs-fields",
      label: "Active UKCS Offshore Fields",
      value: `${nsta.summary.active_fields}`,
      detail: `Field & operator PPRS output across ${nsta.basins.length} UKCS basins + 78% EPL model`,
      source: "UK NSTA Open Data (OGL v3.0)",
      asOf: nsta.summary.period,
      href: "/north-sea",
    },
    {
      id: "equity-coverage",
      label: "Verified Listed Issuers",
      value: `${validWatchlist.length}`,
      detail: `Across 12 energy subsectors + ${validDossiers.length} deep-dive institutional dossiers`,
      source: "LSE RNS · SEC EDGAR · Oslo",
      href: "/company-intelligence",
    },
    {
      id: "live-tools-research",
      label: "Quant Tools & Forensics Papers",
      value: `${LIVE_TOOL_COUNT} + ${publishedPapers.length}`,
      detail: `${LIVE_TOOL_COUNT} interactive analytical tools & ${publishedPapers.length} open-access papers`,
      source: "David John Miller CEng",
      href: "/research-library",
    },
    {
      id: "machine-endpoints",
      label: "Cursor MCP & Syndication",
      value: "MCP · RSS",
      detail: "1-click Cursor IDE MCP JSON-RPC (/api/mcp), /feed.xml RSS 2.0 & /llms.txt",
      source: "Open Machine Interfaces",
      href: "/developers",
    },
  ];

  return {
    agencyFeeds: VERIFIED_AGENCY_FEEDS.length,
    eiaSeriesCount: eiaIds.size,
    cotContracts: positioning.contracts.length,
    cotAsOf: positioning.as_of,
    jodiEconomies: jodi.economies.length,
    jodiHubs: jodi.hub_directory.length,
    jodiAsOf: jodi.as_of,
    nstaActiveFields: nsta.summary.active_fields,
    nstaBasins: nsta.basins.length,
    nstaAsOf: nsta.summary.period,
    watchlistIssuers: validWatchlist.length,
    companyDossiers: validDossiers.length,
    liveTools: LIVE_TOOL_COUNT,
    researchPapers: publishedPapers.length,
    items,
  };
}
