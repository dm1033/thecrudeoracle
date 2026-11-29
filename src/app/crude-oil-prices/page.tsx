import type { Metadata } from "next";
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
import { SITE } from "@/lib/site";
import { BrentWtiChart } from "@/components/charts/Charts";
import UnlicensedMarks from "@/components/UnlicensedMarks";

export const metadata: Metadata = pageMeta(
  "Crude Oil Prices — Brent and WTI",
  "Daily Brent (RBRTE) and WTI (RWTC) crude oil spot prices and the Brent–WTI spread from the U.S. EIA, with trade dates, percentage changes and source links. Delayed public prints, 100% free.",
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

export default async function CrudeOilPricesPage() {
  const feed = await getPublishedPrices();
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
        <section aria-labelledby="benchmarks-h">
          <h2 id="benchmarks-h" className="h2">
            Benchmark prices
          </h2>
          <PriceFreshness feed={feed} />
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {crude.map((p) => (
              <MarketCard key={p.ticker} price={p} />
            ))}
          </div>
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

        <section aria-labelledby="trend-h">
          <h2 id="trend-h" className="sr-only">
            Price trend
          </h2>
          <BrentWtiChart points={feed.brentWtiHistory} />
        </section>

        <UnlicensedMarks />

        <section className="prose-dark max-w-3xl">
          <h2>Reading the crude complex</h2>
          <p>
            Benchmark prices are only the headline. Professionals read them alongside timespreads
            (the shape of the futures curve), physical differentials, inventories against seasonal
            norms, and freight. A rising flat price with weakening spreads tells a very different
            story from a rally led by the prompt.
          </p>
          <p>
            The morning note gives the latest EIA prints every trading day, free, and the dashboard
            shows the supply, demand and positioning figures alongside them.
          </p>
        </section>

        <GooglePreferredSource location="crude_oil_prices" />
        <FAQ items={FAQ_ITEMS} />
        <SubscribeCTA />
        <DisclaimerBlock />
      </div>
    </>
  );
}
