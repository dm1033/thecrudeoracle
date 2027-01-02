import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import PageHeader from "@/components/PageHeader";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import SubscribeCTA from "@/components/SubscribeCTA";
import GooglePreferredSource from "@/components/GooglePreferredSource";
import MarketCard from "@/components/MarketCard";
import FAQ from "@/components/FAQ";
import JsonLd from "@/components/JsonLd";
import PriceFreshness from "@/components/PriceFreshness";
import { EIA_SERIES } from "@/lib/eia";
import { formatPriceDate, priceFigureShown } from "@/lib/price-stamp";
import { getPublishedPrices } from "@/lib/published-prices";
import { getMonitorFeedWithLiveEia } from "@/lib/monitor-live";
import { num } from "@/lib/oracle-intelligence";
import { fiveYearForTicker } from "@/lib/five-year";
import { getHistoricalSpotSeries } from "@/lib/historical-feed";
import { SITE } from "@/lib/site";
import { BrentWtiChart } from "@/components/charts/Charts";
import PresentedBy from "@/components/PresentedBy";
import UnlicensedMarks from "@/components/UnlicensedMarks";

export const metadata: Metadata = pageMeta(
  "Brent & WTI Crude Oil Prices & Spread",
  "Daily Brent (RBRTE) and WTI (RWTC) crude oil spot prices and the Brent–WTI spread from the U.S. EIA Open Data API, with verified trade dates and CSV/PNG export.",
  "/crude-oil-prices",
  {
    keywords: [
      "oil price",
      "crude oil price",
      "oil prices",
      "Brent crude oil price",
      "WTI crude oil price",
      "Brent WTI spread",
      "EIA oil price",
      "daily crude oil spot price",
    ],
  }
);

const FAQ_ITEMS = [
  {
    q: "Where do the Brent and WTI crude oil prices on this page come from?",
    a: "Brent (series RBRTE, Europe Brent Spot Price FOB) and WTI (series RWTC, Cushing, OK WTI Spot Price FOB) are read from the U.S. Energy Information Administration (EIA) Open Data API v2 (route petroleum/pri/spt) in US dollars per barrel ($/bbl).",
  },
  {
    q: "What is the difference between Brent and WTI?",
    a: "Brent is the waterborne North Sea benchmark used to price most internationally traded crude. WTI (West Texas Intermediate) is the US benchmark, delivered at Cushing, Oklahoma. The Brent–WTI spread reflects freight, US export economics and regional supply-demand balances.",
  },
  {
    q: "Are these live prices?",
    a: "No. Brent and WTI on this page are delayed public EIA spot prints, with the trade date and source on each card. The site does not display live or real-time prices. Always verify with primary sources before trading.",
  },
  {
    q: "What moves crude oil prices?",
    a: "The main drivers are OPEC+ supply decisions, non-OPEC production growth, inventories, demand growth (especially Asia), the US dollar, positioning, and geopolitical risk affecting supply routes and export infrastructure.",
  },
  {
    q: "How can I add The Crude Oracle as a preferred source on Google for oil prices?",
    a: "Use the Add as a preferred source on Google button on this page or open https://www.google.com/preferences/source?q=thecrudeoracle.com to select The Crude Oracle. Once selected, our daily Brent and WTI oil price briefings and EIA stock reports are prioritised in your Google Search Top Stories and carry a Preferred badge in Google AI Overviews and AI Mode.",
  },
];

function signedPct(value: number): string {
  const sign = value > 0 ? "+" : "";
  return `${sign}${value.toFixed(2)}%`;
}

export const revalidate = 7200;

function versusAverage(spot: number, average: number): string {
  const delta = Math.round((spot - average) * 100) / 100;
  const abs = Math.abs(delta).toFixed(2);
  if (delta > 0) return `$${abs} above`;
  if (delta < 0) return `$${abs} below`;
  return "in line with";
}

