import Link from "next/link";
import type { Metadata } from "next";
import DataCardView from "@/components/DataCardView";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import FAQ from "@/components/FAQ";
import BeehiivSignup from "@/components/BeehiivSignup";
import GooglePreferredSource from "@/components/GooglePreferredSource";
import JsonLd from "@/components/JsonLd";
import PresentedBy from "@/components/PresentedBy";
import SeaborneTerminalMap from "@/components/viz/SeaborneTerminalMap";
import { DeferredSeasonalChart, DeferredSpotChart } from "@/components/viz/DeferredCharts";
import { getDashboardCards, pickCards } from "@/lib/dashboard-cards";
import { loadDailyNote } from "@/lib/daily-feed";
import { formatLongDate } from "@/lib/daily-note";
import { getEiaSeasonalSuite } from "@/lib/eia-seasonal";
import { getHistoricalSpotSeries } from "@/lib/historical-feed";
import { pageMeta } from "@/lib/seo";
import { upcomingReleases } from "@/lib/release-calendar";
import { SITE } from "@/lib/site";

export const revalidate = 7200;

export const metadata: Metadata = pageMeta(
  "The Crude Oracle — Daily Brent & WTI Oil Intelligence (Free)",
  "Professional oil and gas intelligence platform — now 100% free: daily crude oil market dashboard, Brent and WTI oil prices, gas and LNG signals, OPEC monitoring, UK energy security and investor-focused research.",
  "/",
  {
    dynamicImage: true,
    keywords: [
      "oil price",
      "crude oil price",
      "oil prices",
      "Brent crude oil price",
      "WTI crude oil price",
      "Brent WTI spread",
      "EIA oil price",
      "US crude oil stocks",
      "Henry Hub natural gas",
      "daily oil market intelligence",
    ],
  }
);

const FAQ_ITEMS = [
  {
    q: "Is The Crude Oracle financial advice?",
    a: "No. The Crude Oracle provides market commentary, educational content and investment research for information purposes only. It is not financial advice, investment advice or a recommendation to buy, sell or hold any security or commodity. Always do your own research and consult a regulated financial adviser where appropriate.",
  },
  {
    q: "Who is the platform for?",
    a: "Investors, traders and energy professionals who want daily crude oil, gas and energy-security intelligence presented clearly and concisely, without the noise of general financial media.",
  },
  {
    q: "Is the market data live?",
    a: "No. Brent, WTI and Henry Hub are delayed public EIA spot prints, with the trade date and source on each card. The site does not display live or real-time prices. Series that need a licence are left without a figure.",
  },
  {
    q: "How much does it cost?",
    a: "Nothing. The Crude Oracle is free. Every dashboard, briefing, watchlist and tool is open.",
  },
  {
    q: "How often is the intelligence updated?",
    a: "Prices, stocks and the dashboard figures are read from public sources such as the EIA and refresh as those sources publish, each with its own date. They are delayed. The watchlist and company-note pages are open, and they currently publish no names or notes.",
  },
  {
    q: "How can I add The Crude Oracle as a preferred source on Google?",
    a: "Use the Add as a preferred source on Google button on this page or open https://www.google.com/preferences/source?q=thecrudeoracle.com to select The Crude Oracle. Once selected, our daily Brent and WTI oil price notes and EIA stock reports are prioritised in your Google Search Top Stories and carry a Preferred badge in Google AI Overviews and AI Mode.",
  },
];

