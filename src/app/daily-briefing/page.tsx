import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { briefings, type Briefing } from "@/lib/data";
import PageHeader from "@/components/PageHeader";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import GooglePreferredSource from "@/components/GooglePreferredSource";
import JsonLd from "@/components/JsonLd";
import NewsletterSignup from "@/components/NewsletterSignup";
import { newsletterFormReady } from "@/lib/newsletter";
import BottomLineCard from "@/components/BottomLineCard";
import { BrentWtiChart } from "@/components/charts/Charts";
import { SITE } from "@/lib/site";
import { getPublishedPrices } from "@/lib/published-prices";
import { getEiaWeekly } from "@/lib/eia-weekly";
import { getMarketSnapshot } from "@/lib/market-snapshot";
import { getSteoFeed } from "@/lib/steo";
import {
  crowdingSpreadAllowed,
  getGlobalPositioningFeed,
  iceRowIsStale,
  regimeLabel,
} from "@/lib/cot-positioning";
import { getGlobalInventoriesFeed } from "@/lib/global-inventories";
import { getNstaUkcsFeed } from "@/lib/nsta-ukcs";
import { num } from "@/lib/oracle-intelligence";
import { getMonitorFeedWithLiveEia } from "@/lib/monitor-live";
import { priceFigureShown, priceSourceLabel } from "@/lib/price-stamp";
import { briefingHeadlineDate } from "@/lib/briefing-date";
import BriefingBody from "@/components/BriefingBody";
import { GIE_STORAGE_UNAVAILABLE } from "@/lib/gie-access";
import { formatLongDate } from "@/lib/daily-note";

export const revalidate = 7200;

export const metadata: Metadata = pageMeta(
  "Daily crude oil and gas market briefing",
  "Automated 11-part institutional crude oil and gas morning briefing from EIA spot/WPSR/STEO, CFTC & ICE COT, JODI global stocks, and UK NSTA feeds.",
  "/daily-briefing"
);

const ARCHIVE_SECTIONS: { key: keyof Briefing; label: string }[] = [
  { key: "oil_summary", label: "1 · Oil price summary" },
  { key: "gas_summary", label: "2 · Gas market signal" },
  { key: "supply_risk", label: "3 · Supply risk" },
  { key: "demand_signal", label: "4 · Demand signal" },
  { key: "opec_note", label: "5 · OPEC / producer update" },
  { key: "inventory_signal", label: "6 · Inventory signal" },
  { key: "geopolitical_risk", label: "7 · Geopolitical risk" },
  { key: "equities_to_watch", label: "8 · Energy equities to watch" },
  { key: "uk_energy_note", label: "9 · UK / North Sea note" },
  { key: "one_chart", label: "10 · One chart to watch" },
];