export default async function CrudeOilPricesPage() {
  const [feed, monitor, history] = await Promise.all([
    getPublishedPrices(),
    getMonitorFeedWithLiveEia(),
    getHistoricalSpotSeries(),
  ]);
  const crude = feed.prices.filter((p) => ["BRN", "WTI"].includes(p.ticker));
  const brent = crude.find((p) => p.ticker === "BRN");
  const wti = crude.find((p) => p.ticker === "WTI");
  const brentShown = Boolean(brent && priceFigureShown(brent));
  const wtiShown = Boolean(wti && priceFigureShown(wti));
  const sameDay = Boolean(
    brentShown &&
      wtiShown &&
      brent &&
      wti &&
      brent.last_updated.slice(0, 10) === wti.last_updated.slice(0, 10)
  );
  const spreadValue =
    sameDay && brent && wti ? Math.round((brent.price - wti.price) * 100) / 100 : null;
  const pricesOk = monitor.prices.status === "ok" ? monitor.prices.values : null;
  const wtiSpot = pricesOk ? num(pricesOk, "wti_usd_bbl") : null;
  const wti50 = pricesOk ? num(pricesOk, "wti_50d_average_usd_bbl") : null;
  const wti200 = pricesOk ? num(pricesOk, "wti_200d_average_usd_bbl") : null;
  const wtiAverageDate = pricesOk && typeof pricesOk.wti_date === "string" ? pricesOk.wti_date : null;

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Dataset",
          name: "Brent and WTI crude oil prices (EIA daily spot)",
          alternateName: ["Crude Oil Prices", "Brent Oil Price", "WTI Oil Price", "Brent-WTI Spread"],
          description:
            "Brent (RBRTE) and WTI (RWTC) daily crude oil spot prices in USD per barrel and the Brent–WTI spread from the U.S. Energy Information Administration (EIA). Each print shows the trade date and source. Delayed public prints, not an exchange feed, and not financial advice.",
          url: `${SITE.url}/crude-oil-prices`,
          keywords: [
            "oil price",
            "crude oil price",
            "Brent crude oil price",
            "WTI crude oil price",
            "Brent-WTI spread",
            "EIA RBRTE",
            "EIA RWTC",
          ],
          creator: {
            "@type": "Organization",
            name: "U.S. Energy Information Administration",
            url: "https://www.eia.gov/",
          },
          publisher: { "@id": `${SITE.url}/#organization` },
          dateModified: feed.eiaUpdated ?? feed.manualUpdated,
          isAccessibleForFree: true,
          license: `${SITE.url}/data-sources`,
          isBasedOn: "https://www.eia.gov/opendata/",
          citation: [EIA_SERIES.BRENT_SPOT.sourcePageUrl, EIA_SERIES.WTI_SPOT.sourcePageUrl],
          variableMeasured: [
            {
              "@type": "PropertyValue",
              name: "Europe Brent crude oil spot price FOB",
              propertyID: "RBRTE",
              unitText: "USD/bbl",
              measurementTechnique: "EIA Open Data API v2 (petroleum/pri/spt)",
              ...(brentShown && brent ? { value: brent.price } : {}),
            },
            {
              "@type": "PropertyValue",
              name: "Cushing, OK WTI crude oil spot price FOB",
              propertyID: "RWTC",
              unitText: "USD/bbl",
              measurementTechnique: "EIA Open Data API v2 (petroleum/pri/spt)",
              ...(wtiShown && wti ? { value: wti.price } : {}),
            },
            ...(spreadValue != null
              ? [
                  {
                    "@type": "PropertyValue",
                    name: "Brent–WTI crude oil spot spread",
                    propertyID: "RBRTE-RWTC",
                    unitText: "USD/bbl",
                    value: spreadValue,
                  },
                ]
              : []),
          ],
        }}
      />
      <PageHeader
        eyebrow="Market Data · Indicative"
        title="Crude Oil Prices"
        intro="Brent and WTI from the EIA daily spot, with the trade date on every card. Dubai is a licensed assessment and is not shown."
      />
      <div className="container-site space-y-10 py-10">
        <div
          data-speakable="summary"
          className="rounded-lg border border-border-hairline bg-surface-1 px-4 py-3 text-xs leading-relaxed text-steel-300"
        >
          <strong className="text-white">Executive Summary:</strong> Daily Europe Brent FOB (<code className="font-mono text-brass">RBRTE</code>) and Cushing WTI (<code className="font-mono text-brass">RWTC</code>) spot crude oil prices and the transatlantic Brent–WTI spread sourced directly from the U.S. Energy Information Administration Open Data API v2, stamped with exact trade dates.
        </div>

        <section aria-labelledby="benchmarks-h">
          <h2 id="benchmarks-h" className="h2">
            Benchmark prices &amp; transatlantic spread
          </h2>
          <PriceFreshness feed={feed} />
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {crude.map((p) => (
              <MarketCard key={p.ticker} price={p} fiveYear={fiveYearForTicker(p.ticker, history)} />
            ))}
            <div className="card flex flex-col justify-between">
              <div>
                <div className="font-mono text-xs uppercase tracking-[0.08em] text-steel-500">
                  Brent–WTI Spot Spread (RBRTE − RWTC)
                </div>
                <div className="num mt-1 text-2xl font-bold text-brass">
                  {spreadValue != null ? `${spreadValue >= 0 ? "+" : ""}$${spreadValue.toFixed(2)}` : "—"}
                  <span className="ml-1 text-xs font-normal text-steel-400">/bbl</span>
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-steel-400">
                  {sameDay && brent
                    ? `Same-day EIA print (${formatPriceDate(brent.last_updated)}). Governs US Gulf Coast crude export parity into Europe.`
                    : "Computed only when Brent and WTI share the same EIA trade date."}
                </p>
              </div>
              <Link
                href="/tools/positioning"
                className="mt-3 inline-block font-mono text-xs font-semibold text-gold-400 underline hover:text-gold-300"
              >
                Brent vs WTI COT Z-Scores →
              </Link>
            </div>
            <div className="card flex flex-col justify-between border-brass/40">
              <div>
                <div className="font-mono text-xs uppercase tracking-[0.08em] text-brass">
                  Refining &amp; Curve Structure
                </div>
                <div className="mt-1 text-base font-semibold text-white">
                  3-2-1 Cracks &amp; Forward Strip
                </div>
                <p className="mt-1.5 text-xs leading-relaxed text-steel-400">
                  Inspect NY Harbor RBOB gasoline &amp; ULSD diesel crack spreads, interactive refinery margins, and physical CFD/EFS linkages.
                </p>
              </div>
              <Link
                href="/tools/curve-monitor"
                className="mt-3 inline-block font-mono text-xs font-semibold text-gold-400 underline hover:text-gold-300"
              >
                Open Curve &amp; Crack Monitor →
              </Link>
            </div>
          </div>
          {wtiSpot != null && (wti50 != null || wti200 != null) ? (
            <div className="mt-4 rounded-lg border border-ink-700 bg-ink-900 px-4 py-3 text-sm leading-relaxed text-steel-300">
              <p className="font-semibold text-white">WTI against its stored moving averages</p>
              <p className="mt-1">
                WTI ${wtiSpot.toFixed(2)}/bbl
                {wtiAverageDate ? ` on ${wtiAverageDate}` : ""}
                {wti50 != null
                  ? ` is ${versusAverage(wtiSpot, wti50)} its 50-day average of $${wti50.toFixed(2)}/bbl`
                  : wti200 != null
                    ? " is"
                    : ""}
                {wti50 != null && wti200 != null ? " and" : ""}
                {wti200 != null ? ` ${versusAverage(wtiSpot, wti200)} its 200-day average of $${wti200.toFixed(2)}/bbl` : ""}
                . These are plain averages of delayed EIA RWTC prints. They describe the past. They are not levels to trade against.
              </p>
            </div>
          ) : null}
          {brentShown && wtiShown && brent && wti &&
            Math.abs(brent.weekly_change - wti.weekly_change) > 5 && (
              <p className="mt-4 rounded border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs leading-relaxed text-amber-200">
                <strong>Why the weekly moves differ:</strong> Brent {signedPct(brent.weekly_change)} versus WTI{" "}
                {signedPct(wti.weekly_change)} over the week to {formatPriceDate(brent.last_updated)} is a
                Brent–WTI spread move, not a data error — the two benchmarks price different delivery points
                (waterborne North Sea versus Cushing, Oklahoma), so freight, export economics and regional balances
                can move one far more than the other. See the <Link href="/daily" className="underline">daily note</Link>{" "}
                for the dated context behind this print.
              </p>
            )}
          {(brentShown || wtiShown) && (
            <div className="mt-6 overflow-x-auto rounded-lg border border-ink-700">
              <table className="table-dark min-w-[680px]">
                <caption className="sr-only">
                  Benchmark crude oil spot prices (Brent RBRTE, WTI RWTC and Brent–WTI spread) from the U.S. EIA
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Benchmark</th>
                    <th scope="col">EIA series</th>
                    <th scope="col">Price ($/bbl)</th>
                    <th scope="col">Daily</th>
                    <th scope="col">Weekly</th>
                    <th scope="col">Monthly</th>
                    <th scope="col">Trade date</th>
                    <th scope="col">Source</th>
                  </tr>
                </thead>
                <tbody>
                  {brentShown && brent && (
                    <tr>
                      <th scope="row" className="font-medium text-steel-200">
                        {brent.asset}
                      </th>
                      <td className="font-mono text-xs text-steel-400">RBRTE</td>
                      <td className="num font-semibold text-white">${brent.price.toFixed(2)}</td>
                      <td className="num">{signedPct(brent.daily_change)}</td>
                      <td className="num">{signedPct(brent.weekly_change)}</td>
                      <td className="num">{signedPct(brent.monthly_change)}</td>
                      <td className="whitespace-nowrap">{formatPriceDate(brent.last_updated)}</td>
                      <td>
                        <a
                          href={EIA_SERIES.BRENT_SPOT.sourcePageUrl}
                          className="text-gold-400 hover:underline"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          U.S. EIA
                        </a>
                      </td>
                    </tr>
                  )}
                  {wtiShown && wti && (
                    <tr>
                      <th scope="row" className="font-medium text-steel-200">
                        {wti.asset}
                      </th>
                      <td className="font-mono text-xs text-steel-400">RWTC</td>
                      <td className="num font-semibold text-white">${wti.price.toFixed(2)}</td>
                      <td className="num">{signedPct(wti.daily_change)}</td>
                      <td className="num">{signedPct(wti.weekly_change)}</td>
                      <td className="num">{signedPct(wti.monthly_change)}</td>
                      <td className="whitespace-nowrap">{formatPriceDate(wti.last_updated)}</td>
                      <td>
                        <a
                          href={EIA_SERIES.WTI_SPOT.sourcePageUrl}
                          className="text-gold-400 hover:underline"
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          U.S. EIA
                        </a>
                      </td>
                    </tr>
                  )}
                  {spreadValue != null && brent && (
                    <tr>
                      <th scope="row" className="font-medium text-steel-200">
                        Brent–WTI spread
                      </th>
                      <td className="font-mono text-xs text-steel-400">RBRTE − RWTC</td>
                      <td className="num font-semibold text-white">${spreadValue.toFixed(2)}</td>
                      <td className="text-steel-500">—</td>
                      <td className="text-steel-500">—</td>
                      <td className="text-steel-500">—</td>
                      <td className="whitespace-nowrap">{formatPriceDate(brent.last_updated)}</td>
                      <td>U.S. EIA</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <section aria-labelledby="trend-h" className="space-y-3">
          <h2 id="trend-h" className="h2">
            Brent &amp; WTI Spot History &amp; Spread Trajectory
          </h2>
          <Link href="/#spot-replay" className="btn-secondary">Replay the spread and share a chart →</Link>
          <BrentWtiChart points={feed.brentWtiHistory} />
        </section>

        <UnlicensedMarks />

        <section className="prose-dark max-w-3xl">
          <h2>Reading the transatlantic crude complex</h2>
          <p>
            Flat benchmark prices are only the headline. Institutional physical desks evaluate Europe
            Brent FOB spot (<code className="font-mono text-xs">RBRTE</code>) and Cushing WTI spot (
            <code className="font-mono text-xs">RWTC</code>) alongside prompt calendar spreads, refinery
            3-2-1 crack margins, Cushing tank-bottom headroom, and transatlantic Dirty Tanker (Aframax /
            VLCC) freight rates.
          </p>
          <p>
            Because WTI Midland is deliverable into the North Sea Dated Brent basket, the Brent–WTI
            spread acts as the physical pipeline-plus-maritime arbitrage valve linking Permian Basin
            gatherers, Corpus Christi / Houston export terminals, and Northwest European refiners. Cross-check
            today&apos;s spot spread against{" "}
            <Link href="/eia-weekly">weekly EIA commercial &amp; Cushing stocks</Link> and{" "}
            <Link href="/tools/positioning">Dual CFTC + ICE Managed-Money positioning</Link>.
          </p>
        </section>

        <GooglePreferredSource location="crude_oil_prices" />
        <FAQ items={FAQ_ITEMS} />
        <SubscribeCTA />
        <PresentedBy location="crude_prices_sponsor" />
        <DisclaimerBlock />
      </div>
    </>
  );
}
