import { NextResponse } from "next/server";
import { getPublishedPrices } from "@/lib/published-prices";
import { getEiaWeekly } from "@/lib/eia-weekly";
import { getGlobalPositioningFeed, regimeLabel } from "@/lib/cot-positioning";
import { getGlobalInventoriesFeed } from "@/lib/global-inventories";
import {
  OPERATOR_LISTING_MAP,
  computeUkcsFiscalScenario,
  getNstaUkcsFeed,
  type UkcsFiscalInput,
} from "@/lib/nsta-ukcs";
import {
  SPONSOR_SLOTS,
  getActiveSponsor,
  isSlotAvailable,
  slotArtworkMailto,
  slotCheckout,
  type SponsorSlot,
} from "@/lib/sponsor-slots";
import { PRIORITY_SPONSOR_CATEGORIES, RATE_PACKAGES } from "@/lib/rate-card";
import { DATA_DISCLAIMER_SHORT, FINANCIAL_DISCLAIMER_SHORT, SITE } from "@/lib/site";

export const dynamic = "force-dynamic";

const SERVER_NAME = "the-crude-oracle";
const SERVER_VERSION = "1.0.0";
const DEFAULT_PROTOCOL_VERSION = "2025-03-26";
const SUPPORTED_PROTOCOL_VERSIONS = new Set(["2025-06-18", "2025-03-26", "2024-11-05"]);

const MCP_ENDPOINT = `${SITE.url}/api/mcp`;
const CURSOR_CONFIG_BASE64 = Buffer.from(
  JSON.stringify({ url: MCP_ENDPOINT }),
  "utf-8",
).toString("base64");
const CURSOR_INSTALL_DEEPLINK = `cursor://anysphere.cursor-deeplink/mcp/install?name=${encodeURIComponent(
  SERVER_NAME,
)}&config=${encodeURIComponent(CURSOR_CONFIG_BASE64)}`;

const CORS_HEADERS: Record<string, string> = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Methods": "GET, POST, DELETE, OPTIONS",
  "Access-Control-Allow-Headers":
    "Content-Type, Accept, Authorization, Mcp-Session-Id, MCP-Protocol-Version, Last-Event-ID",
  "Access-Control-Expose-Headers": "Mcp-Session-Id, MCP-Protocol-Version",
  "Cache-Control": "no-store, max-age=0",
};

function resolveSponsorAttribution(preferredSlotIds: readonly string[]) {
  const candidates = preferredSlotIds
    .map((id) => SPONSOR_SLOTS.find((s) => s.id === id))
    .filter((s): s is SponsorSlot => Boolean(s));

  for (const slot of candidates) {
    const active = getActiveSponsor(slot);
    if (active) {
      return {
        status: "sponsored" as const,
        disclosure:
          "Sponsored · Advertisement — Sponsors never preview, edit, or influence public-agency figures or models.",
        slot_id: slot.id,
        slot_name: slot.name,
        partner_name: active.name,
        partner_url: active.href,
        ...(active.tagline ? { partner_tagline: active.tagline } : {}),
      };
    }
  }

  const primary = candidates[0] ?? SPONSOR_SLOTS[0];
  if (!primary) {
    return {
      status: "available_for_sponsorship" as const,
      advertise_url: `${SITE.url}/advertise`,
      contact_email: SITE.contactEmail,
    };
  }
  const checkout = slotCheckout(primary, SITE.contactEmail);
  return {
    status: "available_for_sponsorship" as const,
    slot_id: primary.id,
    slot_name: primary.name,
    placement: primary.placement,
    commercial_basis: primary.price,
    advertise_url: `${SITE.url}/advertise#${primary.id}`,
    developers_url: `${SITE.url}/developers`,
    instant_book_url: checkout.href,
  };
}

function clampInt(value: unknown, fallback: number, min: number, max: number): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(value)));
}

function numOr(value: unknown, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value) ? value : fallback;
}

