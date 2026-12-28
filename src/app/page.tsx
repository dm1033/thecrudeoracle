import Link from "next/link";
import type { Metadata } from "next";
import BarrelReading from "@/components/BarrelReading";
import DataCardView from "@/components/DataCardView";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import FAQ from "@/components/FAQ";
import FiveYearRange from "@/components/FiveYearRange";
import ReleaseStatusStrip from "@/components/ReleaseStatusStrip";
import GooglePreferredSource from "@/components/GooglePreferredSource";
import JsonLd from "@/components/JsonLd";
import NewsletterSignup from "@/components/NewsletterSignup";
import PresentedBy from "@/components/PresentedBy";
import EiaPreviewLink from "@/components/EiaPreviewLink";
import SeaborneTerminalMap from "@/components/viz/SeaborneTerminalMap";
import { DeferredSeasonalChart, DeferredSpotChart } from "@/components/viz/DeferredCharts";
import { buildBarrelReading } from "@/lib/barrel-reading";
import { getDashboardCards, pickCards } from "@/lib/dashboard-cards";
import { priceFigureShown } from "@/lib/price-stamp";
import { getPublishedPrices } from "@/lib/published-prices";
import { loadDailyNote } from "@/lib/daily-feed";
import { WeeklyPreview, PricePreview } from "@/components/MarketPreview";
import { MarketHero, marketLead, Quotes } from "@/components/MarketLead";
import { formatPriceDate } from "@/lib/price-stamp";
import steo from "../../public/data/steo.json";
import { getEiaSeasonalSuite, latestSeasonalPrint } from "@/lib/eia-seasonal";
import { fiveYearForTicker } from "@/lib/five-year";
import { getHistoricalSpotSeries } from "@/lib/historical-feed";
import { storedReleaseDates } from "@/lib/release-status";
import { newsletterFormReady } from "@/lib/newsletter";
import { getGlobalPositioningFeed } from "@/lib/cot-positioning";
import { monthLabel, positioningModuleCopy, ukcsModuleCopy } from "@/lib/desk-vintage";
import { getNstaUkcsFeed } from "@/lib/nsta-ukcs";
import { pageMeta } from "@/lib/seo";
import { upcomingReleases } from "@/lib/release-calendar";
import { SITE } from "@/lib/site";

export const revalidate = 7200;

export const metadata: Metadata = pageMeta(
  "Brent & WTI Oil Prices & EIA Data | The Crude Oracle",
  "EIA Brent and WTI spot prices, WPSR and SPR stocks, Dual CFTC/ICE COT Z-scores, JODI stocks, and UKCS 78% EPL models.",
  "/",
  {
    dynamicImage: true,
    keywords: [
      "oil price",
      "crude oil price",
      "Brent crude oil price",
      "WTI crude oil price",
      "Brent WTI spread",
      "EIA WPSR crude stocks",
      "CFTC ICE Brent COT positioning",
      "UK North Sea NSTA production",
      "JODI global oil inventories",
      "The Crude Oracle",
    ],
  }
);

const PILLAR_HUBS = [
  {
    eyebrow: "EIA Spot · RBRTE & RWTC",
    title: "Crude Oil Prices & Spread",
    body: "Europe Brent, Cushing WTI, transatlantic export spread & 3-2-1 refining cracks.",
    href: "/crude-oil-prices",
  },
  {
    eyebrow: "Wednesdays 10:30 ET",
    title: "EIA WPSR, SPR & WCRNTUS2",
    body: "Commercial + SPR stock reconciliation, 4-week adjustment forensics & ex-COVID bands.",
    href: "/eia-weekly",
  },
  {
    eyebrow: "CFTC Wed/Fri · ICE weekly",
    title: "Dual CFTC & ICE COT Z-Scores",
    body: "52-week managed-money crowding for NYMEX WTI and ICE Brent, the same print as the tape.",
    href: "/tools/positioning",
  },
  {
    eyebrow: "JODI-Oil · 11 Economies",
    title: "Global 4-Hub Stock Tracker",
    body: "Closing crude & product stocks across US, China, India, Japan, Singapore & Europe.",
    href: "/tools/global-inventories",
  },
  {
    eyebrow: "UK NSTA PPRS",
    title: "North Sea & 78% EPL Model",
    body: "Field and operator rankings for the current NSTA month, plus the 78% EPL calculator.",
    href: "/north-sea",
  },
  {
    eyebrow: "25 Issuers · 12 Dossiers",
    title: "Energy Watchlist & Filings",
    body: "Factual non-recommendation LSE RNS, SEC EDGAR & NSTA equity coverage.",
    href: "/watchlist",
  },
] as const;

