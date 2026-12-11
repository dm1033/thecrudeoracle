import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import PresentedBy from "@/components/PresentedBy";
import SubscribeCTA from "@/components/SubscribeCTA";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import JsonLd from "@/components/JsonLd";
import { TrackOnMount } from "@/components/analytics-events";
import McpDevelopersPlayground from "@/components/McpDevelopersPlayground";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const revalidate = 7200;

export const metadata: Metadata = pageMeta(
  "Cursor MCP Server & Oil Data API",
  "Link The Crude Oracle to Cursor IDE and MCP agents in one click: EIA Brent/WTI spot, WPSR/SPR forensics, Dual CFTC/ICE COT Z-scores, JODI stocks & UKCS 78% EPL.",
  "/developers",
);

const SERVER_NAME = "the-crude-oracle";
const MCP_ENDPOINT = `${SITE.url}/api/mcp`;
const CURSOR_CONFIG_BASE64 = Buffer.from(
  JSON.stringify({ url: MCP_ENDPOINT }),
  "utf-8",
).toString("base64");
const CURSOR_DEEPLINK = `cursor://anysphere.cursor-deeplink/mcp/install?name=${encodeURIComponent(
  SERVER_NAME,
)}&config=${encodeURIComponent(CURSOR_CONFIG_BASE64)}`;

const MCP_JSON_SNIPPET = JSON.stringify(
  {
    mcpServers: {
      [SERVER_NAME]: {
        url: MCP_ENDPOINT,
      },
    },
  },
  null,
  2,
);

const TOOL_CATALOG = [
  {
    name: "get_crude_benchmarks",
    cadence: "EIA Spot · Trading Days",
    coverage: "Europe Brent (RBRTE), Cushing WTI (RWTC), Henry Hub (RNGWHHD), Brent–WTI spread & chronological print history.",
    surface: "/crude-oil-prices",
  },
  {
    name: "get_eia_wpsr_forensics",
    cadence: "Wednesdays 10:30 ET",
    coverage: "Commercial crude (WCESTUS1) + SPR (WCSSTUS1) reconciliation, Cushing/products, refinery runs & 4-week WCRNTUS2 adjustment forensics.",
    surface: "/eia-weekly",
  },
  {
    name: "get_dual_cot_positioning",
    cadence: "Fridays · 7 Benchmarks",
    coverage: "Disaggregated managed-money & producer/merchant positioning, 52-week percentiles, Z-scores & crowding regimes across CFTC and ICE.",
    surface: "/tools/positioning",
  },
  {
    name: "get_global_jodi_inventories",
    cadence: "Monthly · 11 Economies",
    coverage: "JODI-Oil closing crude & product stocks, field output, refinery intake, and demand across US, China, India, Japan, Korea, Singapore & Europe.",
    surface: "/tools/global-inventories",
  },
  {
    name: "get_ukcs_nsta_and_epl",
    cadence: "Monthly NSTA + Tax Model",
    coverage: "UKCS basin, field & listed-operator production rankings paired with the deterministic 78% EPL (30% RFCT + 10% SC + 38% EPL) FCF calculator.",
    surface: "/tools/ukcs-fiscal",
  },
  {
    name: "get_sponsorship_inventory",
    cadence: "Real-Time Inventory",
    coverage: "Category-exclusive B2B placements, Founding Market-Data Barter packages, availability status & direct Stripe booking links.",
    surface: "/advertise",
  },
] as const;

