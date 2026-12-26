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
import { formatLongDate } from "@/lib/daily-note";
import { getEiaSeasonalSuite, latestSeasonalPrint } from "@/lib/eia-seasonal";
import { fiveYearForTicker } from "@/lib/five-year";
import { getHistoricalSpotSeries } from "@/lib/historical-feed";
import { storedReleaseDates } from "@/lib/release-status";
import { newsletterFormReady } from "@/lib/newsletter";
import { crowdingSpreadAllowed, getGlobalPositioningFeed } from "@/lib/cot-positioning";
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
  const wtiCot = positioning.contracts.find((c) => c.id === "cftc-wti");
  const brentCot = positioning.contracts.find((c) => c.id === "ice-brent");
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
      (brentQuote && wtiQuote ? Math.round((brentQuote.price - wtiQuote.price) * 100) / 100 : null),
    spreadDate:
      loadedReading.spreadDate ??
      tapeLatest?.date ??
      latestNote?.spread?.date ??
      (brentQuote && wtiQuote && brentQuote.last_updated.slice(0, 10) === wtiQuote.last_updated.slice(0, 10)
        ? brentQuote.last_updated.slice(0, 10)
        : null),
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

      {/* 1. Above-the-Fold Institutional Header + 4-Card Live Telemetry Strip */}
      <header className="container-site border-b border-border-hairline px-4 py-7 sm:py-9">
        <p className="eyebrow">Official EIA · CFTC & ICE COT · JODI · UK NSTA · 100% Open Access</p>
        <h1 className="mt-2 max-w-4xl font-serif text-3xl text-ink-primary sm:text-5xl">
          Institutional Crude Oil, Storage & Positioning Intelligence
        </h1>
        <p
          data-speakable="home-summary"
          className="mt-3 max-w-3xl text-sm leading-relaxed text-ink-secondary"
        >
          Auditable U.S. EIA Brent (RBRTE) and WTI (RWTC) spot benchmarks, Wednesday WPSR commercial + SPR stock and WCRNTUS2 adjustment forensics, Dual CFTC and ICE 52-week crowding Z-scores, JODI 11-economy stocks, and UK Continental Shelf NSTA field economics — timestamped to primary agencies.
        </p>
        <p className="mt-3">
          <Link
            href="/widget"
            className="inline-flex min-h-11 items-center border border-brass/50 px-3 py-2 font-mono text-xs font-semibold uppercase tracking-[0.08em] text-brass hover:border-brass hover:text-ink-primary"
          >
            Phone Widget
          </Link>
        </p>

        {/* 4-Card Above-the-Fold Telemetry Strip */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Link href="/crude-oil-prices" className="card card-hover block p-3.5">
            <span className="font-mono text-xs uppercase tracking-[0.08em] text-ink-muted">
              Brent vs WTI Spot (EIA)
            </span>
            <span className="num mt-1 block text-lg font-bold text-ink-primary">
              {latestNote
                ? `$${latestNote.brent.window.latest.value.toFixed(2)} / $${latestNote.wti.window.latest.value.toFixed(2)}`
                : "See Spot Board →"}
            </span>
            <span className="mt-0.5 block font-mono text-xs text-brass">
              {latestNote?.spread
                ? `Spread ${latestNote.spread.value >= 0 ? "+" : ""}$${latestNote.spread.value.toFixed(2)}/bbl · ${latestNote.date}`
                : "Series RBRTE & RWTC →"}
            </span>
            {wtiFiveYear ? <FiveYearRange context={wtiFiveYear} /> : brentFiveYear ? <FiveYearRange context={brentFiveYear} /> : null}
          </Link>

          <Link href="/tools/positioning" className="card card-hover block p-3.5">
            <span className="font-mono text-xs uppercase tracking-[0.08em] text-ink-muted">
              WTI vs ICE Brent COT (WTI {wtiCot?.report_date ?? positioning.as_of} · Brent {brentCot?.report_date ?? "—"})
            </span>
            <span className="num mt-1 block text-lg font-bold text-ink-primary">
              {wtiCot?.zscore_52w != null ? `${wtiCot.zscore_52w.toFixed(2)}σ` : "—"} vs{" "}
              {brentCot?.zscore_52w != null ? `${brentCot.zscore_52w.toFixed(2)}σ` : "—"}
            </span>
            <span className="mt-0.5 block font-mono text-xs text-brass">
              {crowdingSpreadAllowed(brentCot?.report_date, wtiCot?.report_date)
                ? `WTI ${wtiCot?.managed_money_net.toLocaleString("en-GB")} · Brent ${brentCot?.managed_money_net.toLocaleString("en-GB")} net →`
                : `ICE Brent ${brentCot?.report_date ?? "—"} and NYMEX WTI ${wtiCot?.report_date ?? "—"} are different report dates, so the crowding spread is withheld →`}
            </span>
          </Link>

          <Link href="/north-sea" className="card card-hover block p-3.5">
            <span className="font-mono text-xs uppercase tracking-[0.08em] text-ink-muted">
              UKCS NSTA Output ({nsta.as_of})
            </span>
            <span className="num mt-1 block text-lg font-bold text-ink-primary">
              {nsta.summary.total_kboed.toFixed(1)} kboe/d
            </span>
            <span className="mt-0.5 block font-mono text-xs text-bear">
              {nsta.summary.yoy_total_pct_change}% YoY · {nsta.summary.active_fields} fields · 78% EPL →
            </span>
          </Link>

          <Link href="/chartbook" className="card card-hover block border-brass/50 p-3.5">
            <span className="font-mono text-xs uppercase tracking-[0.08em] text-brass">
              Executive Briefing Pack
            </span>
            <span className="mt-1 block text-base font-bold text-ink-primary">
              Monthly Oil Chartbook →
            </span>
            <span className="mt-0.5 block font-mono text-xs text-ink-secondary">
              Printable PDF · CSV & Press PNGs
            </span>
          </Link>
        </div>
      </header>

      <BarrelReading reading={barrelReading} />

      <div className="container-site py-4">
        <ReleaseStatusStrip eiaWeekEnding={stored.eiaWeekEnding} cotReportDate={stored.cotReportDate} />
      </div>

      {/* Start here: plain-English bottom line for new readers */}
      <section aria-labelledby="start-here-h" className="container-site py-6">
        <h2 id="start-here-h" className="font-serif text-2xl text-ink-primary">
          Start here — today&apos;s bottom line in plain English
        </h2>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-secondary">
          {latestNote
            ? latestNote.summary[0]
            : "The latest daily note is being prepared from the most recent official releases."}{" "}
          Every number below is a delayed official print with its source and date attached — free to read, export
          and cite, and never dressed up as a live price.
        </p>
        <ol className="mt-4 grid gap-3 sm:grid-cols-3">
          <li className="card p-4">
            <span className="font-mono text-xs uppercase tracking-[0.08em] text-brass">1 · What changed</span>
            <p className="mt-1 text-sm text-ink-secondary">
              Read the <Link href="/daily" className="text-gold-400 underline">daily note</Link> for what moved in
              prices, stocks and positioning since the last official release.
            </p>
          </li>
          <li className="card p-4">
            <span className="font-mono text-xs uppercase tracking-[0.08em] text-brass">2 · Check the receipts</span>
            <p className="mt-1 text-sm text-ink-secondary">
              Every module shows its source, data date and freshness status. How each figure is worked out is on the{" "}
              <Link href="/methodology" className="text-gold-400 underline">methodology page</Link>.
            </p>
          </li>
          <li className="card p-4">
            <span className="font-mono text-xs uppercase tracking-[0.08em] text-brass">3 · Know what&apos;s next</span>
            <p className="mt-1 text-sm text-ink-secondary">
              The <Link href="/calendar" className="text-gold-400 underline">release calendar</Link> lists the next
              EIA, COT and agency prints, so you know when each number will move.
            </p>
          </li>
        </ol>
      </section>

      {/* 2. Above-the-Fold 1-Step Morning Brief Capture */}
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

      {/* 3. Primary Benchmark Chart + Daily Note & Release Countdown (Above Map!) */}
      <div className="container-site space-y-px bg-border-hairline py-px">
        <div className="hairline-grid lg:grid-cols-12">
          <section className="bg-canvas lg:col-span-8">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border-hairline px-4 py-3">
              <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.08em] text-ink-secondary">
                Brent, WTI, Spread & Henry Hub (EIA Spot)
              </h2>
              <Link
                href="/crude-oil-prices"
                className="inline-flex min-h-[32px] items-center rounded border border-brass/50 px-3 py-1 font-mono text-xs tracking-[0.06em] text-brass hover:border-brass hover:text-ink-primary"
              >
                Open Prices & Spreads →
              </Link>
            </header>
            <DeferredSpotChart latest={latestSpot} />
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
                  <p className="mt-3 font-mono text-xs uppercase tracking-[0.08em] text-ink-muted">
                    Last successful read. A newer note did not load.
                  </p>
                ) : null}
              </>
            ) : (
              <>
                <p className="eyebrow">Daily note</p>
                <h2 className="mt-2 font-serif text-2xl text-ink-primary">Daily Briefing</h2>
                <p className="mt-3 text-sm leading-relaxed text-ink-secondary">
                  Read our 11-part multi-agency synthesis across EIA WPSR, Dual CFTC+ICE COT, JODI global stocks, and UK NSTA field returns.
                </p>
              </>
            )}
            <div className="mt-4 flex flex-wrap gap-2">
              <Link
                href="/daily"
                className="inline-flex min-h-[32px] items-center rounded border border-brass/50 px-3 py-1 font-mono text-xs tracking-[0.06em] text-brass hover:border-brass hover:text-ink-primary"
              >
                Read Morning Note →
              </Link>
              <Link
                href="/daily-briefing"
                className="inline-flex min-h-[32px] items-center rounded border border-border-strong px-3 py-1 font-mono text-xs tracking-[0.06em] text-ink-secondary hover:text-ink-primary"
              >
                11-Part Briefing →
              </Link>
            </div>
            <ul className="mt-6 space-y-2 border-t border-border-hairline pt-4">
              {releases.map((item) => (
                <li key={item.id} className="flex justify-between gap-3 font-mono text-xs text-ink-secondary">
                  <span>{item.title}</span>
                  <span className="num text-ink-muted">{item.whenUk}</span>
                </li>
              ))}
            </ul>
          </aside>
        </div>

        {/* 4. Crawlable 6-Card Institutional Pillar Hub Grid */}
        <section aria-labelledby="pillar-hubs-h" className="bg-surface-1 p-4 sm:p-6">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="pillar-hubs-h" className="font-sans text-xs font-semibold uppercase tracking-[0.08em] text-ink-secondary">
              Core Data Monitors & Quantitative Models
            </h2>
            <Link href="/tools" className="font-mono text-xs text-brass underline">
              All 9 tools →
            </Link>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {hubs.map((hub) => (
              <Link key={hub.href} href={hub.href} className="card card-hover block p-4">
                <span className="font-mono text-xs uppercase tracking-[0.08em] text-brass">{hub.eyebrow}</span>
                <h3 className="mt-1 text-base font-semibold text-ink-primary">{hub.title}</h3>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-secondary">{hub.body}</p>
              </Link>
            ))}
          </div>
        </section>

        {/* 5. EIA Ex-COVID 5-Year Stock Band + Supply & Demand Cards */}
        <div className="hairline-grid lg:grid-cols-12">
          <section className="flex flex-col bg-canvas lg:col-span-7">
            <header className="flex flex-wrap items-center justify-between gap-2 border-b border-border-hairline px-4 py-3">
              <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.08em] text-ink-secondary">
                EIA Five-Year Stock Band (Ex-COVID Toggle)
              </h2>
              <Link
                href="/eia-weekly"
                className="inline-flex min-h-[32px] items-center rounded border border-brass/50 px-3 py-1 font-mono text-xs tracking-[0.06em] text-brass hover:border-brass hover:text-ink-primary"
              >
                Open WPSR & SPR Forensics →
              </Link>
            </header>
            <DeferredSeasonalChart latest={seasonalLatest} />
          </section>
          <section className="bg-surface-1 p-4 lg:col-span-5">
            <h2 className="font-sans text-xs font-semibold uppercase tracking-[0.08em] text-ink-secondary">
              Supply, Positioning & Physical Signals
            </h2>
            <div className="mt-3 space-y-3">
              {signals.map((card) => (
                <DataCardView key={card.id} card={card} />
              ))}
            </div>
          </section>
        </div>
      </div>

      {/* 6. Maritime Chokepoint Map (Desktop live; Mobile collapsible to prevent 850px scroll wall) */}
      <div className="hidden lg:block">
        <SeaborneTerminalMap load="desktop" />
      </div>
      <details className="container-site my-4 border border-border-hairline bg-surface-1 p-4 lg:hidden">
        <summary className="cursor-pointer font-mono text-xs uppercase tracking-[0.08em] text-brass">
          Expand Global Maritime Chokepoint Map (Hormuz, Bab el-Mandeb, Suez, Malacca)
        </summary>
        <div className="mt-3">
          <SeaborneTerminalMap load="desktop" />
        </div>
      </details>
      <p className="container-site mt-2 font-mono text-xs leading-relaxed text-ink-muted">
        The tanker layer is delayed AIS for hulls at or above 1 knot. It leaves out anchored, moored and drifting hulls, so it cannot detect floating storage. A separate dwell count for Fujairah, Singapore, Rotterdam and the US Gulf Coast is on the physical flow map.
      </p>

      {/* 7. Desk Bot Quick Queries (nofollow on parameterized links to protect crawl budget) */}
      <section aria-labelledby="desk-queries-h" className="container-site py-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 id="desk-queries-h" className="font-mono text-xs uppercase tracking-[0.08em] text-ink-muted">
            Instant Desk Bot Slash Queries (CSV Exportable):
          </h2>
          <Link href="/desk-bot" className="font-mono text-xs text-brass underline">
            Open Full Desk Terminal →
          </Link>
        </div>
        <div className="mt-2.5 flex flex-wrap gap-2">
          {["/cot-global", "/ukcs-fields", "/global-stocks", "/eia-summary", "/spread brent-wti", "/chokepoint hormuz"].map((command) => (
            <Link
              key={command}
              href={`/desk-bot?cmd=${encodeURIComponent(command)}`}
              rel="nofollow"
              className="min-h-[32px] border border-border-strong px-3 py-1.5 font-mono text-xs text-brass hover:border-brass"
            >
              {command}
            </Link>
          ))}
        </div>
      </section>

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
