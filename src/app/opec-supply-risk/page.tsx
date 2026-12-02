import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import PageHeader from "@/components/PageHeader";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import GooglePreferredSource from "@/components/GooglePreferredSource";
import SubscribeCTA from "@/components/SubscribeCTA";
import { DataCardGrid } from "@/components/DataCardView";
import { getDashboardCards } from "@/lib/dashboard-cards";
import { STEO_SPARE_CAPACITY_METHODOLOGY_NOTE } from "@/lib/steo";
import FAQ from "@/components/FAQ";

export const metadata: Metadata = pageMeta(
  "OPEC Spare Capacity & STEO Outages",
  "OPEC crude production, effective spare capacity (COPS_OPEC), unplanned outages (PADI_OPEC), UAE May 2026 exit forensics, US stocks and chokepoint news velocity.",
  "/opec-supply-risk"
);

const FAQ_ITEMS = [
  {
    q: "Why does EIA STEO show OPEC surplus capacity near 0.00–0.02 mb/d in 2026?",
    a: STEO_SPARE_CAPACITY_METHODOLOGY_NOTE,
  },
  {
    q: "Why does OPEC+ matter so much for oil prices?",
    a: "OPEC+ controls the majority of the world's effective spare production capacity. Its decisions to withhold or return barrels set the marginal balance of the market, which is why ministerial meetings, quota compliance and transit-corridor security are first-order price events.",
  },
  {
    q: "How do you track supply disruptions without inventing a subjective risk rating?",
    a: "This page publishes verified public agency series only: OPEC crude production (COPR_OPEC), effective surplus capacity (COPS_OPEC) and unplanned supply outages (PADI_OPEC, PADI_NONOPEC) from the EIA Short-Term Energy Outlook, US commercial and SPR stocks from the EIA WPSR, JODI monthly national closing stocks, and a quantitative GDELT news-coverage index across Hormuz, Red Sea and Suez.",
  },
];

export const revalidate = 7200;

export default async function OpecSupplyRiskPage() {
  const cards = await getDashboardCards();
  const news = cards.context.filter((card) => card.id === "supply-news");
  return (
    <>
      <PageHeader
        eyebrow="Supply Side · Automated STEO & Chokepoint Monitor"
        title="OPEC / Supply Risk"
        intro="Automated monthly EIA STEO OPEC production, effective surplus capacity and unplanned disruption series alongside weekly US stocks and GDELT chokepoint coverage. Zero manual risk scores."
      />
      <div className="container-site space-y-10 py-10">
        <div
          data-speakable="summary"
          className="rounded-lg border border-border-hairline bg-surface-1 px-4 py-3 text-xs leading-relaxed text-steel-300"
        >
          <strong className="text-white">Executive Summary:</strong> Tracks monthly EIA Short-Term Energy Outlook OPEC crude production (<code className="font-mono text-brass">COPR_OPEC</code>), 30/90-day deliverable surplus capacity (<code className="font-mono text-brass">COPS_OPEC</code>), unplanned supply disruptions (<code className="font-mono text-brass">PADI_OPEC</code>) and GDELT maritime chokepoint news velocity.
        </div>

        <section
          aria-labelledby="anomaly-h"
          className="rounded-lg border border-gold-600/50 bg-ink-900 p-5 sm:p-6"
        >
          <p className="eyebrow">Forensic Methodology Note · 2026 Spare Capacity Accounting</p>
          <h2 id="anomaly-h" className="mt-1 text-lg font-semibold text-white">
            Why EIA OPEC Surplus Capacity (COPS_OPEC) Reads ~0.00–0.02 mb/d
          </h2>
          <p className="mt-2 max-w-4xl text-sm leading-relaxed text-steel-300">
            {STEO_SPARE_CAPACITY_METHODOLOGY_NOTE}
          </p>
          <div className="mt-4 flex flex-wrap gap-3 text-xs">
            <Link
              href="/research-library/opec-spare-capacity-forensics-2026"
              className="font-semibold text-gold-400 underline hover:text-gold-300"
            >
              Read full forensic brief: UAE Exit &amp; Hormuz Shut-In Accounting →
            </Link>
            <Link
              href="/tools/balance-engine"
              className="font-semibold text-steel-300 underline hover:text-white"
            >
              Open Global Balance Engine (Observed vs. STEO Forecast) →
            </Link>
          </div>
        </section>

        <figure className="overflow-hidden rounded-lg border border-ink-700">
          <div className="relative aspect-[21/9]">
            <Image
              src="/images/tanker-intelligence.png"
              alt="Crude oil tanker under way with global trade-route and chokepoint data overlaid"
              fill
              priority
              sizes="100vw"
              className="object-cover"
            />
          </div>
          <figcaption className="border-t border-ink-700 bg-ink-900 p-3 text-xs text-steel-500">
            Physical flows verify headline quotas: waterborne exports, chokepoint transit and JODI/EIA stock changes
            reconcile actual supply reaching refineries.
          </figcaption>
        </figure>

        <section aria-labelledby="supply-h">
          <h2 id="supply-h" className="h2">
            Automated supply, spare capacity &amp; outage figures
          </h2>
          <p className="mt-1 text-sm text-steel-500">
            US stocks from the weekly EIA WPSR; OPEC production, surplus capacity and unplanned disruptions from the
            latest estimated month of the EIA Short-Term Energy Outlook (forecast months excluded from headline cards).
          </p>
          <DataCardGrid
            cards={cards.supply}
            empty="Automated EIA supply and STEO outage figures are not loaded in this environment. No stale manual card is shown in their place."
          />
        </section>

        <section aria-labelledby="rig-h" className="card">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="rig-h" className="h3">
              Upstream drilling activity &amp; global hub verification
            </h2>
            <span className="font-mono text-[11px] text-steel-500">Fridays 13:00 ET · Monthly JODI</span>
          </div>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-steel-400">
            North American rotary rig counts are published every Friday at 13:00 ET by{" "}
            <a
              href="https://rigcount.bakerhughes.com/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-gold-400 underline hover:text-gold-300"
            >
              Baker Hughes
            </a>{" "}
            (proprietary redistribution terms apply; see the{" "}
            <Link href="/calendar" className="text-gold-400 underline hover:text-gold-300">
              Release Calendar
            </Link>{" "}
            for exact Friday timestamps). National crude production and closing stocks for Saudi Arabia, UAE, China,
            India and the United States are tracked automatically via JODI on{" "}
            <Link href="/tools/global-inventories" className="text-gold-400 underline hover:text-gold-300">
              4-Hub Global Inventories
            </Link>
            .
          </p>
        </section>

        <section aria-labelledby="news-h">
          <h2 id="news-h" className="h2">
            Supply-route news coverage (GDELT DOC 2.0)
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-steel-500">
            Share of worldwide English-language online news covering Strait of Hormuz, Bab el-Mandeb, Red Sea tankers,
            Suez Canal, OPEC quotas and Libyan oilfields relative to its trailing 7-day average.
          </p>
          <DataCardGrid cards={news} empty="News coverage: not loaded." />
        </section>

        <GooglePreferredSource location="opec_supply_risk" />
        <FAQ items={FAQ_ITEMS} />
        <SubscribeCTA
          heading="Get the morning note"
          body="The latest EIA prices, stock reconciliations and supply-side updates — 100% free, with sources and dates."
        />
        <DisclaimerBlock />
      </div>
    </>
  );
}
