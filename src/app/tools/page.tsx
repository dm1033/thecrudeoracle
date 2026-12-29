import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import PageHeader from "@/components/PageHeader";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import SubscribeCTA from "@/components/SubscribeCTA";
import JsonLd from "@/components/JsonLd";
import { toolsCollectionLd } from "@/lib/tool-jsonld";
import { GIE_STORAGE_UNAVAILABLE } from "@/lib/gie-access";

const TOOLS_META =
  "9 automated oil & gas tools built on EIA, CFTC, ICE Futures Europe, JODI-Oil, UK NSTA, FRED and GDELT data—with CSV/PNG export and UKCS 78% EPL modelling.";

export const metadata: Metadata = pageMeta(
  "Quantitative Crude Oil & Gas Data Tools",
  TOOLS_META,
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
      "EIA spot benchmarks and stocks, CFTC/ICE positioning, Federal Reserve dollar and real-yield correlations, ENTSOG nominations, and GDELT news volume. EU gas storage (GIE AGSI+) and EU LNG send-out (GIE ALSI) are currently unavailable.",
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
      "July 2026 loading tables stay a static template. The live map is delayed AIS for hulls at or above 1 knot, so it cannot detect floating storage. A separate dwell count covers slow hulls in four boxes.",
    href: "/tools/flow-map",
  },
  {
    id: 4,
    title: "News-to-Barrels Sizing Framework (Template)",
    approach: "Outage barrel-sizing taxonomy",
    description:
      "July 2026 manual template. kb/d figures were typed into that template. GDELT media counts are not barrel estimates.",
    href: "/tools/news-to-barrels",
  },
  {
    id: 6,
    title: "Structured Hypothesis Ledger (Template)",
    approach: "Falsifiable research documentation",
    description:
      "July 2026 schema only. There is no saved ledger, and the invalidation lines are not checked against EIA, stocks or COT z-scores.",
    href: "/tools/hypothesis-builder",
  },
] as const;

export default function ToolsPage() {
  return (
    <>
      <JsonLd
        data={toolsCollectionLd(
          LIVE_MODULES.map((module) => ({ name: module.title, path: module.href })),
        )}
      />
      <PageHeader
        eyebrow="Institutional Analytics Suite · 9 tools"
        title="Quantitative Oil & Gas Toolkit"
        intro={`9 tools updated on official release cadences from delayed official EIA, CFTC, ICE Futures Europe, FRED, JODI-Oil, GDELT and UK NSTA public feeds—each featuring verifiable timestamps and CSV/PNG data export. ${GIE_STORAGE_UNAVAILABLE}`}
      />
      <div className="container-site space-y-12 py-10">
        <section aria-labelledby="live-tools-h">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="live-tools-h" className="h2">
              Automated tools
            </h2>
            <Link href="/chartbook" className="font-mono text-xs text-gold-400 underline">
              Printable Monthly Chartbook →
            </Link>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {LIVE_MODULES.map((m, index) => (
              <div key={m.href} className="card flex flex-col border-gold-600/50">
                <div className="flex items-center justify-between gap-2">
                  <span className="eyebrow">Tool {index + 1}</span>
                  <span className="rounded bg-gain/15 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-gain">
                    Delayed official data
                  </span>
                </div>
                <h3 className="mt-2 text-base font-bold text-white">{m.title}</h3>
                <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-steel-500">
                  {m.approach}
                </p>
                <p className="mt-3 flex-1 text-xs leading-relaxed text-steel-400">{m.description}</p>
                <Link href={m.href} className="btn-primary mt-5 w-full text-xs">
                  Open tool →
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
              The three reference templates below preserve July 2026 taxonomy schemas for AIS vessel tracking, outage sizing, and hypothesis falsification where commercial redistribution feeds are not attached. They are separated from the delayed official-data tools so archived examples never mix with current market data.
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

        <SubscribeCTA
          heading="Open-Access Institutional Tools & 25-Company Coverage"
          body="All 9 data tools, CSV/PNG chart exports, the 25-company equity watchlist, and the daily multi-agency briefing are free to access."
        />
        <DisclaimerBlock />
      </div>
    </>
  );
}
