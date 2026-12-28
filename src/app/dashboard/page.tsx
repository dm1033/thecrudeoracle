import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { watchlistCompanies } from "@/lib/data";
import MarketCard from "@/components/MarketCard";
import MyDesk from "@/components/MyDesk";
import ReleaseStatusStrip from "@/components/ReleaseStatusStrip";
import { DataCardGrid } from "@/components/DataCardView";
import { getDashboardCards } from "@/lib/dashboard-cards";
import BottomLineCard from "@/components/BottomLineCard";
import PageHeader from "@/components/PageHeader";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import GooglePreferredSource from "@/components/GooglePreferredSource";
import JsonLd from "@/components/JsonLd";
import PriceFreshness from "@/components/PriceFreshness";
import { getPublishedPrices } from "@/lib/published-prices";
import { isSampleInstrument } from "@/lib/sample-marks";
import { BrentWtiChart, HenryHubChart } from "@/components/charts/Charts";
import SeasonalChart from "@/components/viz/SeasonalChart";
import SpotSpreadTerminal from "@/components/viz/SpotSpreadTerminal";
import { getEiaSeasonalSuite, latestSeasonalPrint } from "@/lib/eia-seasonal";
import { fiveYearForTicker } from "@/lib/five-year";
import { getHistoricalSpotSeries } from "@/lib/historical-feed";
import { storedReleaseDates } from "@/lib/release-status";
import { priceFigureShown } from "@/lib/price-stamp";
import SubscribeCTA from "@/components/SubscribeCTA";
import EiaPreviewLink from "@/components/EiaPreviewLink";
import SectionJumpBar from "@/components/SectionJumpBar";
import ChartSummaryTable from "@/components/charts/ChartSummaryTable";

export const revalidate = 7200;

export const metadata: Metadata = pageMeta(
  "Daily oil market dashboard and spot board",
  "Free daily crude oil market snapshot: Brent, WTI and Henry Hub from the EIA daily spot, with sources, trade dates and update times.",
  "/dashboard",
  {
    keywords: [
      "oil price dashboard",
      "crude oil price",
      "Brent WTI oil price",
      "daily oil market dashboard",
      "EIA oil stocks",
      "Henry Hub gas price",
    ],
  }
);

const INTEL_GROUPS = [
  "Upstream Oil Producers",
  "High-Dividend Oil Equities",
  "LNG",
  "Tanker / Shipping",
  "Oilfield Services",
  "Refiners",
  "North Sea / UKCS",
  "Exploration Upside",
];

