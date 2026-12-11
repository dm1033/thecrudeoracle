import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import PageHeader from "@/components/PageHeader";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import PresentedBy from "@/components/PresentedBy";
import SubscribeCTA from "@/components/SubscribeCTA";

export const metadata: Metadata = pageMeta(
  "Quantitative Crude Oil & Gas Data Tools",
  "9 automated oil & gas tools built on EIA, CFTC, ICE Futures Europe, JODI-Oil, UK NSTA, FRED and GIE AGSI+ data—with CSV/PNG export and UKCS 78% EPL modelling.",
  "/tools"
);

const LIVE_MODULES = [
  {
    id: 1,
    title: "Global Balance Engine & Agency Matrix",
    approach: "Fundamental / balance desks",
    description:
      "World liquid fuels supply, demand, OPEC unplanned disruptions (PADI_OPEC) and OECD commercial stocks from EIA STEO—split cleanly into Observed History vs. Forward Projections alongside a Three-Agency (EIA / IEA / OPEC) comparison matrix.",
    href: "/tools/balance-engine",
  },
  {
    id: 3,
    title: "Curve, Spreads, Cracks & Physical Linkages",
    approach: "Curve / relative-value & refining desks",
    description:
      "EIA Brent & WTI spot spreads, New York Harbor gasoline/ULSD 3-2-1 cracks, interactive crack calculator, pluggable M1–M12 forward strip engine, and physical linkage primers for Dated Brent CFDs, Brent–Dubai EFS and WTI Midland.",
    href: "/tools/curve-monitor",
  },
  {
    id: 5,
    title: "Dual CFTC & ICE Positioning Engine",
    approach: "Macro / CTA / flow desks",
    description:
      "52-week disaggregated managed-money & producer/merchant positioning across 7 global energy contracts: NYMEX WTI, ICE Brent, ICE Gasoil, RBOB, ULSD, Henry Hub and ICE Dubai 1st Line—with exact 52-week percentiles and Z-scores.",
    href: "/tools/positioning",
  },
  {
    id: 9,
    title: "Global 4-Hub & JODI Inventory Tracker",
    approach: "Physical / global storage analysts",
    description:
      "Cross-hub global petroleum inventory monitor uniting weekly US EIA commercial + SPR stocks with JODI-Oil closing crude & product stocks, refinery intake, and demand across 11 major economies (US, China, India, Japan, Korea, Singapore, Europe & Gulf).",
    href: "/tools/global-inventories",
  },
  {
    id: 12,
    title: "UKCS Ring-Fence & 78% EPL Fiscal Model",
    approach: "Energy equity & North Sea M&A analysts",
    description:
      "Interactive UK Continental Shelf upstream tax and free-cash-flow model covering 30% RFCT, 10% Supplementary Charge, 38% Energy Profits Levy (78% marginal rate), 100% FYA / 66% electrification capex shields, and decommissioning sensitivity.",
    href: "/tools/ukcs-fiscal",
  },
  {
    id: 11,
    title: "Public Data & Macro Correlation Monitor",
    approach: "Cross-asset macro desks",
    description:
      "EIA spot benchmarks and stocks, CFTC/ICE positioning, Federal Reserve Broad USD & 10Y TIPS real yields (with 30-day and 60-day rolling crude correlations), GIE AGSI+ EU gas storage, and GDELT chokepoint news velocity.",
    href: "/tools/public-data-monitor",
  },
  {
    id: 8,
    title: "What Changed (Cross-Market Z-Score Screen)",
    approach: "Morning risk & decision screen",
    description:
      "Latest moves across crude benchmarks, US inventories, speculative positioning, the US dollar and real yields ranked objectively by standard-deviation magnitude against each series' own trailing volatility.",
    href: "/tools/what-changed",
  },
  {
    id: 7,
    title: "Supply-Route & Chokepoint News Monitor",
    approach: "Maritime / geopolitical watchers",
    description:
      "High-frequency GDELT global media volume tracking Strait of Hormuz, Bab el-Mandeb / Red Sea, Suez Canal, OPEC+ quotas and Libyan export terminals against trailing 7-day baselines.",
    href: "/tools/supply-news",
  },
  {
    id: 10,
    title: "EIA Stock Report Event Study",
    approach: "Quantitative / event-driven researchers",
    description:
      "Empirical post-release WTI and Brent–WTI drift following top-decile US crude stock builds and draws across 5+ years of historical EIA WPSR Wednesdays, complete with sample sizes and week-by-week tables.",
    href: "/tools/event-study",
  },
] as const;