export default async function HomePage() {
  const [cards, history, seasonal, noteResult] = await Promise.all([
    getDashboardCards(),
    getHistoricalSpotSeries(),
    getEiaSeasonalSuite(),
    loadDailyNote("latest"),
  ]);
  const signals = pickCards(cards, ["us-crude", "steo-cops_opec", "wti-positioning", "supply-news", "cushing"], 5);
  const releases = upcomingReleases(new Date()).slice(0, 3);
  const latestNote = noteResult.status === "ready" ? noteResult.note : null;

  const homeSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${SITE.url}/#webpage`,
        url: SITE.url,
        name: "The Crude Oracle — Daily Brent & WTI Oil Price & Market Intelligence",
        description:
          "Free daily Brent (RBRTE) and WTI (RWTC) crude oil prices, Brent–WTI spread, Henry Hub natural gas (RNGWHHD), weekly EIA petroleum stocks and seaborne oil market intelligence.",
        inLanguage: "en-GB",
        isPartOf: { "@id": `${SITE.url}/#website` },
        about: [
          { "@type": "Thing", name: "Crude oil price" },
          { "@type": "Thing", name: "Brent crude oil" },
          { "@type": "Thing", name: "West Texas Intermediate (WTI)" },
          { "@type": "Thing", name: "Henry Hub natural gas" },
        ],
        speakable: {
          "@type": "SpeakableSpecification",
          cssSelector: ["header h1", "header p", "aside h2", "aside p"],
        },
      },
      {
        "@type": "Dataset",
        "@id": `${SITE.url}/#oil-price-dataset`,
        name: "The Crude Oracle — Daily Brent & WTI Crude Oil Prices and EIA Stocks",
        description:
          "Delayed public U.S. EIA daily spot prices for Europe Brent (RBRTE) and WTI Cushing (RWTC) crude oil in USD per barrel, Henry Hub natural gas (RNGWHHD) in USD per MMBtu, and weekly US commercial crude oil stocks (WCESTUS1).",
        url: SITE.url,
        keywords: [
          "oil price",
          "crude oil price",
          "Brent crude oil price",
          "WTI crude oil price",
          "Brent-WTI spread",
          "US crude oil stocks",
          "EIA oil price",
        ],
        isAccessibleForFree: true,
        license: `${SITE.url}/data-sources`,
        creator: {
          "@type": "Organization",
          name: "U.S. Energy Information Administration",
          url: "https://www.eia.gov/",
        },
        publisher: { "@id": `${SITE.url}/#organization` },
        ...(latestNote
          ? {
              temporalCoverage: latestNote.date,
              variableMeasured: [
                {
                  "@type": "PropertyValue",
                  name: "Europe Brent crude oil spot price FOB",
                  propertyID: "RBRTE",
                  unitText: latestNote.brent.unit,
                  value: latestNote.brent.window.latest.value,
                },
                {
                  "@type": "PropertyValue",
                  name: "Cushing, OK WTI crude oil spot price FOB",
                  propertyID: "RWTC",
                  unitText: latestNote.wti.unit,
                  value: latestNote.wti.window.latest.value,
                },
                ...(latestNote.spread
                  ? [
                      {
                        "@type": "PropertyValue",
                        name: "Brent–WTI crude oil spot spread",
                        propertyID: "RBRTE-RWTC",
                        unitText: "$/bbl",
                        value: latestNote.spread.value,
                      },
                    ]
                  : []),
              ],
            }
          : {
              variableMeasured: ["Brent crude oil (EIA RBRTE)", "WTI crude oil (EIA RWTC)", "Henry Hub natural gas (EIA RNGWHHD)"],
            }),
      },
    ],
  };

  return (
    <>
      <JsonLd data={homeSchema} />
      <header className="container-site border-b border-border-hairline px-4 py-8 sm:py-10">
        <p className="eyebrow">The Crude Oracle</p>
        <h1 className="mt-2 max-w-3xl font-serif text-4xl text-ink-primary sm:text-5xl">Crude oil intelligence without the noise</h1>
        <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-secondary">
          Delayed public prices for Brent, WTI and Henry Hub, weekly EIA stocks, and a seaborne map. The prices carry the trade date of the print. Not financial advice.
        </p>
      </header>
      <SeaborneTerminalMap load="desktop" />
      <div className="container-site space-y-px bg-border-hairline py-px">
        <div className="hairline-grid lg:grid-cols-12">
          <section className="bg-canvas lg:col-span-8">
            <header className="flex items-center justify-between border-b border-border-hairline px-4 py-3">
              <h2 className="font-sans text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">Brent, WTI, spread, Henry Hub</h2>
              <Link href="/crude-oil-prices" className="font-mono text-[10px] tracking-[0.08em] text-brass">
                PRICES
              </Link>
            </header>
            <DeferredSpotChart data={history} />
          </section>
          <aside className="bg-surface-1 p-4 lg:col-span-4">
            {noteResult.status === "ready" ? (
              <>
                <p className="eyebrow">Daily note · {formatLongDate(noteResult.note.date)}</p>
                <h2 className="mt-2 font-serif text-2xl text-ink-primary">Daily note</h2>
                <div className="mt-3 space-y-2 text-sm leading-relaxed text-ink-secondary">
                  {noteResult.note.summary.slice(0, 3).map((line) => (
                    <p key={line}>{line}</p>
                  ))}
                </div>
                {noteResult.fallback ? (
                  <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
                    Last successful read. A newer note did not load.
                  </p>
                ) : null}
              </>
            ) : (
              <>
                <p className="eyebrow">Daily note</p>
                <h2 className="mt-2 font-serif text-2xl text-ink-primary">Daily note</h2>
                <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
                  The latest daily note is not available. No archived briefing is shown in its place.
                </p>
              </>
            )}
            <Link href="/daily" className="mt-4 inline-block font-mono text-[10px] tracking-[0.08em] text-brass">
              DAILY NOTE
            </Link>
            <ul className="mt-6 space-y-2 border-t border-border-hairline pt-4">
              {releases.map((item) => (
                <li key={item.id} className="flex justify-between gap-3 font-mono text-[11px] text-ink-secondary">
                  <span>{item.title}</span>
                  <span className="num text-ink-muted">{item.whenUk}</span>
                </li>
              ))}
            </ul>
          </aside>
        </div>
        <div className="hairline-grid lg:grid-cols-12">
          <section className="flex flex-col bg-canvas lg:col-span-7">
            <header className="flex items-center justify-between border-b border-border-hairline px-4 py-3">
              <h2 className="font-sans text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">EIA five-year stock band</h2>
              <Link href="/eia-weekly" className="font-mono text-[10px] tracking-[0.08em] text-brass">
                WPSR
              </Link>
            </header>
            <DeferredSeasonalChart suite={seasonal} />
          </section>
          <section className="bg-surface-1 p-4 lg:col-span-5">
            <h2 className="font-sans text-[11px] font-semibold uppercase tracking-[0.08em] text-ink-secondary">Supply and demand</h2>
            <div className="mt-3 space-y-3">
              {signals.map((card) => (
                <DataCardView key={card.id} card={card} />
              ))}
            </div>
          </section>
        </div>
      </div>
      <section className="container-site flex flex-wrap gap-2 py-6">
        {["/eia-summary", "/spread brent-wti", "/cot-extremes", "/chokepoint hormuz", "/balance-global"].map((command) => (
          <Link key={command} href={`/desk-bot?cmd=${encodeURIComponent(command)}`} className="border border-border-strong px-3 py-2 font-mono text-[11px] text-brass">
            {command}
          </Link>
        ))}
      </section>
      <div className="container-site space-y-10 pb-16">
        <PresentedBy location="home_sponsor" enquireHref="/advertise#price-board" />
        <GooglePreferredSource location="home" />
        <BeehiivSignup location="home" />
        <FAQ items={FAQ_ITEMS} />
        <DisclaimerBlock />
      </div>
    </>
  );
}
