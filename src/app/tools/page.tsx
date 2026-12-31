import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import PageHeader from "@/components/PageHeader";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import { PinTool } from "@/components/MyDesk";
import SubscribeCTA from "@/components/SubscribeCTA";
import JsonLd from "@/components/JsonLd";
import { toolsCollectionLd } from "@/lib/tool-jsonld";
import { GIE_ALSI_UNAVAILABLE, GIE_STORAGE_UNAVAILABLE } from "@/lib/gie-access";

const TOOLS_META =
  "9 automated oil & gas tools built on EIA, CFTC, ICE Futures Europe, JODI-Oil, UK NSTA, FRED and GDELT data—with CSV/PNG export and UKCS 78% EPL modelling.";

export const metadata: Metadata = pageMeta(
  "Quantitative Crude Oil & Gas Data Tools",
  TOOLS_META,
  "/tools"
);

const LIVE_MODULES = [
  {
    title: "Is supply keeping up with demand?",
    approach: "Global balance",
    description: "Compare global fuel supply, demand and disruptions across agencies. The balance separates reported history from forward projections.",
    href: "/tools/balance-engine",
  },
  {
    title: "How wide are refining margins?",
    approach: "Prices & refining",
    description: "Compare Brent and WTI prices, then use the 3-2-1 crack calculator to estimate how crude costs compare with gasoline and diesel prices.",
    href: "/tools/curve-monitor",
  },
  {
    title: "How are traders positioned?",
    approach: "Futures markets",
    description: "Compare fund and producer positions across seven energy contracts. See how each reading ranks against the last 52 weeks.",
    href: "/tools/positioning",
  },
  {
    title: "Where is oil accumulating?",
    approach: "Global stocks",
    description: "Compare weekly US commercial and strategic stocks with monthly Joint Organisations Data Initiative (JODI) figures for eleven economies.",
    href: "/tools/global-inventories",
  },
  {
    title: "How does tax affect North Sea projects?",
    approach: "UK production",
    description: "Test UK Continental Shelf cash flow against the Energy Profits Levy, investment allowances and decommissioning costs. Review the model assumptions before use.",
    href: "/tools/ukcs-fiscal",
  },
  {
    title: "Which markets move together?",
    approach: "Market correlations",
    description: `Compare oil, the dollar and real yields. Review gas flows and news coverage alongside them. ${GIE_STORAGE_UNAVAILABLE} ${GIE_ALSI_UNAVAILABLE}`,
    href: "/tools/public-data-monitor",
  },
  {
    title: "Which moves stand out?",
    approach: "What changed",
    description: "Rank prices, stocks and trading positions by the size of each move relative to its own recent volatility.",
    href: "/tools/what-changed",
  },
  {
    title: "Which supply routes are in the news?",
    approach: "Shipping",
    description: "Compare news coverage of Hormuz, the Red Sea and other supply routes with the previous seven days. Coverage alone cannot measure disruption.",
    href: "/tools/supply-news",
  },
  {
    title: "How did prices move after stock reports?",
    approach: "Event study",
    description: "Review US crude inventory changes alongside later WTI and Brent spread moves. Check the sample sizes and weekly observations before drawing conclusions.",
    href: "/tools/event-study",
  },
] as const;

const SANDBOX_MODULES = [
  {
    id: 2,
    title: "Physical Flow Map (Methodology Template)",
    approach: "AIS / tanker flow schema",
    description:
      "July 2026 loading tables stay a static template. The map shows delayed AIS for hulls at or above 1 knot, so it cannot detect floating storage. A separate dwell count covers slow hulls in four boxes.",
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
        eyebrow="Free market research · 9 tools"
        title="Oil & gas tools"
        intro="Explore prices, supply and trader positions using delayed, dated public releases. Pin your most useful tools to My Desk for quick access from the dashboard or search."
      />
      <div className="container-site space-y-12 py-10">
        <section aria-labelledby="live-tools-h">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="live-tools-h" className="h2">
              Automated tools
            </h2>
            <div className="flex flex-wrap gap-x-5 text-sm font-semibold text-brass">
              <Link href="/dashboard#my-desk" className="inline-flex min-h-11 items-center hover:underline">Manage My Desk</Link>
              <Link href="/chartbook" className="inline-flex min-h-11 items-center hover:underline">Monthly chartbook →</Link>
            </div>
          </div>
          <div className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {LIVE_MODULES.map((m, index) => (
              <div key={m.href} className="card flex flex-col">
                <div className="flex items-center justify-between gap-2">
                  <span className="eyebrow">Tool {index + 1} · {m.approach}</span>
                  <PinTool href={m.href} />
                </div>
                <span className="mt-1 text-xs text-ink-secondary">Delayed official data</span>
                <h3 className="mt-2 text-base font-bold text-white">{m.title}</h3>
                <p className="mt-3 flex-1 text-sm leading-relaxed text-steel-400">{m.description}</p>
                <Link href={m.href} className="mt-4 inline-flex min-h-11 items-center text-sm font-semibold text-brass hover:underline">
                  Open {m.approach.toLowerCase()} →
                </Link>
              </div>
            ))}
          </div>
        </section>

        <section aria-labelledby="sandbox-h" className="border-t border-border-hairline pt-8">
          <div className="max-w-3xl">
            <h2 id="sandbox-h" className="h3 text-steel-300">
              Methods and examples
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