const SANDBOX_MODULES = [
  {
    id: 2,
    title: "Physical Flow Map (Methodology Template)",
    approach: "AIS / tanker flow schema",
    description:
      "Static July 2026 methodology template illustrating how AIS VLCC/Suezmax loadings and discharge anomalies are structured when paired with a commercial maritime transponder license.",
    href: "/tools/flow-map",
  },
  {
    id: 4,
    title: "News-to-Barrels Sizing Framework (Template)",
    approach: "Outage barrel-sizing taxonomy",
    description:
      "Static July 2026 methodology template demonstrating how refinery fire, pipeline and port outage headlines are mapped into gross/net kb/d duration bands.",
    href: "/tools/news-to-barrels",
  },
  {
    id: 6,
    title: "Structured Hypothesis Ledger (Template)",
    approach: "Falsifiable research documentation",
    description:
      "Static July 2026 methodology template showing institutional thesis logging with explicit pre-committed invalidation criteria (never trading advice).",
    href: "/tools/hypothesis-builder",
  },
] as const;

export default function ToolsPage() {
  return (
    <>
      <PageHeader
        eyebrow="Institutional Analytics Suite · 9 Live Modules"
        title="Quantitative Oil & Gas Toolkit"
        intro="9 live automated analytical modules powered by official EIA, CFTC, ICE Futures Europe, FRED, JODI-Oil, GIE AGSI+, GDELT and UK NSTA public feeds—each featuring verifiable timestamps and CSV/PNG data export."
      />
      <div className="container-site space-y-12 py-10">
        <section aria-labelledby="live-tools-h">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="live-tools-h" className="h2">
              Live Automated Modules
            </h2>
            <Link href="/chartbook" className="font-mono text-xs text-gold-400 underline">
              Printable Monthly Chartbook →
            </Link>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {LIVE_MODULES.map((m) => (
              <div key={m.id} className="card flex flex-col border-gold-600/50">
                <div className="flex items-center justify-between gap-2">
                  <span className="eyebrow">Module {m.id}</span>
                  <span className="rounded bg-gain/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-gain">
                    Live Public Feed
                  </span>
                </div>
                <h3 className="mt-2 text-base font-bold text-white">{m.title}</h3>
                <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-steel-500">
                  {m.approach}
                </p>
                <p className="mt-3 flex-1 text-xs leading-relaxed text-steel-400">{m.description}</p>
                <Link href={m.href} className="btn-primary mt-5 w-full text-xs">
                  Launch Module {m.id} →
                </Link>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="sandbox-h" className="border-t border-border-hairline pt-8">
          <div className="max-w-3xl">
            <h2 id="sandbox-h" className="h3 text-steel-300">
              Methodology Sandbox (Static Reference Schemas)
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-steel-500">
              The three reference templates below preserve July 2026 taxonomy schemas for AIS vessel tracking, outage sizing, and hypothesis falsification where commercial redistribution feeds are not attached. They are separated from live tools so archived examples never mix with current market data.
            </p>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-3">
            {SANDBOX_MODULES.map((m) => (
              <div key={m.id} className="card flex flex-col border-border-hairline opacity-85">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-[10px] uppercase text-steel-500">Sandbox {m.id}</span>
                  <span className="rounded bg-steel-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-steel-400">
                    Static Schema
                  </span>
                </div>
                <h3 className="mt-2 text-sm font-semibold text-steel-200">{m.title}</h3>
                <p className="mt-2 flex-1 text-xs leading-relaxed text-steel-500">{m.description}</p>
                <Link href={m.href} className="btn-secondary mt-4 w-full text-xs">
                  Inspect Schema →
                </Link>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-brass/50 bg-surface-1 p-6">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
            <div className="space-y-1">
              <p className="eyebrow">Model Context Protocol · Cursor IDE &amp; Quant Workflows</p>
              <h2 className="h3 text-white">Connect All 6 Core Agency Feeds Directly to Cursor IDE</h2>
              <p className="max-w-2xl text-xs leading-relaxed text-steel-400">
                Query EIA Brent/WTI spot &amp; WPSR/SPR forensics, Dual CFTC+ICE COT Z-scores, JODI 11-economy stocks, and the 78% EPL UKCS fiscal calculator directly inside Cursor Agent over stateless MCP Streamable HTTP (<code className="font-mono text-gold-400">/api/mcp</code>).
              </p>
            </div>
            <Link href="/developers" className="btn-primary shrink-0 text-xs">
              Link to Cursor IDE →
            </Link>
          </div>
        </section>

        <PresentedBy location="tools_hub_sponsor" enquireHref="/advertise#ai-mcp-partner" />

        <SubscribeCTA
          heading="Open-Access Institutional Tools & 25-Company Coverage"
          body="All 9 live data modules, CSV/PNG chart exports, the 25-company equity watchlist, and the daily multi-agency briefing are free to access."
        />
        <DisclaimerBlock />
      </div>
    </>
  );
}