export default async function DashboardPage() {
  const [feed, cards, history, seasonal] = await Promise.all([
    getPublishedPrices(),
    getDashboardCards(),
    getHistoricalSpotSeries(),
    getEiaSeasonalSuite(),
  ]);
  const stored = storedReleaseDates();
  const brent = feed.prices.find((price) => price.ticker === "BRN");
  const wti = feed.prices.find((price) => price.ticker === "WTI");
  const henry = feed.prices.find((price) => price.ticker === "HH");
  const latestBrentWti =
    brent && wti && priceFigureShown(brent) && priceFigureShown(wti) &&
    brent.last_updated.slice(0, 10) === wti.last_updated.slice(0, 10)
      ? { date: brent.last_updated.slice(0, 10), brent: brent.price, wti: wti.price }
      : null;
  const latestHenry =
    henry && priceFigureShown(henry)
      ? { date: henry.last_updated.slice(0, 10), hh: henry.price }
      : null;
  const seasonalLatest = latestSeasonalPrint(seasonal);
  const intelRows = INTEL_GROUPS.flatMap((group) => {
    const company = watchlistCompanies.find(
      (row) =>
        row.category === group &&
        !isSampleInstrument([row.ticker, row.company, row.market_cap, row.investment_theme, row.catalyst])
    );
    return company ? [{ group, company }] : [];
  });

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Dataset",
          name: "Daily Oil Market Dashboard — Brent, WTI, Henry Hub & EIA Supply/Demand",
          description:
            "Free daily crude oil market dashboard showing delayed public EIA Brent (RBRTE), WTI (RWTC) and Henry Hub (RNGWHHD) spot prices, US petroleum stocks, OPEC production and spare capacity, and CFTC WTI positioning.",
          url: `${SITE.url}/dashboard`,
          keywords: [
            "oil price",
            "crude oil price",
            "Brent crude oil price",
            "WTI crude oil price",
            "oil market dashboard",
            "EIA crude stocks",
          ],
          isAccessibleForFree: true,
          license: `${SITE.url}/data-sources`,
          creator: { "@id": `${SITE.url}/#organization` },
          dateModified: feed.eiaUpdated ?? feed.manualUpdated,
        }}
      />
      <PageHeader
        eyebrow="Free market data"
        title="Daily oil dashboard"
        intro="Brent, WTI and Henry Hub from the EIA daily spot, plus supply, demand, news and positioning figures from public data. Dubai, NBP and TTF are not on this board."
      />
      <SectionJumpBar
        items={[
          { id: "my-desk", label: "My Desk" },
          { id: "mp-h", label: "Prices" },
          { id: "supply-h", label: "Supply" },
          { id: "demand-h", label: "Demand" },
          { id: "context-h", label: "News" },
          { id: "charts-h", label: "Charts" },
          { id: "intel-h", label: "Intel" },
          { id: "bl-h", label: "Bottom line" },
        ]}
      />
      <div className="container-site space-y-10 py-10">
        <MyDesk />
        <ReleaseStatusStrip eiaWeekEnding={stored.eiaWeekEnding} cotReportDate={stored.cotReportDate} />
        <section id="mp-h" aria-labelledby="mp-h-heading" className="section-anchor">
          <h2 id="mp-h-heading" className="h2">
            Market prices
          </h2>
          <PriceFreshness feed={feed} />
          <p className="mt-1 text-sm text-steel-500">
            Brent, WTI and Henry Hub show the EIA source and trade date. The site does not display live or
            real-time prices.
          </p>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {feed.prices.map((p) => (
              <MarketCard key={p.ticker} price={p} fiveYear={fiveYearForTicker(p.ticker, history)} />
            ))}
          </div>
        </section>

        <section id="supply-h" aria-labelledby="supply-h-heading" className="section-anchor">
          <h2 id="supply-h-heading" className="h2">
            Supply
          </h2>
          <p className="mt-1 text-sm text-steel-500">
            US stocks from the EIA weekly report; production and spare capacity from EIA&apos;s monthly outlook.
          </p>
          <DataCardGrid cards={cards.supply} empty="Supply figures: not loaded. No stored figure is shown in their place." />
        </section>

        <section id="demand-h" aria-labelledby="demand-h-heading" className="section-anchor">
          <h2 id="demand-h-heading" className="h2">
            Demand
          </h2>
          <p className="mt-1 text-sm text-steel-500">
            Consumption from EIA&apos;s monthly outlook, and the refining spread from EIA daily spot prices.
          </p>
          <DataCardGrid cards={cards.demand} empty="Demand figures: not loaded. No stored figure is shown in their place." />
        </section>

        <section id="context-h" aria-labelledby="context-h-heading" className="section-anchor">
          <h2 id="context-h-heading" className="h2">
            News, positioning and macro
          </h2>
          <p className="mt-1 text-sm text-steel-500">
            Counts and published figures only. The site does not publish a geopolitical risk rating or an OPEC alert.
          </p>
          <DataCardGrid cards={cards.context} empty="News, positioning and macro figures: not loaded." />
        </section>

        <section id="charts-h" aria-labelledby="charts-h-heading" className="section-anchor">
          <h2 id="charts-h-heading" className="h2">
            Chart pack
          </h2>
          <div className="mt-4 border border-border-hairline">
            <SpotSpreadTerminal />
          </div>
          <p className="mt-2 text-xs text-steel-500">
            Delayed EIA spot history loads after the headline prints. Longer ranges stay on this chart. Headline
            prices above stay on the page without the chart library.
          </p>
          <ChartSummaryTable
            caption="Dashboard delayed EIA spot summary"
            rows={[
              ...(latestBrentWti
                ? [
                    { label: "Brent latest print", value: `${latestBrentWti.date} · $${latestBrentWti.brent.toFixed(2)}/bbl` },
                    { label: "WTI latest print", value: `${latestBrentWti.date} · $${latestBrentWti.wti.toFixed(2)}/bbl` },
                  ]
                : []),
              ...(latestHenry
                ? [{ label: "Henry Hub latest print", value: `${latestHenry.date} · $${latestHenry.hh.toFixed(2)}/MMBtu` }]
                : []),
              ...(seasonalLatest
                ? [
                    {
                      label: `${seasonalLatest.name} latest print`,
                      value: `${seasonalLatest.date} · ${seasonalLatest.value.toFixed(1)} million barrels`,
                    },
                  ]
                : []),
            ]}
          />
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <BrentWtiChart latest={latestBrentWti} />
            <HenryHubChart latest={latestHenry} />
          </div>
          <div className="mt-4 border border-border-hairline">
            <SeasonalChart latest={seasonalLatest} />
          </div>
        </section>

        <section id="intel-h" aria-labelledby="intel-h-heading" className="section-anchor">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <h2 id="intel-h-heading" className="h2">
              Investment intelligence
            </h2>
            <Link href="/watchlist" className="text-sm font-semibold text-gold-400 hover:text-gold-300">
              Full watchlist →
            </Link>
          </div>
          <p className="mt-1 text-sm text-steel-500">Monitored names by segment — watchlist, not recommendations.</p>
          {intelRows.length === 0 ? (
            <p className="mt-4 text-sm leading-relaxed text-steel-400">
              No investment names are published. Sample and placeholder tickers are withheld.
            </p>
          ) : (
          <div className="mt-4 overflow-x-auto rounded-lg border border-ink-700">
            <table className="table-dark min-w-[760px]">
              <caption className="sr-only">
                Monitored oil and gas equities by segment, with investment theme and catalyst
              </caption>
              <thead>
                <tr>
                  <th scope="col">Segment</th>
                  <th scope="col">Name</th>
                  <th scope="col">Ticker</th>
                  <th scope="col">Theme</th>
                  <th scope="col">Catalyst</th>
                  <th scope="col">Updated</th>
                </tr>
              </thead>
              <tbody>
                {intelRows.map(({ group, company }) => (
                    <tr key={group}>
                      <td className="whitespace-nowrap font-medium text-steel-300">{group}</td>
                      <td>{company.company}</td>
                      <td className="font-mono text-xs">{company.ticker}</td>
                      <td>{company.investment_theme}</td>
                      <td>{company.catalyst}</td>
                      <td className="whitespace-nowrap text-xs">{company.last_updated}</td>
                    </tr>
                ))}
              </tbody>
            </table>
          </div>
          )}
        </section>

        <section id="bl-h" aria-labelledby="bl-h-heading" className="section-anchor">
          <h2 id="bl-h-heading" className="sr-only">
            Daily bottom line
          </h2>
          <BottomLineCard feed={feed} />
        </section>

        <section className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gold-600/40 bg-navy-900/30 p-5">
          <div>
            <p className="eyebrow">Trader Toolkit · Module 1</p>
            <h2 className="mt-1 text-base font-semibold text-white">
              Global Balance Engine — supply, demand and stocks on one screen
            </h2>
          </div>
          <Link href="/tools/balance-engine" className="btn-primary">
            Open the Balance Engine →
          </Link>
        </section>

        <EiaPreviewLink location="dashboard" />
        <SubscribeCTA
          location="dashboard"
          heading="Subscribe to the weekday morning oil brief"
          body="EIA spot prints, WPSR stock forensics, CFTC/ICE positioning and UKCS updates on trading days. Information only — not financial advice."
        />
        <GooglePreferredSource location="dashboard" />

        <DisclaimerBlock />
      </div>
    </>
  );
}