function ArchiveBriefingArticle({ briefing }: { briefing: Briefing }) {
  return (
    <article id={`briefing-${briefing.date}`} className="rounded border border-border-hairline bg-surface-1 p-5">
      <header className="border-b border-ink-700 pb-3">
        <p className="font-mono text-[11px] uppercase text-steel-500">
          Historical Archive Edition — {briefing.date} · Published {briefing.last_updated.slice(0, 10)}
        </p>
        <h3 className="mt-1 text-base font-bold text-white">{briefing.headline}</h3>
      </header>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        {ARCHIVE_SECTIONS.map(({ key, label }) => (
          <div key={key}>
            <h4 className="text-[11px] font-bold uppercase tracking-wider text-gold-500">{label}</h4>
            <p className="mt-1 text-xs leading-relaxed text-steel-400">{String(briefing[key])}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 border-t border-ink-700 pt-3 text-xs text-steel-400">
        {briefing.bottom_line}
      </p>
    </article>
  );
}

export default async function DailyBriefingPage() {
  const [feed, weekly, steo] = await Promise.all([
    getPublishedPrices(),
    getEiaWeekly(),
    getSteoFeed(),
  ]);
  const positioning = getGlobalPositioningFeed();
  const jodi = getGlobalInventoriesFeed();
  const nsta = getNstaUkcsFeed();
  const monitor = await getMonitorFeedWithLiveEia();

  const brent = feed.prices.find((p) => p.ticker === "BRN" && priceFigureShown(p) && priceSourceLabel(p) === "EIA");
  const wti = feed.prices.find((p) => p.ticker === "WTI" && priceFigureShown(p) && priceSourceLabel(p) === "EIA");
  const hh = feed.prices.find((p) => p.ticker === "HH" && priceFigureShown(p) && priceSourceLabel(p) === "EIA");
  const paired = brent && wti && brent.last_updated.slice(0, 10) === wti.last_updated.slice(0, 10)
    ? { date: brent.last_updated.slice(0, 10), brent: brent.price, wti: wti.price }
    : null;

  const wtiCot = positioning.contracts.find((c) => c.id === "cftc-wti");
  const brentCot = positioning.contracts.find((c) => c.id === "ice-brent");
  const gasoilCot = positioning.contracts.find((c) => c.id === "ice-gasoil");

  const commercialCrude = weekly?.report.lines.find((l) => l.seriesId === "WCESTUS1");
  const sprCrude = weekly?.report.lines.find((l) => l.seriesId === "WCSSTUS1");
  const cushing = weekly?.report.lines.find((l) => l.seriesId === "W_EPC0_SAX_YCUOK_MBBL");

  const euGasPct = monitor.gas_storage.status === "ok" ? num(monitor.gas_storage.values, "eu_storage_pct_full") : null;
  const euGasDate = monitor.gas_storage.status === "ok" ? monitor.gas_storage.asOf : null;
  const usdBroad = monitor.macro.status === "ok" ? num(monitor.macro.values, "broad_dollar_index") : null;
  const real10y = monitor.macro.status === "ok" ? num(monitor.macro.values, "real_yield_10y_pct") : null;

  const liveDate = feed.eiaUpdated ?? positioning.as_of;
  const headlineDate = briefingHeadlineDate(liveDate);
  const gasStorageLoaded = monitor.gas_storage.status === "ok";
  const gasFeedPhrase = gasStorageLoaded
    ? "GIE AGSI+"
    : "GIE AGSI+ (currently unavailable)";

  const liveSections = [
    {
      label: "1 · Oil Benchmark Summary (EIA Spot)",
      body:
        brent && wti && paired && feed.eia
          ? `EIA Spot Europe Brent (RBRTE) printed $${brent.price.toFixed(2)}/bbl (${brent.daily_change >= 0 ? "+" : ""}${brent.daily_change.toFixed(2)}%) and Cushing WTI (RWTC) printed $${wti.price.toFixed(2)}/bbl (${wti.daily_change >= 0 ? "+" : ""}${wti.daily_change.toFixed(2)}%) as of ${briefingHeadlineDate(paired.date)}. The transatlantic Brent–WTI spread stands at $${(paired.brent - paired.wti).toFixed(2)}/bbl.`
          : `EIA spot figures temporarily unavailable. Latest scheduled public monitor and positioning feeds remain active (${positioning.as_of}). Visit /crude-oil-prices for benchmark series.`,
    },
    {
      label: "2 · Natural Gas & EU Storage Signal",
      body: `${
        hh && feed.eia
          ? `EIA Henry Hub spot (RNGWHHD) printed $${hh.price.toFixed(2)}/MMBtu.`
          : "Henry Hub spot is tracked via EIA series RNGWHHD."
      } ${
        euGasPct != null
          ? `GIE AGSI+ European Union underground gas storage stands at ${euGasPct.toFixed(1)}% full (as of ${euGasDate}).`
          : `${GIE_STORAGE_UNAVAILABLE} European TTF and UK NBP exchange futures are not displayed without a redistribution licence.`
      }`,
    },
    {
      label: "3 · Physical Supply & Unplanned Outages",
      body: steo
        ? `EIA STEO world liquid fuels production stands at ${steo.balance?.supply.toFixed(2) ?? "—"} mb/d (${steo.balance?.period ?? steo.fetchedAt.slice(0, 7)}). Tracked OPEC unplanned disruptions (PADI_OPEC) and Strait of Hormuz routing constraints are detailed on /opec-supply-risk.`
        : `Supply-route news velocity across Hormuz, Bab el-Mandeb / Red Sea, Suez and Libyan export terminals is tracked continuously via GDELT on /tools/supply-news.`,
    },
    {
      label: "4 · Global Demand & Macro Cross-Currents",
      body: `${
        steo?.balance
          ? `EIA STEO estimates world liquid fuels consumption at ${steo.balance.demand.toFixed(2)} mb/d (${steo.balance.period}), implying a ${steo.balance.balance >= 0 ? "+" : ""}${steo.balance.balance.toFixed(2)} mb/d global balance.`
          : `JODI-Oil global demand across 11 major economies (${jodi.as_of}) is published on /tools/global-inventories.`
      } ${
        usdBroad != null && real10y != null
          ? `Macro backdrop (FRED): Trade-weighted Broad USD Index at ${usdBroad.toFixed(2)}; 10-Year US TIPS real yield at ${real10y.toFixed(2)}%.`
          : ""
      }`,
    },
    {
      label: "5 · OPEC+ & Spare Capacity Accounting",
      body: `EIA STEO surplus capacity accounting reflects both the UAE's exit from OPEC effective May 2026 and the reclassification of export-constrained Gulf barrels into unplanned outages (PADI_OPEC). Read our full methodology forensics at /research-library/opec-spare-capacity-forensics-2026.`,
    },
    {
      label: "6 · US WPSR, SPR & Global 4-Hub Inventories",
      body: commercialCrude
        ? `EIA WPSR (${weekly?.report.weekEnding}): US commercial crude stocks at ${commercialCrude.millionBarrels.toFixed(1)} mb (${
            commercialCrude.changeMillionBarrels != null
              ? `${commercialCrude.changeMillionBarrels >= 0 ? "+" : ""}${commercialCrude.changeMillionBarrels.toFixed(2)} mb w/w`
              : "latest print"
          })${
            sprCrude ? `, SPR at ${sprCrude.millionBarrels.toFixed(1)} mb` : ""
          }${cushing ? `, and Cushing at ${cushing.millionBarrels.toFixed(1)} mb` : ""}. Combined Commercial + SPR reconciliation and 4-week adjustment forensics are on /eia-weekly; JODI 11-economy stocks (${jodi.as_of}) are on /tools/global-inventories.`
        : `JODI-Oil closing crude & product stocks across the US, China, India, Japan, Korea, Singapore and Europe (${jodi.as_of}) are on /tools/global-inventories; US WPSR commercial + SPR reconciliation is on /eia-weekly.`,
    },
    {
      label: "7 · Dual CFTC & ICE Speculative Positioning",
      body:
        wtiCot && brentCot
          ? `NYMEX WTI managed-money net, report ${wtiCot.report_date}, sits at ${wtiCot.managed_money_net.toLocaleString("en-GB")} contracts (${wtiCot.percentile_52w.toFixed(0)}th 52w percentile, Z=${wtiCot.zscore_52w?.toFixed(2) ?? "0.00"}, ${regimeLabel(wtiCot.crowding_regime)}). ICE Brent, report ${brentCot.report_date}${
              iceRowIsStale(brentCot.report_date, wtiCot.report_date) ? " (stale ICE cycle)" : ""
            }, sits at ${brentCot.managed_money_net.toLocaleString("en-GB")} contracts (${brentCot.percentile_52w.toFixed(0)}th 52w percentile, Z=${brentCot.zscore_52w?.toFixed(2) ?? "0.00"}).${
              crowdingSpreadAllowed(brentCot.report_date, wtiCot.report_date)
                ? ""
                : " The Brent–WTI crowding spread is withheld because the ICE and NYMEX report dates diverge."
            }${
              gasoilCot
                ? ` ICE Gasoil, report ${gasoilCot.report_date}${
                    iceRowIsStale(gasoilCot.report_date, wtiCot.report_date) ? " (stale ICE cycle)" : ""
                  }, net sits at ${gasoilCot.managed_money_net.toLocaleString("en-GB")} contracts.`
                : ""
            }`
          : "52-week CFTC and ICE Futures Europe COT positioning is published on /tools/positioning.",
    },
    {
      label: "8 · Listed Energy Issuers & Filing Coverage",
      body: `25 verified listed issuers across 12 energy subsectors (HBR, ITH, SQZ, ENQ, BP., SHEL, TTE, EQNR, XOM, CVX, COP, FANG, CNQ, EQT, LNG, EPD, ENB, SLB, FTI, NE, FRO, STNG, VLO, GALP, TLW) are tracked factually on /watchlist and /company-intelligence. Descriptive coverage only — never investment advice.`,
    },
    {
      label: "9 · UK Continental Shelf (NSTA PPRS) & Fiscal Note",
      body: `Official NSTA PPRS returns (${nsta.summary.period}) show total UKCS output at ${nsta.summary.total_kboed.toFixed(1)} kboe/d (${nsta.summary.liquids_kbd.toFixed(1)} kb/d liquids, ${nsta.summary.gas_mmscfd.toFixed(0)} MMscf/d gas across ${nsta.summary.active_fields} active fields, ${nsta.summary.yoy_total_pct_change}% YoY), led by ${nsta.top_operators
        .slice(0, 4)
        .map((row) => `${row.operator_group} (${row.total_kboed.toFixed(1)} kboe/d)`)
        .join(", ")}. Model 78% EPL cash flows on /tools/ukcs-fiscal.`,
    },
    {
      label: "10 · Key Chart & Exportable Dataset",
      body: `Use the interactive Brent–WTI chart above or visit /chartbook for the printable Monthly Global & UKCS Oil Chartbook with one-click CSV and watermarked PNG media reproduction exports.`,
    },
  ];

  const generatedAt = new Date().toISOString();
  const sourceCitations = [
    "https://www.eia.gov/dnav/pet/pet_pri_spt_s1_d.htm",
    "https://www.eia.gov/petroleum/supply/weekly/",
    "https://www.eia.gov/outlooks/steo/",
    "https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm",
    "https://www.ice.com/report/122",
    "https://www.jodidata.org/oil/",
    "https://www.nstauthority.co.uk/data-and-insights/",
    "https://fred.stlouisfed.org/",
  ];
  const liveJsonLd = {
    "@context": "https://schema.org",
    "@type": "NewsArticle",
    headline: `The Crude Oracle Automated Multi-Agency Energy Briefing (${headlineDate})`,
    datePublished: generatedAt,
    dateModified: positioning.fetched_utc,
    temporalCoverage: liveDate.slice(0, 10),
    image: [`${SITE.url}/og-logo.jpg`],
    description:
      "Daily institutional crude oil, natural gas, COT positioning, JODI inventory, and NSTA UKCS market briefing.",
    articleSection: "Daily Energy Briefing",
    inLanguage: "en-GB",
    isAccessibleForFree: true,
    author: { "@type": "Person", name: "David John Miller CEng", url: `${SITE.url}/about` },
    publisher: { "@id": `${SITE.url}/#organization` },
    mainEntityOfPage: `${SITE.url}/daily-briefing`,
    isBasedOn: sourceCitations,
    citation: sourceCitations,
  };

  const sourceDateLabel = (value: string | null): string => {
    if (!value) return "date not loaded";
    if (/^\d{4}-\d{2}-\d{2}/.test(value)) return formatLongDate(value);
    if (/^\d{4}-\d{2}$/.test(value)) {
      return new Intl.DateTimeFormat("en-GB", { month: "short", year: "numeric", timeZone: "UTC" }).format(
        new Date(`${value}-01T00:00:00Z`),
      );
    }
    return value;
  };
  const sourceRows = [
    {
      label: "EIA daily spot prices",
      href: "https://www.eia.gov/dnav/pet/pet_pri_spt_s1_d.htm",
      date: paired?.date ?? feed.eiaUpdated?.slice(0, 10) ?? null,
    },
    {
      label: "EIA Weekly Petroleum Status Report",
      href: "https://www.eia.gov/petroleum/supply/weekly/",
      date: weekly?.report.weekEnding ?? getMarketSnapshot().eia.rows[0]?.weekEnding ?? null,
    },
    {
      label: "EIA Short-Term Energy Outlook",
      href: "https://www.eia.gov/outlooks/steo/",
      date: steo?.releaseDate ?? null,
    },
    {
      label: "CFTC Commitments of Traders",
      href: "https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm",
      date: wtiCot?.report_date ?? positioning.as_of,
    },
    {
      label: "ICE Futures Europe Commitments of Traders",
      href: "https://www.ice.com/report/122",
      date: brentCot?.report_date ?? null,
    },
    {
      label: "JODI-Oil",
      href: "https://www.jodidata.org/oil/",
      date: jodi.as_of,
    },
    {
      label: "UK NSTA",
      href: "https://www.nstauthority.co.uk/data-and-insights/",
      date: nsta.summary.period || nsta.as_of,
    },
    {
      label: "FRED",
      href: "https://fred.stlouisfed.org/",
      date: monitor.macro.status === "ok" ? monitor.macro.asOf : null,
    },
  ];

  return (
    <>
      <JsonLd data={liveJsonLd} />
      <PageHeader
        eyebrow={`Multi-Agency Edition · Data as of ${headlineDate}`}
        title="The Crude Oracle Daily Briefing"
        intro={`Automated 11-part institutional morning note synthesized directly from official US EIA, CFTC, ICE Futures Europe, ${gasFeedPhrase}, JODI-Oil and UK NSTA public feeds—every figure dated, sourced and reproducible.`}
      />
      <div className="container-site space-y-10 py-10">
        <p className="max-w-3xl text-sm leading-relaxed text-steel-300">
          This page is the full multi-source briefing. EIA daily spot notes are on{" "}
          <Link href="/daily" className="font-semibold text-gold-400 hover:text-gold-300">
            /daily
          </Link>
          .
        </p>
        <p className="text-lg font-semibold text-white">Data as of {headlineDate}</p>
        <BottomLineCard feed={feed} />
        <BrentWtiChart latest={paired} />

        {/* 11-Part Multi-Agency Briefing */}
        <article className="card p-6 sm:p-8">
          <header className="flex flex-wrap items-baseline justify-between gap-2 border-b border-ink-700 pb-5">
            <div>
              <p className="eyebrow">Automated Desk Note — {headlineDate}</p>
              <h2 className="mt-2 text-xl font-bold text-white sm:text-2xl">
                Global Crude Benchmarks, Dual CFTC/ICE Positioning, 4-Hub Stocks & UKCS Field Output
              </h2>
            </div>
            <Link href="/chartbook" className="font-mono text-xs text-gold-400 underline">
              Open Printable Chartbook →
            </Link>
          </header>

          <div className="mt-6 space-y-5">
            {liveSections.map((sec) => (
              <section key={sec.label}>
                <h3 className="text-xs font-bold uppercase tracking-widest text-gold-500">{sec.label}</h3>
                <BriefingBody text={sec.body} />
              </section>
            ))}

            <section className="rounded-lg border border-gold-600/40 bg-navy-900/30 p-5">
              <h3 className="text-xs font-bold uppercase tracking-widest text-gold-500">
                11 · Institutional Governance & Bottom Line
              </h3>
              <p className="mt-1.5 text-sm leading-relaxed text-steel-200">
                All figures in this briefing come directly from official public statistical and regulatory releases (EIA, CFTC, ICE Futures Europe, FRED, {gasStorageLoaded ? "GIE AGSI+, " : ""}JODI-Oil, and UK NSTA PPRS). {gasStorageLoaded ? "" : "GIE AGSI+ EU gas storage is currently unavailable and is not treated as an active feed. "}Unlicensed exchange futures and PRA physical assessments are never estimated or fabricated. Published strictly for factual market research — never financial or trading advice.
              </p>
            </section>
          </div>
        </article>

        <section aria-labelledby="briefing-sources-h" className="card p-6">
          <h2 id="briefing-sources-h" className="text-base font-semibold text-white">
            Sources & data dates
          </h2>
          <ul className="mt-3 space-y-1.5 text-sm leading-relaxed text-steel-300">
            {sourceRows.map((row) => (
              <li key={row.href}>
                <a
                  href={row.href}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="font-semibold text-gold-400 underline hover:text-gold-300"
                >
                  {row.label}
                </a>
                {` — ${sourceDateLabel(row.date)}`}
              </li>
            ))}
          </ul>
          <p className="mt-4 text-sm font-medium text-steel-200">Delayed public data. Not financial advice.</p>
        </section>

        <GooglePreferredSource location="daily_briefing" />
        <NewsletterSignup configured={newsletterFormReady()} location="daily_briefing" />

        {/* Collapsible July 2026 Historical Editorial Archive */}
        <details className="card group">
          <summary className="cursor-pointer list-none font-mono text-xs uppercase tracking-[0.08em] text-steel-400 hover:text-white">
            <span className="mr-2 inline-block transition group-open:rotate-90">▸</span>
            Historical Editorial Archive (July 2026 — {briefings.length} preserved notes, not current prices)
          </summary>
          <div className="mt-5 space-y-6 border-t border-border-hairline pt-5">
            <p className="text-xs text-steel-500">
              Preserved July 2026 manual editorial notes for historical continuity. These entries do not reflect current market prices.
            </p>
            {briefings.map((b) => (
              <ArchiveBriefingArticle key={b.date} briefing={b} />
            ))}
          </div>
        </details>

        <DisclaimerBlock />
      </div>
    </>
  );
}