const FAQ_ITEMS = [
  {
    q: "Is The Crude Oracle financial advice?",
    a: "No. The Crude Oracle provides factual market data synthesis, engineering analysis and educational research for information purposes only. It is not financial advice or a recommendation to buy, sell or hold any security, commodity or derivative.",
  },
  {
    q: "Who is the platform built for?",
    a: "Physical and paper commodity traders, hedge fund and investment bank analysts, energy journalists, and institutional allocators seeking auditable EIA, CFTC, ICE, JODI and UK NSTA datasets with one-click CSV and PNG exports.",
  },
  {
    q: "Are the benchmark prices real-time exchange ticks?",
    a: "No. Brent (RBRTE), WTI (RWTC) and Henry Hub (RNGWHHD) are official public U.S. EIA FOB spot prints carrying their exact trade date. Licensed exchange marks (live ICE futures, TTF, NBP, Platts Dubai/JKM) are never fabricated.",
  },
  {
    q: "How much does access cost?",
    a: "Nothing. The Crude Oracle is 100% open-access: all 9 analytical modules, updated on official release cadences, the Monthly Global & UKCS Oil Chartbook, the 25-company watchlist, 12 company dossiers, and CSV/PNG chart exports are free.",
  },
  {
    q: "How often are prices, positioning, inventories and UKCS data updated?",
    a: "EIA spot benchmarks and WPSR stocks follow EIA's weekly release. CFTC COT follows the Wednesday and Friday reports; ICE COT remains weekly. JODI stocks and UK NSTA PPRS production follow the monthly files, with the field count and month shown on the card.",
  },
  {
    q: "How can I add The Crude Oracle as a preferred source on Google?",
    a: "Click the Prefer on Google button on this page or open https://www.google.com/preferences/source?q=thecrudeoracle.com to prioritise The Crude Oracle in Google Top Stories, AI Overviews and AI Mode.",
  },
];

function lastPoint(points: { date: string; value: number }[] | undefined): { date: string; value: number } | null {
  if (!points || points.length === 0) return null;
  return points[points.length - 1];
}