const MCP_TOOLS = [
  {
    name: "get_crude_benchmarks",
    description:
      "Fetch published Brent (RBRTE), WTI (RWTC), Henry Hub (RNGWHHD), and energy desk benchmark marks, Brent-WTI spread, and recent EIA spot print history from The Crude Oracle.",
    inputSchema: {
      type: "object",
      properties: {
        tickers: {
          type: "array",
          items: { type: "string" },
          description: "Optional ticker filter such as ['BRN', 'WTI', 'HH']. Omit for all published benchmarks.",
        },
        history_days: {
          type: "integer",
          minimum: 0,
          maximum: 60,
          default: 10,
          description: "Number of recent chronological EIA Brent/WTI and Henry Hub prints to return (0-60).",
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: "Crude Oil & Gas Spot Benchmarks",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "get_eia_wpsr_forensics",
    description:
      "Fetch US EIA Weekly Petroleum Status Report (WPSR) stocks, Commercial + SPR crude reconciliation (WCESTUS1 + WCSSTUS1), refinery runs/trade flows, and 4-week WCRNTUS2 unaccounted-for crude adjustment forensics.",
    inputSchema: {
      type: "object",
      properties: {
        history_weeks: {
          type: "integer",
          minimum: 1,
          maximum: 16,
          default: 8,
          description: "Number of recent weekly observations to include for US commercial crude and WCRNTUS2 (1-16).",
        },
        include_series_history: {
          type: "boolean",
          default: false,
          description: "Set true to include full loaded million-barrel series arrays for all 5 stock lines.",
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: "EIA WPSR, SPR & WCRNTUS2 Forensics",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "get_dual_cot_positioning",
    description:
      "Fetch Dual CFTC & ICE Futures Europe Commitments of Traders (COT) managed-money and producer/merchant positioning, 52-week percentiles, Z-scores, and crowding regimes across 7 energy benchmarks.",
    inputSchema: {
      type: "object",
      properties: {
        contract_id: {
          type: "string",
          description:
            "Optional contract id or exchange filter (e.g. 'cftc-wti', 'ice-brent', 'ice-gasoil', 'cftc-rbob', 'cftc-ulsd', 'cftc-ng', 'ice-dubai', 'CFTC', 'ICE').",
        },
        crowding_only: {
          type: "boolean",
          default: false,
          description: "If true, return only stretched or crowded contracts (non-neutral 52-week Z-score regimes).",
        },
        history_weeks: {
          type: "integer",
          minimum: 0,
          maximum: 52,
          default: 6,
          description: "Trailing weekly COT history points per contract (0-52).",
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: "Dual CFTC & ICE COT Positioning Z-Scores",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "get_global_jodi_inventories",
    description:
      "Fetch JODI-Oil closing crude & product stocks, field production, refinery intake, and product demand across 11 major global economies plus the 5-hub global storage directory.",
    inputSchema: {
      type: "object",
      properties: {
        economy_code: {
          type: "string",
          description: "Optional economy code filter (e.g. 'US', 'CN', 'IN', 'JP', 'KR', 'SG', 'SA').",
        },
        region: {
          type: "string",
          description: "Optional region substring filter (e.g. 'Asia', 'Europe', 'North America', 'Middle East').",
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: "Global JODI-Oil 11-Economy Inventories",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "get_ukcs_nsta_and_epl",
    description:
      "Fetch UK Continental Shelf (UKCS) NSTA PPRS basin, operator (mapped to listed LSE/NYSE equities), and field production plus run a deterministic 78% Energy Profits Levy (30% RFCT + 10% SC + 38% EPL) post-tax free-cash-flow scenario.",
    inputSchema: {
      type: "object",
      properties: {
        top_limit: {
          type: "integer",
          minimum: 1,
          maximum: 25,
          default: 10,
          description: "Number of top UKCS operators and fields to return (1-25).",
        },
        production_kboed: {
          type: "number",
          default: 45,
          description: "Net entitlement UKCS production in kboe/d for the fiscal model.",
        },
        liquids_share: {
          type: "number",
          default: 0.6,
          description: "Liquids share of production from 0 to 1 (remainder UK NBP gas).",
        },
        brent_usd_bbl: {
          type: "number",
          description: "Realised Dated Brent price ($/bbl). Defaults to latest published Brent mark.",
        },
        gas_usd_boe: {
          type: "number",
          default: 58,
          description: "Realised UK gas price ($/boe equivalent).",
        },
        opex_usd_boe: {
          type: "number",
          default: 22,
          description: "Unit lifting and tariff operating cost ($/boe).",
        },
        capex_usd_m: {
          type: "number",
          default: 180,
          description: "Annual qualifying ring-fence capital expenditure ($m/yr).",
        },
        decom_usd_m: {
          type: "number",
          default: 40,
          description: "Annual pre-tax decommissioning expenditure ($m/yr).",
        },
        epl_rate: {
          type: "number",
          default: 0.38,
          description: "Energy Profits Levy rate (0.38 = 38% EPL -> 78% headline marginal tax rate).",
        },
        epl_uplift_rate: {
          type: "number",
          default: 0,
          description: "EPL investment allowance uplift (0.00 standard post-Nov 2024; 0.66 decarbonisation).",
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: "UKCS NSTA Production & 78% EPL Fiscal Model",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
  {
    name: "get_sponsorship_inventory",
    description:
      "List live category-exclusive B2B sponsorship placements, availability, Founding Market-Data Barter packages, and direct instant Stripe booking links across The Crude Oracle and its Cursor MCP server.",
    inputSchema: {
      type: "object",
      properties: {
        available_only: {
          type: "boolean",
          default: false,
          description: "Set true to filter to currently open sponsorship placements only.",
        },
        slot_id: {
          type: "string",
          description: "Optional slot id filter such as 'ai-mcp-partner' or 'price-board'.",
        },
      },
      additionalProperties: false,
    },
    annotations: {
      title: "Institutional B2B Sponsorship Inventory",
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
  },
] as const;

async function executeTool(name: string, args: Record<string, unknown>) {
  switch (name) {
    case "get_crude_benchmarks": {
      const feed = await getPublishedPrices();
      const historyDays = clampInt(args.history_days, 10, 0, 60);
      const tickerFilter = Array.isArray(args.tickers)
        ? new Set(
            args.tickers
              .filter((t): t is string => typeof t === "string" && t.trim().length > 0)
              .map((t) => t.trim().toUpperCase()),
          )
        : null;

      const prices = tickerFilter
        ? feed.prices.filter((p) => tickerFilter.has(p.ticker.toUpperCase()))
        : feed.prices;

      const brent = feed.prices.find((p) => p.ticker === "BRN");
      const wti = feed.prices.find((p) => p.ticker === "WTI");
      const brentWtiSpread =
        brent && wti && brent.last_updated.slice(0, 10) === wti.last_updated.slice(0, 10)
          ? {
              usd_per_bbl: Math.round((brent.price - wti.price) * 100) / 100,
              brent_usd_bbl: brent.price,
              wti_usd_bbl: wti.price,
              as_of: feed.eiaUpdated ?? brent.last_updated,
            }
          : null;

      return {
        platform: SITE.name,
        canonical_url: `${SITE.url}/crude-oil-prices`,
        eia_overlay_loaded: feed.eia,
        eia_updated: feed.eiaUpdated,
        manual_updated: feed.manualUpdated,
        brent_wti_spread: brentWtiSpread,
        benchmarks: prices,
        brent_wti_history: historyDays > 0 ? feed.brentWtiHistory.slice(-historyDays) : [],
        henry_hub_history: historyDays > 0 ? feed.henryHubHistory.slice(-historyDays) : [],
        sponsor_attribution: resolveSponsorAttribution(["ai-mcp-partner", "price-board"]),
        disclaimer: `${FINANCIAL_DISCLAIMER_SHORT} ${DATA_DISCLAIMER_SHORT}`,
      };
    }

    case "get_eia_wpsr_forensics": {
      const feed = await getEiaWeekly();
      const historyWeeks = clampInt(args.history_weeks, 8, 1, 16);
      const includeSeries = args.include_series_history === true;
      const sponsorAttribution = resolveSponsorAttribution([
        "ai-mcp-partner",
        "eia-wednesday-takeover",
        "price-board",
      ]);

      if (!feed) {
        return {
          platform: SITE.name,
          canonical_url: `${SITE.url}/eia-weekly`,
          available: false,
          reason:
            "EIA_API_KEY is not configured in this environment or the upstream EIA WPSR endpoint is temporarily unreachable. Per platform policy, no figures are fabricated.",
          source_url: "https://www.eia.gov/petroleum/supply/weekly/",
          sponsor_attribution: sponsorAttribution,
          disclaimer: `${FINANCIAL_DISCLAIMER_SHORT} ${DATA_DISCLAIMER_SHORT}`,
        };
      }

      const adj = feed.report.adjustmentForensics
        ? {
            ...feed.report.adjustmentForensics,
            recentWeeks: feed.report.adjustmentForensics.recentWeeks.slice(0, historyWeeks),
          }
        : null;

      return {
        platform: SITE.name,
        canonical_url: `${SITE.url}/eia-weekly`,
        available: true,
        cached_fallback: feed.fallback,
        week_ending: feed.report.weekEnding,
        fetched_at: feed.report.fetchedAt,
        spr_reconciliation: feed.report.sprReconciliation,
        wcrntus2_adjustment_forensics: adj,
        weekly_stocks: feed.report.lines,
        weekly_flows: feed.report.flows,
        us_commercial_crude_history: feed.report.crudeHistory.slice(0, historyWeeks),
        ...(includeSeries ? { full_series_history: feed.report.series } : {}),
        sponsor_attribution: sponsorAttribution,
        disclaimer: `${FINANCIAL_DISCLAIMER_SHORT} ${DATA_DISCLAIMER_SHORT}`,
      };
    }

    case "get_dual_cot_positioning": {
      const feed = getGlobalPositioningFeed();
      const historyWeeks = clampInt(args.history_weeks, 6, 0, 52);
      const crowdingOnly = args.crowding_only === true;
      const filterRaw = typeof args.contract_id === "string" ? args.contract_id.trim().toLowerCase() : "";

      let contracts = feed.contracts;
      if (filterRaw) {
        contracts = contracts.filter(
          (c) =>
            c.id.toLowerCase() === filterRaw ||
            c.code.toLowerCase() === filterRaw ||
            c.exchange.toLowerCase().includes(filterRaw) ||
            c.instrument.toLowerCase().includes(filterRaw),
        );
      }
      if (crowdingOnly) {
        contracts = contracts.filter((c) => c.crowding_regime !== "neutral");
      }

      return {
        platform: SITE.name,
        canonical_url: `${SITE.url}/tools/positioning`,
        as_of: feed.as_of,
        fetched_utc: feed.fetched_utc,
        methodology: feed.methodology,
        contract_count: contracts.length,
        contracts: contracts.map((c) => ({
          ...c,
          crowding_label: regimeLabel(c.crowding_regime),
          history: historyWeeks > 0 ? c.history.slice(-historyWeeks) : [],
        })),
        sponsor_attribution: resolveSponsorAttribution([
          "ai-mcp-partner",
          "positioning-friday-partner",
          "price-board",
        ]),
        disclaimer: `${FINANCIAL_DISCLAIMER_SHORT} ${DATA_DISCLAIMER_SHORT}`,
      };
    }

    case "get_global_jodi_inventories": {
      const feed = getGlobalInventoriesFeed();
      const codeFilter = typeof args.economy_code === "string" ? args.economy_code.trim().toUpperCase() : "";
      const regionFilter = typeof args.region === "string" ? args.region.trim().toLowerCase() : "";

      let economies = feed.economies;
      if (codeFilter) {
        economies = economies.filter((e) => e.code.toUpperCase() === codeFilter);
      }
      if (regionFilter) {
        economies = economies.filter((e) => e.region.toLowerCase().includes(regionFilter));
      }

      return {
        platform: SITE.name,
        canonical_url: `${SITE.url}/tools/global-inventories`,
        as_of: feed.as_of,
        fetched_utc: feed.fetched_utc,
        source_name: feed.source_name,
        source_url: feed.source_url,
        note: feed.note,
        economy_count: economies.length,
        economies,
        hub_directory: feed.hub_directory,
        sponsor_attribution: resolveSponsorAttribution(["ai-mcp-partner", "eia-wednesday-takeover"]),
        disclaimer: `${FINANCIAL_DISCLAIMER_SHORT} ${DATA_DISCLAIMER_SHORT}`,
      };
    }

    case "get_ukcs_nsta_and_epl": {
      const nsta = getNstaUkcsFeed();
      const topLimit = clampInt(args.top_limit, 10, 1, 25);

      let defaultBrent = 75;
      if (typeof args.brent_usd_bbl !== "number") {
        const prices = await getPublishedPrices();
        const brentMark = prices.prices.find((p) => p.ticker === "BRN");
        if (brentMark && Number.isFinite(brentMark.price)) defaultBrent = brentMark.price;
      }

      const fiscalInput: UkcsFiscalInput = {
        productionKboed: numOr(args.production_kboed, 45),
        liquidsShare: numOr(args.liquids_share, 0.6),
        brentUsdBbl: numOr(args.brent_usd_bbl, defaultBrent),
        gasUsdBoe: numOr(args.gas_usd_boe, 58),
        opexUsdBoe: numOr(args.opex_usd_boe, 22),
        capexUsdM: numOr(args.capex_usd_m, 180),
        decomUsdM: numOr(args.decom_usd_m, 40),
        eplRate: numOr(args.epl_rate, 0.38),
        eplUpliftRate: numOr(args.epl_uplift_rate, 0),
      };
      const fiscalScenario = computeUkcsFiscalScenario(fiscalInput);

      return {
        platform: SITE.name,
        canonical_urls: [`${SITE.url}/north-sea`, `${SITE.url}/tools/ukcs-fiscal`],
        as_of: nsta.as_of,
        fetched_utc: nsta.fetched_utc,
        source_name: nsta.source_name,
        source_url: nsta.source_url,
        licence: nsta.licence,
        basin_summary: nsta.summary,
        basins: nsta.basins,
        top_operators: nsta.top_operators.slice(0, topLimit).map((op) => ({
          ...op,
          listed_equity: OPERATOR_LISTING_MAP[op.operator_group] ?? null,
        })),
        top_fields: nsta.top_fields.slice(0, topLimit),
        recent_monthly_history: nsta.monthly_history.slice(-12),
        epl_fiscal_scenario: {
          assumptions: fiscalInput,
          results: fiscalScenario,
        },
        sponsor_attribution: resolveSponsorAttribution([
          "ai-mcp-partner",
          "ukcs-basin-partner",
          "price-board",
        ]),
        disclaimer: `${FINANCIAL_DISCLAIMER_SHORT} ${DATA_DISCLAIMER_SHORT}`,
      };
    }

    case "get_sponsorship_inventory": {
      const availableOnly = args.available_only === true;
      const slotFilter = typeof args.slot_id === "string" ? args.slot_id.trim() : "";

      let slots = SPONSOR_SLOTS;
      if (slotFilter) slots = slots.filter((s) => s.id === slotFilter);
      if (availableOnly) slots = slots.filter((s) => isSlotAvailable(s));

      return {
        platform: SITE.name,
        advertise_url: `${SITE.url}/advertise`,
        preview_studio_url: `${SITE.url}/advertise#preview-studio`,
        onboarding_portal_url: `${SITE.url}/payment/success#onboarding`,
        media_kit_url: `${SITE.url}/media-kit`,
        developers_url: `${SITE.url}/developers`,
        enquiry_endpoint: `${SITE.url}/api/sponsor-enquiry`,
        onboarding_endpoint: `${SITE.url}/api/sponsor-onboarding`,
        contact_email: SITE.contactEmail,
        editorial_firewall_policy: `${SITE.url}/editorial-policy`,
        total_slots_returned: slots.length,
        slots: slots.map((slot) => {
          const checkout = slotCheckout(slot, SITE.contactEmail);
          const active = getActiveSponsor(slot);
          return {
            id: slot.id,
            name: slot.name,
            description: slot.description,
            placement: slot.placement,
            price: slot.price,
            period: slot.period,
            available: isSlotAvailable(slot),
            active_sponsor: active,
            slot_url: `${SITE.url}/advertise#${slot.id}`,
            book_or_enquire_url: checkout.href,
            instant_stripe_checkout: checkout.external,
            onboarding_url: `${SITE.url}/payment/success?slot=${encodeURIComponent(slot.id)}#onboarding`,
            send_artwork_mailto: slotArtworkMailto(slot, SITE.contactEmail),
          };
        }),
        founding_packages: RATE_PACKAGES,
        priority_b2b_categories: PRIORITY_SPONSOR_CATEGORIES,
        sponsor_attribution: resolveSponsorAttribution(["ai-mcp-partner", "price-board"]),
      };
    }

    default:
      throw new UnknownToolError(name);
  }
}

class UnknownToolError extends Error {
  constructor(toolName: string) {
    super(`Unknown MCP tool '${toolName}'. Call tools/list to inspect available tools.`);
    this.name = "UnknownToolError";
  }
}

interface JsonRpcRequest {
  jsonrpc?: unknown;
  id?: string | number | null;
  method?: unknown;
  params?: unknown;
}

async function handleJsonRpcMessage(msg: unknown): Promise<Record<string, unknown> | null> {
  if (!msg || typeof msg !== "object" || Array.isArray(msg)) {
    return {
      jsonrpc: "2.0",
      id: null,
      error: { code: -32600, message: "Invalid Request: expected JSON-RPC 2.0 object." },
    };
  }

  const req = msg as JsonRpcRequest;
  const hasId = "id" in req && req.id !== undefined;
  const id = req.id ?? null;

  if (req.jsonrpc !== "2.0" || typeof req.method !== "string") {
    return {
      jsonrpc: "2.0",
      id,
      error: { code: -32600, message: "Invalid Request: jsonrpc must be '2.0' and method must be a string." },
    };
  }

  const method = req.method;
  const params =
    req.params && typeof req.params === "object" && !Array.isArray(req.params)
      ? (req.params as Record<string, unknown>)
      : {};

  if (!hasId && method.startsWith("notifications/")) {
    return null;
  }
  if (method === "notifications/initialized") {
    return hasId ? { jsonrpc: "2.0", id, result: {} } : null;
  }

  if (method === "initialize") {
    const requested = typeof params.protocolVersion === "string" ? params.protocolVersion : "";
    const negotiated = SUPPORTED_PROTOCOL_VERSIONS.has(requested) ? requested : DEFAULT_PROTOCOL_VERSION;
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: negotiated,
        capabilities: {
          tools: { listChanged: false },
        },
        serverInfo: {
          name: SERVER_NAME,
          version: SERVER_VERSION,
        },
        instructions:
          "Institutional crude oil benchmarks, US EIA WPSR/SPR & WCRNTUS2 forensics, Dual CFTC & ICE COT 52-week Z-scores, JODI 11-economy stocks, UKCS NSTA & 78% EPL fiscal modelling, and B2B sponsorship inventory from The Crude Oracle (https://www.thecrudeoracle.com). Factual public-agency data only — never financial advice.",
      },
    };
  }

  if (method === "ping") {
    return { jsonrpc: "2.0", id, result: {} };
  }

  if (method === "tools/list") {
    return {
      jsonrpc: "2.0",
      id,
      result: {
        tools: MCP_TOOLS,
      },
    };
  }

  if (method === "tools/call") {
    const toolName = typeof params.name === "string" ? params.name.trim() : "";
    if (!toolName) {
      return {
        jsonrpc: "2.0",
        id,
        error: { code: -32602, message: "Invalid params: 'name' is required for tools/call." },
      };
    }
    const toolArgs =
      params.arguments && typeof params.arguments === "object" && !Array.isArray(params.arguments)
        ? (params.arguments as Record<string, unknown>)
        : {};

    try {
      const payload = await executeTool(toolName, toolArgs);
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [
            {
              type: "text",
              text: JSON.stringify(payload, null, 2),
            },
          ],
          structuredContent: payload,
          isError: false,
        },
      };
    } catch (err) {
      if (err instanceof UnknownToolError) {
        return {
          jsonrpc: "2.0",
          id,
          error: { code: -32602, message: err.message },
        };
      }
      const detail = err instanceof Error ? err.message : "Tool execution failed.";
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify({ error: detail }) }],
          isError: true,
        },
      };
    }
  }

  if (!hasId) return null;

  return {
    jsonrpc: "2.0",
    id,
    error: { code: -32601, message: `Method not found: '${method}'.` },
  };
}

export async function OPTIONS() {
  return new Response(null, { status: 204, headers: CORS_HEADERS });
}

export async function DELETE() {
  return new Response(null, { status: 200, headers: CORS_HEADERS });
}

export async function GET(req: Request) {
  const url = new URL(req.url);
  const forceDiscovery = url.searchParams.get("format") === "discovery";
  const accept = (req.headers.get("accept") ?? "").toLowerCase();

  if (
    !forceDiscovery &&
    accept.includes("text/event-stream") &&
    !accept.includes("application/json") &&
    !accept.includes("text/html") &&
    !accept.includes("*/*")
  ) {
    return new Response(null, {
      status: 405,
      headers: {
        ...CORS_HEADERS,
        Allow: "POST, OPTIONS, DELETE",
      },
    });
  }

  return NextResponse.json(
    {
      name: SERVER_NAME,
      title: `${SITE.name} — Institutional Crude Oil & UKCS MCP Server`,
      version: SERVER_VERSION,
      transport: "streamable-http",
      stateless: true,
      endpoint: MCP_ENDPOINT,
      well_known_discovery: `${SITE.url}/.well-known/mcp.json`,
      developers_hub: `${SITE.url}/developers`,
      protocol_versions: Array.from(SUPPORTED_PROTOCOL_VERSIONS),
      cursor_install_deeplink: CURSOR_INSTALL_DEEPLINK,
      cursor_mcp_json: {
        mcpServers: {
          [SERVER_NAME]: {
            url: MCP_ENDPOINT,
          },
        },
      },
      tools: MCP_TOOLS.map((t) => ({
        name: t.name,
        title: t.annotations.title,
        description: t.description,
        inputSchema: t.inputSchema,
      })),
      sponsor_attribution: resolveSponsorAttribution(["ai-mcp-partner", "price-board"]),
      disclaimer: `${FINANCIAL_DISCLAIMER_SHORT} ${DATA_DISCLAIMER_SHORT}`,
    },
    { headers: CORS_HEADERS },
  );
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json(
      {
        jsonrpc: "2.0",
        id: null,
        error: { code: -32700, message: "Parse error: invalid JSON body." },
      },
      { status: 400, headers: CORS_HEADERS },
    );
  }

  if (Array.isArray(body)) {
    if (body.length === 0) {
      return NextResponse.json(
        {
          jsonrpc: "2.0",
          id: null,
          error: { code: -32600, message: "Invalid Request: empty JSON-RPC batch." },
        },
        { status: 400, headers: CORS_HEADERS },
      );
    }
    const results = (await Promise.all(body.map((item) => handleJsonRpcMessage(item)))).filter(
      (item): item is Record<string, unknown> => item !== null,
    );
    if (results.length === 0) {
      return new Response(null, { status: 202, headers: CORS_HEADERS });
    }
    return NextResponse.json(results, { headers: CORS_HEADERS });
  }

  const response = await handleJsonRpcMessage(body);
  if (response === null) {
    return new Response(null, { status: 202, headers: CORS_HEADERS });
  }
  const status =
    response.error &&
    typeof response.error === "object" &&
    (response.error as { code?: number }).code === -32600
      ? 400
      : 200;
  return NextResponse.json(response, { status, headers: CORS_HEADERS });
}