export default function DevelopersPage() {
  const apiSchema = {
    "@context": "https://schema.org",
    "@type": "WebAPI",
    name: `${SITE.name} — Stateless MCP Streamable HTTP Server`,
    description:
      "Model Context Protocol (MCP) JSON-RPC 2.0 Streamable HTTP server exposing official US EIA, CFTC, ICE Futures Europe, JODI-Oil, and UK NSTA crude oil & UKCS datasets.",
    url: `${SITE.url}/developers`,
    documentation: `${SITE.url}/.well-known/mcp.json`,
    termsOfService: `${SITE.url}/terms-of-use`,
    isAccessibleForFree: true,
    provider: {
      "@type": "Organization",
      name: SITE.name,
      url: SITE.url,
    },
  };

  return (
    <>
      <TrackOnMount name="developers_mcp_view" />
      <JsonLd data={apiSchema} />
      <PageHeader
        eyebrow="Model Context Protocol · Streamable HTTP JSON-RPC 2.0"
        title="Link The Crude Oracle to Cursor IDE"
        intro="Connect quantitative energy workflows, Python/TypeScript research notebooks, and AI coding agents directly to verified US EIA, CFTC, ICE Futures Europe, JODI-Oil, and UK NSTA datasets in one click."
      />

      <div className="container-site space-y-12 py-10">
        <McpDevelopersPlayground
          endpoint={MCP_ENDPOINT}
          deeplink={CURSOR_DEEPLINK}
          mcpConfigJson={MCP_JSON_SNIPPET}
        />

        <section aria-labelledby="tool-catalog-h">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="tool-catalog-h" className="h2">
              6 Exposed Public-Agency &amp; Fiscal MCP Tools
            </h2>
            <Link href="/data-sources" className="font-mono text-xs text-brass underline">
              Primary Statistical Sources &amp; Cadence →
            </Link>
          </div>
          <p className="mt-2 max-w-3xl text-sm text-steel-400">
            Every tool is strictly read-only, deterministic, and backed by primary public statistical authorities. Licensed exchange curves or missing prints are never fabricated.
          </p>
          <div className="mt-4 overflow-x-auto rounded-lg border border-ink-700">
            <table className="table-dark min-w-[760px]">
              <thead>
                <tr>
                  <th scope="col">MCP Tool Name</th>
                  <th scope="col">Release Cadence</th>
                  <th scope="col">Returned Payload &amp; Forensics</th>
                  <th scope="col">Web Terminal</th>
                </tr>
              </thead>
              <tbody>
                {TOOL_CATALOG.map((tool) => (
                  <tr key={tool.name}>
                    <th scope="row" className="font-mono text-xs font-semibold text-gold-400">
                      {tool.name}
                    </th>
                    <td className="whitespace-nowrap font-mono text-xs text-steel-400">{tool.cadence}</td>
                    <td className="text-steel-300">{tool.coverage}</td>
                    <td className="whitespace-nowrap">
                      <Link href={tool.surface} className="font-mono text-xs text-brass underline">
                        {tool.surface}
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="space-y-4" aria-labelledby="mcp-partner-h">
          <div className="max-w-3xl">
            <p className="eyebrow">Developer &amp; Quant Distribution</p>
            <h2 id="mcp-partner-h" className="h2 mt-1">
              Cursor MCP &amp; Quantitative Developer API Sponsorship
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-steel-400">
              Built for commodity data vendors, ETRM platforms, cloud time-series databases, and quantitative execution desks. The category-exclusive{" "}
              <code className="font-mono text-xs text-gold-400">ai-mcp-partner</code> placement attributes your brand on this hub and inside structured{" "}
              <code className="font-mono text-xs text-gold-400">sponsor_attribution</code> blocks returned by{" "}
              <code className="font-mono text-xs text-gold-400">/api/mcp</code>—governed by our{" "}
              <Link href="/editorial-policy" className="text-gold-400 underline">
                Editorial Policy
              </Link>
              .
            </p>
          </div>
          <PresentedBy
            location="developers_mcp_sponsor"
            enquireHref="/advertise#ai-mcp-partner"
          />
        </section>

        <SubscribeCTA
          heading="Quant & Crude Market Updates"
          body="Receive weekday EIA spot & stock briefings, weekly CFTC+ICE crowding Z-scores, and new MCP tool releases — 100% free."
        />
        <DisclaimerBlock />
      </div>
    </>
  );
}