export default async function HomePage() {
  const [cards, rawHistory, rawSeasonal, noteResult, published] = await Promise.all([
    getDashboardCards(),
    getHistoricalSpotSeries(),
    getEiaSeasonalSuite(),
    loadDailyNote("latest"),
    getPublishedPrices(),
  ]);

  const latestSpot = rawHistory
    ? {
        brent: lastPoint(rawHistory.brent),
        wti: lastPoint(rawHistory.wti),
        spread: lastPoint(rawHistory.spread),
        henryHub: lastPoint(rawHistory.henryHub),
      }
    : null;
  const seasonalLatest = latestSeasonalPrint(rawSeasonal);

  const positioning = getGlobalPositioningFeed();
  const nsta = getNstaUkcsFeed();
  const positioningCopy = positioningModuleCopy(positioning);
  const ukcsCopy = ukcsModuleCopy(nsta);
  const hubs = PILLAR_HUBS.map((hub) => {
    if (hub.href === "/tools/positioning") return { ...hub, eyebrow: positioningCopy.eyebrow, body: positioningCopy.body };
    if (hub.href === "/north-sea") return { ...hub, eyebrow: ukcsCopy.eyebrow, body: ukcsCopy.body };
    return hub;
  });
  const faq = FAQ_ITEMS.map((item) =>
    item.q.startsWith("How often")
      ? {
          ...item,
          a: `EIA spot benchmarks and WPSR stocks follow EIA's weekly release (Wednesday, or Thursday when a US holiday moves it). CFTC COT follows the Wednesday and Friday reports; ICE COT remains weekly. JODI stocks and UK NSTA PPRS production follow the monthly files: ${nsta.summary.active_fields} fields and ${nsta.summary.total_kboed.toFixed(1)} kboe/d in ${monthLabel(nsta.summary.period || nsta.as_of)}, alongside the 25-company watchlist and 12 company dossiers.`,
        }
      : item
  );
  const stored = storedReleaseDates();
  const brentFiveYear = fiveYearForTicker("BRN", rawHistory);
  const wtiFiveYear = fiveYearForTicker("WTI", rawHistory);

  const signals = pickCards(cards, ["us-crude", "steo-cops_opec", "wti-positioning", "supply-news", "cushing"], 5);
  const releases = upcomingReleases(new Date()).slice(0, 3);
  const latestNote = noteResult.status === "ready" ? noteResult.note : null;
  const loadedReading = buildBarrelReading(rawHistory, rawSeasonal);
  const quote = (ticker: string) => {
    const price = published.prices.find((item) => item.ticker === ticker);
    if (!price || !priceFigureShown(price)) return null;
    if (price.data_type !== "delayed" || !/EIA/i.test(price.source)) return null;
    return price;
  };
  const fromTape = (label: string, series: string, key: "brent" | "wti") => {
    const latest = published.brentWtiHistory.at(-1);
    if (!latest) return null;
    const previous = published.brentWtiHistory.at(-2);
    return {
      label,
      series,
      value: latest[key],
      date: latest.date,
      change: previous ? Math.round((latest[key] - previous[key]) * 100) / 100 : null,
      previousDate: previous?.date ?? null,
    };
  };
  const fromQuote = (label: string, series: string, ticker: string) => {
    const price = quote(ticker);
    if (!price) return null;
    const previous = price.daily_change === -100 ? null : price.price / (1 + price.daily_change / 100);
    return {
      label,
      series,
      value: price.price,
      date: price.last_updated.slice(0, 10),
      change: previous == null ? null : Math.round((price.price - previous) * 100) / 100,
      previousDate: null,
    };
  };
  const brentQuote = quote("BRN");
  const wtiQuote = quote("WTI");
  const tapeLatest = published.brentWtiHistory.at(-1) ?? null;
  const barrelReading = {
    ...loadedReading,
    brent:
      loadedReading.brent ??
      fromTape("Brent", "RBRTE", "brent") ??
      (latestNote
        ? {
            label: "Brent",
            series: "RBRTE",
            value: latestNote.brent.window.latest.value,
            date: latestNote.brent.window.latest.date,
            change: latestNote.brent.window.day.absolute,
            previousDate: latestNote.brent.window.day.versusDate,
          }
        : fromQuote("Brent", "RBRTE", "BRN")),
    wti:
      loadedReading.wti ??
      fromTape("WTI", "RWTC", "wti") ??
      (latestNote
        ? {
            label: "WTI",
            series: "RWTC",
            value: latestNote.wti.window.latest.value,
            date: latestNote.wti.window.latest.date,
            change: latestNote.wti.window.day.absolute,
            previousDate: latestNote.wti.window.day.versusDate,
          }
        : fromQuote("WTI", "RWTC", "WTI")),
    spread:
      loadedReading.spread ??
      (tapeLatest ? Math.round((tapeLatest.brent - tapeLatest.wti) * 100) / 100 : null) ??
      latestNote?.spread?.value ??
      (brentQuote && wtiQuote && brentQuote.last_updated.slice(0, 10) === wtiQuote.last_updated.slice(0, 10) ? Math.round((brentQuote.price - wtiQuote.price) * 100) / 100 : null),
    spreadDate:
      loadedReading.spreadDate ??
      tapeLatest?.date ??
      latestNote?.spread?.date ??
      (brentQuote && wtiQuote && brentQuote.last_updated.slice(0, 10) === wtiQuote.last_updated.slice(0, 10)
        ? brentQuote.last_updated.slice(0, 10)
        : null),
  };

  const lead = marketLead(barrelReading);
  const trend = rawHistory ?? {
    brent: published.brentWtiHistory.map(p => ({ date:p.date, value:p.brent })),
    wti: published.brentWtiHistory.map(p => ({ date:p.date, value:p.wti })),
    spread: published.brentWtiHistory.map(p => ({ date:p.date, value:p.brent - p.wti })),
  };
  const homeSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": `${SITE.url}/#webpage`,
        url: SITE.url,
        name: "The Crude Oracle — Institutional Crude Oil, Storage & Positioning Intelligence",
        description:
          "Open-access Brent (RBRTE) and WTI (RWTC) crude oil prices, EIA WPSR & SPR stock forensics, Dual CFTC & ICE COT Z-scores, JODI 11-economy stocks, and UK NSTA field economics.",
        inLanguage: "en-GB",
        isPartOf: { "@id": `${SITE.url}/#website` },
        about: [
          { "@type": "Thing", name: "Crude oil price" },
          { "@type": "Thing", name: "Brent crude oil" },
          { "@type": "Thing", name: "West Texas Intermediate (WTI)" },
          { "@type": "Thing", name: "Commitments of Traders" },
          { "@type": "Thing", name: "UK Continental Shelf" },
        ],
        speakable: {
          "@type": "SpeakableSpecification",
          cssSelector: ["header h1", "header p", "[data-speakable='home-summary']"],
        },
      },
      {
        "@type": "Dataset",
        "@id": `${SITE.url}/#oil-price-dataset`,
        name: "The Crude Oracle — Multi-Agency Crude Oil Prices, COT Positioning, JODI Stocks & UKCS Production",
        description:
          "Official U.S. EIA daily spot prices for Europe Brent (RBRTE) and WTI Cushing (RWTC), 10-series WPSR & SPR crude stocks, Dual CFTC + ICE COT positioning Z-scores, JODI 11-economy stocks, and UK NSTA PPRS field production.",
        url: SITE.url,
        isAccessibleForFree: true,
        license: `${SITE.url}/data-sources`,
        creator: {
          "@type": "Organization",
          name: "U.S. Energy Information Administration, CFTC, ICE Futures Europe, JODI & UK NSTA",
          url: `${SITE.url}/data-sources`,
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
              variableMeasured: [
                "Brent crude oil (EIA RBRTE)",
                "WTI crude oil (EIA RWTC)",
                "CFTC & ICE COT Positioning",
                "UK NSTA PPRS Production",
              ],
            }),
      },
    ],
  };

  return (
    <>
      <JsonLd data={homeSchema} />

      <MarketHero>
        <p className="issue-line">
          <span>Oil market brief</span>
          {lead.day && <time dateTime={lead.day}>{formatPriceDate(lead.day)}</time>}
          {lead.stale && <strong>Stale</strong>}
        </p>
        <h1>{lead.title} <em>{lead.figure}</em></h1>
        <p className="lead-summary" data-speakable="home-summary">{lead.summary}</p>
        <Quotes lead={lead} series={trend} />
        <p className="lead-source">
          <Link prefetch={false} href="/data-sources">EIA spot</Link> · Delayed · USD per barrel · Daily changes
        </p>
      </MarketHero>

      {releases[0] && <div className="next-band">
        <div className="container-site">
          <Link prefetch={false} href="/calendar">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true">
              <rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 2v6m8-6v6"/>
            </svg>
            <span>Next release</span>
            <strong>{releases[0].title}</strong>
            <time>{releases[0].whenUk}</time>
          </Link>
          <Link prefetch={false} className="widget-link" href="/widget">
            <svg width="16" height="20" viewBox="0 0 16 20" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true"><rect x="2" y="1" width="12" height="18" rx="2"/><path d="M6 16h4"/></svg>
            Phone widget
          </Link>
        </div>
      </div>}

      <div className="container-site edition">
        <div className="lead-grid">
          <section aria-labelledby="prices-h" className="preview-panel">
            <header className="panel-heading">
              <h2 id="prices-h">Price history</h2>
              <Link prefetch={false} href="/crude-oil-prices">Price desk →</Link>
            </header>
            <DeferredSpotChart latest={latestSpot} steoRelease={steo.release_date}
              preview={<PricePreview brent={trend.brent} wti={trend.wti} a={lead.a} b={lead.b} />} />
            {(wtiFiveYear || brentFiveYear) && <div className="px-4 py-2">
              {wtiFiveYear ? <FiveYearRange context={wtiFiveYear} /> : brentFiveYear && <FiveYearRange context={brentFiveYear} />}
            </div>}
          </section>
          <aside className="release-rail">
            <ReleaseStatusStrip eiaWeekEnding={stored.eiaWeekEnding} cotReportDate={stored.cotReportDate} />
            <div className="desk-reading">
              <h2 className="h2">Market research</h2>
              <Link prefetch={false} href="/daily-briefing">Daily briefing <span>→</span></Link>
              <Link prefetch={false} href="/chartbook">Monthly chartbook <span>→</span></Link>
              <Link prefetch={false} href="/dashboard#my-desk">Customise my desk <span>→</span></Link>
              {noteResult.status === "ready" && noteResult.fallback && <p>Last successful note. A newer note did not load.</p>}
            </div>
          </aside>
        </div>

        <div className="lead-grid">
          <section className="preview-panel" aria-labelledby="stocks-h">
            <header className="panel-heading">
              <h2 id="stocks-h">US crude inventories</h2>
              <Link prefetch={false} href="/eia-weekly">EIA Weekly →</Link>
            </header>
            {seasonalLatest ? <DeferredSeasonalChart latest={seasonalLatest} /> : <WeeklyPreview />}
            <BarrelReading reading={barrelReading} />
          </section>
          <section className="signal-rail">
            <h2 className="h2">Supply and positioning</h2>
            {signals.map(card => (
              <details key={card.id}>
                <summary><span>{card.label}</span><strong>{card.value}</strong></summary>
                <DataCardView card={card} />
              </details>
            ))}
          </section>
        </div>

        <section aria-labelledby="physical-h">
          <h2 className="h2 mb-5" id="physical-h">Production and shipping</h2>
          <div className="editorial-links">
            <Link prefetch={false} href="/north-sea">
              <picture>
                <source media="(max-width: 740px)" srcSet="/images/north-sea-sm.webp" />
                <img src="/images/north-sea.webp" alt="" width="1100" height="550" loading="lazy" />
              </picture>
              <span className="eyebrow">North Sea · {ukcsCopy.month}</span>
              <h3>{nsta.summary.total_kboed.toFixed(1)} kboe/d across {nsta.summary.active_fields} fields</h3>
              <span>Explore field production →</span>
            </Link>
            <Link prefetch={false} href="/tools/flow-map">
              <picture>
                <source media="(max-width: 740px)" srcSet="/images/tanker-wake-sm.webp" />
                <img src="/images/tanker-wake.webp" alt="" width="1200" height="500" loading="lazy" />
              </picture>
              <span className="eyebrow">Maritime routes · Delayed AIS</span>
              <h3>Follow tankers through major chokepoints</h3>
              <span>Open the flow map →</span>
            </Link>
          </div>
        </section>
        <div>
          <SeaborneTerminalMap load="desktop" />
          <p className="pt-3 text-xs leading-relaxed">
            The tanker layer shows delayed AIS at one knot or faster and excludes anchored, moored and drifting vessels.
            For port dwell counts, see the <Link className="text-brass underline" href="/tools/flow-map">physical flow map</Link>.
          </p>
        </div>
        <section aria-labelledby="pillar-hubs-h" className="tool-index">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="pillar-hubs-h" className="h2">
              More ways to explore
            </h2>
            <Link prefetch={false} href="/tools" className="font-mono text-xs text-brass underline">
              All 9 tools →
            </Link>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {hubs.map((hub) => (
              <Link key={hub.href} href={hub.href} className="card card-hover block p-4">
                <span className="font-mono text-xs uppercase tracking-[0.08em] text-brass">{hub.eyebrow}</span>
                <h3 className="mt-1 text-base font-semibold text-ink-primary">{hub.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-ink-secondary">{hub.body}</p>
              </Link>
            ))}
          </div>
        </section>

      </div>
      {/* 7. Desk Bot Quick Queries (nofollow on parameterized links to protect crawl budget) */}
      <section aria-labelledby="desk-queries-h" className="container-site py-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="desk-queries-h" className="font-mono text-xs uppercase tracking-[0.08em] text-ink-muted">
            Ask Desk · Export answers as CSV
          </h2>
          <Link prefetch={false} href="/desk-bot" className="font-mono text-xs text-brass underline">
            Open Full Desk Terminal →
          </Link>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {["/cot-global", "/ukcs-fields", "/global-stocks", "/eia-summary", "/spread brent-wti", "/chokepoint hormuz"].map((command) => (
            <Link
              key={command}
              href={`/desk-bot?cmd=${encodeURIComponent(command)}`}
              rel="nofollow"
              className="inline-flex min-h-11 items-center rounded border border-border-strong px-3 py-1.5 font-mono text-xs text-brass hover:border-brass"
            >
              {command}
            </Link>
          ))}
        </div>
      </section>

      <div className="container-site py-5">
        <NewsletterSignup
          configured={newsletterFormReady()}
          location="home"
          eyebrow="Newsletter"
          heading="Free weekday morning oil brief"
          body="A weekday morning note from delayed public oil data: what moved, why, and what matters next. Market commentary for information only. It is not financial advice."
          buttonLabel="Get the weekday brief"
        />
      </div>

      <div className="container-site space-y-10 pb-16">
        <EiaPreviewLink location="home" />
        <PresentedBy location="home_sponsor" />
        <GooglePreferredSource location="home" />
        <FAQ items={faq} />
        <DisclaimerBlock />
      </div>
    </>
  );
}
