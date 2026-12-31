import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import DataMeta from "@/components/DataMeta";
import GooglePreferredSource from "@/components/GooglePreferredSource";
import PresentedBy from "@/components/PresentedBy";
import SubscribeCTA from "@/components/SubscribeCTA";
import FAQ from "@/components/FAQ";
import JsonLd from "@/components/JsonLd";
import { EiaCrudeStocksSnapshot } from "@/components/MarketSnapshot";
import {
  getEiaWeekly,
  type AdjustmentForensics,
  type SprReconciliation,
  type WeeklyFlowLine,
  type WeeklyStockLine,
} from "@/lib/eia-weekly";
import { getEiaSeasonalSuite, latestSeasonalPrint } from "@/lib/eia-seasonal";
import EiaPreviewLink from "@/components/EiaPreviewLink";
import SeasonalChart from "@/components/viz/SeasonalChart";
import SectionJumpBar from "@/components/SectionJumpBar";
import ChartSummaryTable from "@/components/charts/ChartSummaryTable";
import { cardReleaseStatus } from "@/lib/card-freshness";
import { formatLongDate } from "@/lib/daily-note";
import { formatLondonTimestamp } from "@/lib/release-calendar";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const revalidate = 7200;

export const metadata: Metadata = pageMeta(
  "EIA WPSR & WCRNTUS2 Stock Forensics",
  "EIA Weekly Petroleum Status Report: US commercial + SPR crude stocks, Cushing, refinery runs, WCRNTUS2 adjustment forensics, and ex-COVID 5-year bands.",
  "/eia-weekly",
  { dynamicImage: true }
);

const WPSR_FAQ = [
  {
    q: "What is the EIA crude oil adjustment factor (series WCRNTUS2)?",
    a: "WCRNTUS2 ('Unaccounted-for Crude Oil') is the balancing residual reconciling EIA weekly survey estimates of domestic field production, net imports, refinery inputs and stock changes. Persistent positive readings signal understated US condensate/crude output or export-customs timing lags.",
  },
  {
    q: "Why track combined US Commercial Crude (WCESTUS1) plus SPR (WCSSTUS1)?",
    a: "Strategic Petroleum Reserve releases add physical barrels to the commercial market while SPR buybacks remove them. Reconciling WCESTUS1 + WCSSTUS1 measures true net U.S. sovereign-plus-private crude stock builds and draws.",
  },
  {
    q: "Why exclude 2020–2021 from the 5-year seasonal inventory band?",
    a: "Pandemic demand lockdowns in 2020–2021 created extreme outlier storage gluts that artificially inflate trailing 5-year seasonal averages and highs. Our interactive Excl. 2020–21 COVID toggle isolates normalised pre/post-pandemic storage ranges.",
  },
  {
    q: "When is the EIA Weekly Petroleum Status Report published?",
    a: "EIA releases the WPSR every Wednesday at 10:30 a.m. US Eastern (15:30 London) covering the week ending the prior Friday, shifting to Thursday at 11:00 a.m. US Eastern following US federal holidays.",
  },
];

function signed(value: number, digits = 3): string {
  const text = value.toFixed(digits);
  return value > 0 ? `+${text}` : text;
}

function SprReconciliationCard({ rec }: { rec: SprReconciliation }) {
  return (
    <section
      aria-label="Commercial and SPR crude stock reconciliation"
      className="rounded-lg border border-gold-600/40 bg-gradient-to-r from-navy-900 to-ink-900 p-5"
    >
      <p className="eyebrow">Net U.S. Crude Oil Stock Reconciliation · Week Ending {formatLongDate(rec.weekEnding)}</p>
      <div className="mt-3 grid gap-4 sm:grid-cols-4">
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-steel-500">Commercial Crude (ex-SPR)</p>
          <p className="num mt-1 text-xl font-bold text-white">{rec.commercialMb.toFixed(2)} mb</p>
          {rec.commercialChangeMb != null && (
            <p className={`num text-xs ${rec.commercialChangeMb > 0 ? "text-gain" : rec.commercialChangeMb < 0 ? "text-loss" : "text-steel-300"}`}>
              {signed(rec.commercialChangeMb, 2)} mb w/w
            </p>
          )}
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-steel-500">Strategic Petroleum Reserve</p>
          <p className="num mt-1 text-xl font-bold text-white">{rec.sprMb.toFixed(2)} mb</p>
          {rec.sprChangeMb != null && (
            <p className={`num text-xs ${rec.sprChangeMb > 0 ? "text-gain" : rec.sprChangeMb < 0 ? "text-loss" : "text-steel-300"}`}>
              {signed(rec.sprChangeMb, 2)} mb w/w
            </p>
          )}
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-steel-500">Total U.S. Crude Stocks</p>
          <p className="num mt-1 text-xl font-bold text-white">{rec.totalCrudeMb.toFixed(2)} mb</p>
          <p className="text-[11px] text-steel-500">WCESTUS1 + WCSSTUS1</p>
        </div>
        <div>
          <p className="text-[10px] font-semibold uppercase tracking-widest text-steel-500">Net Total Crude Change</p>
          <p className="num mt-1 text-xl font-bold text-gold-400">
            {rec.netTotalChangeMb == null ? "n/a" : `${signed(rec.netTotalChangeMb, 2)} mb`}
          </p>
          <p className="text-[11px] text-steel-400">Reconciles SPR releases/refills</p>
        </div>
      </div>
    </section>
  );
}

function StockTable({ lines }: { lines: WeeklyStockLine[] }) {
  return (
    <div className="mt-4 overflow-x-auto rounded-lg border border-ink-700">
      <table className="table-dark min-w-[720px]">
        <caption className="sr-only">EIA weekly petroleum stocks</caption>
        <thead>
          <tr>
            <th scope="col">Series</th>
            <th scope="col">Week ending</th>
            <th scope="col">Stocks</th>
            <th scope="col">Week on week</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((line) => (
            <tr key={line.seriesId}>
              <th scope="row" className="font-medium text-steel-200">
                <a href={line.sourceUrl} className="hover:text-gold-400" target="_blank" rel="noopener noreferrer">
                  {line.name}
                </a>
                <span className="mt-0.5 block font-mono text-[10px] font-normal text-steel-500">{line.seriesId}</span>
              </th>
              <td className="whitespace-nowrap">{formatLongDate(line.weekEnding)}</td>
              <td className="num whitespace-nowrap text-white">
                {line.millionBarrels.toFixed(3)}
                <span className="mt-0.5 block text-[10px] text-steel-500">million barrels</span>
                <span className="mt-0.5 block text-[10px] text-steel-500">
                  {line.thousandBarrels.toLocaleString("en-GB")} thousand barrels
                </span>
              </td>
              <td>
                {line.changeMillionBarrels == null || line.previousWeekEnding == null ? (
                  <span className="text-steel-500">n/a</span>
                ) : (
                  <span className={`num ${line.changeMillionBarrels > 0 ? "text-gain" : line.changeMillionBarrels < 0 ? "text-loss" : "text-steel-300"}`}>
                    {signed(line.changeMillionBarrels)}
                    <span className="mt-0.5 block text-[10px] font-sans text-steel-500">
                      million barrels vs {formatLongDate(line.previousWeekEnding)}
                    </span>
                  </span>
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function FlowTable({ flows }: { flows: WeeklyFlowLine[] }) {
  if (!flows.length) return null;
  const imp = flows.find((f) => f.seriesId === "WCRIMUS2");
  const exp = flows.find((f) => f.seriesId === "WCREXUS2");
  const netImp =
    imp && exp && imp.weekEnding === exp.weekEnding
      ? Math.round((imp.value - exp.value) * 1000) / 1000
      : null;

  return (
    <section id="flows-h" aria-labelledby="flows-h-heading" className="section-anchor">
      <h2 id="flows-h-heading" className="h2">
        Refinery runs, U.S. production, crude trade &amp; adjustment
      </h2>
      <p className="mt-2 max-w-3xl text-sm text-steel-400">
        Weekly U.S. supply-and-disposition flow components from the same WPSR release. Imports, exports, field
        production and refinery gross inputs are shown in million barrels per day (mb/d); operable refinery utilization
        is in percent; unaccounted-for crude (the EIA adjustment factor) is in thousand barrels per day (kb/d).
      </p>
      <div className="mt-4 overflow-x-auto rounded-lg border border-ink-700">
        <table className="table-dark min-w-[720px]">
          <caption className="sr-only">EIA weekly U.S. crude production, refinery utilization, imports, exports and adjustment factor</caption>
          <thead>
            <tr>
              <th scope="col">Component</th>
              <th scope="col">Week ending</th>
              <th scope="col">Latest</th>
              <th scope="col">Week on week</th>
            </tr>
          </thead>
          <tbody>
            {flows.map((flow) => {
              const digits = flow.unit === "kb/d" ? 0 : flow.unit === "%" ? 1 : 3;
              return (
                <tr key={flow.seriesId}>
                  <th scope="row" className="font-medium text-steel-200">
                    <a href={flow.sourceUrl} className="hover:text-gold-400" target="_blank" rel="noopener noreferrer">
                      {flow.name}
                    </a>
                    <span className="mt-0.5 block font-mono text-[10px] font-normal text-steel-500">{flow.seriesId}</span>
                  </th>
                  <td className="whitespace-nowrap">{formatLongDate(flow.weekEnding)}</td>
                  <td className="num whitespace-nowrap text-white">
                    {flow.value.toFixed(digits)} <span className="text-xs text-steel-400">{flow.unit}</span>
                  </td>
                  <td>
                    {flow.change == null || flow.previousWeekEnding == null ? (
                      <span className="text-steel-500">n/a</span>
                    ) : (
                      <span className="num text-steel-200">
                        {signed(flow.change, digits)} {flow.unit}
                        <span className="mt-0.5 block text-[10px] font-sans text-steel-500">
                          vs {formatLongDate(flow.previousWeekEnding)}
                        </span>
                      </span>
                    )}
                  </td>
                </tr>
              );
            })}
            {netImp != null && imp && (
              <tr>
                <th scope="row" className="font-medium text-steel-200">
                  Net U.S. crude oil imports (imports minus exports)
                  <span className="mt-0.5 block font-mono text-[10px] font-normal text-steel-500">WCRIMUS2 − WCREXUS2</span>
                </th>
                <td className="whitespace-nowrap">{formatLongDate(imp.weekEnding)}</td>
                <td className="num whitespace-nowrap text-white">
                  {netImp.toFixed(3)} <span className="text-xs text-steel-400">mb/d</span>
                </td>
                <td className="text-xs text-steel-500">Derived from same-week EIA prints</td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function AdjustmentSection({ adj }: { adj: AdjustmentForensics }) {
  return (
    <section id="adj-h" aria-labelledby="adj-h-heading" className="card section-anchor">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="adj-h-heading" className="h3">
          EIA Weekly Adjustment Factor Forensics (WCRNTUS2)
        </h2>
        <span className="font-mono text-xs text-gold-400">
          4-wk avg: {adj.rolling4WeekKbd == null ? "n/a" : `${signed(adj.rolling4WeekKbd, 0)} kb/d`}
        </span>
      </div>
      <p className="mt-2 max-w-3xl text-xs leading-relaxed text-steel-400">
        EIA&apos;s &ldquo;Unaccounted-for Crude Oil&rdquo; balances weekly field production, net imports, refinery inputs
        and stock changes. Persistent positive readings indicate understated domestic supply/NGL blending or overstated
        exports; persistent negative readings indicate overstated production or uncaptured export/refinery barrels.
      </p>
      <div className="mt-4 overflow-x-auto rounded border border-ink-700">
        <table className="table-dark min-w-[540px]">
          <caption className="sr-only">Recent weekly and 4-week rolling EIA crude oil adjustment factor</caption>
          <thead>
            <tr>
              <th scope="col">Week ending</th>
              <th scope="col" className="text-right">Weekly adjustment (kb/d)</th>
              <th scope="col" className="text-right">4-week rolling mean (kb/d)</th>
            </tr>
          </thead>
          <tbody>
            {adj.recentWeeks.slice(0, 8).map((row) => (
              <tr key={row.weekEnding}>
                <td>{formatLongDate(row.weekEnding)}</td>
                <td className="num text-right text-white">{signed(row.kbd, 0)}</td>
                <td className="num text-right text-steel-300">
                  {row.rolling4WeekKbd == null ? "n/a" : signed(row.rolling4WeekKbd, 0)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default async function EiaWeeklyPage() {
  const [feed, seasonal] = await Promise.all([getEiaWeekly(), getEiaSeasonalSuite()]);
  const seasonalLatest = latestSeasonalPrint(seasonal);
  const jumpItems = [
    { id: "seasonal-h", label: "Seasonal" },
    { id: "latest-h", label: "Latest" },
    ...(feed
      ? [
          { id: "stocks-h", label: "Stocks" },
          ...(feed.report.flows.length > 0 ? [{ id: "flows-h", label: "Flows" }] : []),
          ...(feed.report.adjustmentForensics ? [{ id: "adj-h", label: "Adjustment" }] : []),
          ...(feed.report.crudeHistory.length > 0 ? [{ id: "eia-snapshot-h", label: "Recent weeks" }] : []),
        ]
      : []),
  ];
  return (
    <>
      <PageHeader
        eyebrow="Wednesday report · WPSR"
        title="EIA weekly petroleum stocks & balance"
        intro="US commercial crude, Strategic Petroleum Reserve (SPR), Cushing, gasoline and distillate stocks, plus refinery runs, crude trade flows and adjustment-factor forensics from the EIA Weekly Petroleum Status Report."
      />
      <SectionJumpBar items={jumpItems} />
      <div className="container-site space-y-8 py-10">
        <p
          data-speakable="summary"
          className="rounded border border-border-hairline bg-surface-1 px-4 py-3 text-xs leading-relaxed text-steel-300"
        >
          The Crude Oracle&apos;s EIA WPSR monitor reconciles U.S. commercial crude stocks (WCESTUS1) with Strategic Petroleum Reserve balances (WCSSTUS1), isolates the unaccounted crude adjustment factor (WCRNTUS2), and benchmarks inventories against ex-2020–2021 five-year seasonal bands to remove pandemic-era storage distortions for analysts.
        </p>

        {feed?.report.sprReconciliation ? <SprReconciliationCard rec={feed.report.sprReconciliation} /> : null}

        <section id="seasonal-h" className="section-anchor border border-border-hairline" aria-label="Five-year seasonal band">
          <div className="flex flex-wrap items-center justify-between gap-x-5 border-b border-border-hairline bg-surface-1 px-4 py-2">
            <h2 id="seasonal-heading" className="h2">US stock history</h2>
            <div className="flex flex-wrap gap-x-5 text-sm font-semibold text-brass">
              <Link href="/desk-bot?cmd=%2Feia-summary" prefetch={false} rel="nofollow" className="inline-flex min-h-11 items-center hover:underline">Desk Bot summary</Link>
              <a href="https://www.eia.gov/petroleum/supply/weekly/" className="inline-flex min-h-11 items-center hover:underline" target="_blank" rel="noopener noreferrer">EIA report ↗</a>
            </div>
          </div>
          {seasonalLatest ? (
            <ChartSummaryTable
              caption="Latest delayed EIA weekly stock print for the seasonal band"
              rows={[
                {
                  label: `${seasonalLatest.name} latest print`,
                  value: `${seasonalLatest.date} · ${seasonalLatest.value.toFixed(1)} million barrels`,
                },
                {
                  label: "Week on week",
                  value:
                    seasonalLatest.change == null
                      ? "n/a"
                      : `${seasonalLatest.change > 0 ? "+" : ""}${seasonalLatest.change.toFixed(1)} million barrels`,
                },
              ]}
            />
          ) : null}
          <SeasonalChart latest={seasonalLatest} />
        </section>

        {feed ? (
          <>
            <section id="latest-h" className="section-anchor rounded-lg border border-ink-700 bg-ink-900 p-4 text-sm leading-relaxed text-steel-300" aria-label="Latest EIA print">
              <p className="text-lg font-semibold text-white">Latest EIA print: {formatLongDate(feed.report.weekEnding)}</p>
              <p className="mt-2">
                The Weekly Petroleum Status Report is released on Wednesday at 10:30 a.m. US Eastern, for the week
                ending the previous Friday. The date above is that week-ending date, not the Wednesday this page was
                opened. A US holiday can move the release.
              </p>
              <p className="mt-2 text-xs text-steel-500">
                Fetched {formatLondonTimestamp(feed.report.fetchedAt)}. Source: U.S. Energy Information Administration,
                Open Data API (petroleum/stoc/wstk, petroleum/sum/sndw, petroleum/pnp/wiup, petroleum/move/wkly).
                {feed.fallback ? " This is the last successful read. A newer read did not succeed." : ""}
              </p>
            </section>
            <section id="stocks-h" aria-labelledby="stocks-h-heading" className="section-anchor">
              <h2 id="stocks-h-heading" className="h2">
                Stocks (Commercial &amp; SPR)
              </h2>
              <p className="mt-2 max-w-3xl text-sm text-steel-400">
                Week on week is this week minus the previous published week, in million barrels. Commercial crude
                excludes the Strategic Petroleum Reserve; SPR is reported on its own row and reconciled in the summary
                banner above.
              </p>
              <StockTable lines={feed.report.lines} />
              {feed.report.lines.length < 5 ? (
                <p className="mt-3 text-sm text-steel-400">
                  {5 - feed.report.lines.length} of the five weekly stock series did not return. The rows above are the prints that did.
                </p>
              ) : null}
              <DataMeta
                source="EIA Weekly Petroleum Status Report"
                sourceUrl="https://www.eia.gov/petroleum/supply/weekly/"
                lastUpdated={`${feed.report.weekEnding}T00:00:00Z`}
                dataType="delayed"
                staleAfterHours={288}
                dataDate={cardReleaseStatus("eia-wpsr", feed.report.weekEnding).periodLabel}
                nextRelease={cardReleaseStatus("eia-wpsr", feed.report.weekEnding).nextRelease}
                latestOfficial={cardReleaseStatus("eia-wpsr", feed.report.weekEnding).latestOfficial}
                missedRelease={cardReleaseStatus("eia-wpsr", feed.report.weekEnding).missedRelease}
              />
            </section>

            <FlowTable flows={feed.report.flows} />
            {feed.report.adjustmentForensics ? <AdjustmentSection adj={feed.report.adjustmentForensics} /> : null}

            <JsonLd
              data={{
                "@context": "https://schema.org",
                "@type": "Dataset",
                name: `EIA weekly petroleum stocks and U.S. crude balance, week ending ${feed.report.weekEnding}`,
                description:
                  "US commercial crude, Strategic Petroleum Reserve (SPR), Cushing, gasoline and distillate stocks, plus refinery runs, crude trade flows and adjustment factor from the EIA Weekly Petroleum Status Report.",
                url: `${SITE.url}/eia-weekly`,
                temporalCoverage: feed.report.weekEnding,
                isAccessibleForFree: true,
                license: "https://www.eia.gov/about/copyrights_reuse.php",
                creator: {
                  "@type": "Organization",
                  name: "U.S. Energy Information Administration",
                  url: "https://www.eia.gov/",
                },
                variableMeasured: feed.report.lines.map((line) => ({
                  "@type": "PropertyValue",
                  name: line.name,
                  propertyID: line.seriesId,
                  unitText: "million barrels",
                  value: line.millionBarrels,
                })),
              }}
            />
            {feed.report.crudeHistory.length > 0 ? (
              <EiaCrudeStocksSnapshot rows={feed.report.crudeHistory} fetchedAt={feed.report.fetchedAt} />
            ) : null}
          </>
        ) : (
          <section id="latest-h" className="section-anchor max-w-3xl" aria-label="Latest EIA print">
            <p className="text-lg font-semibold text-white">Latest EIA print</p>
            <p className="mt-2 text-sm leading-relaxed text-steel-300">
              Data temporarily unavailable. No figure is shown until a print loads.
            </p>
          </section>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-gold-600/40 bg-navy-900/30 p-5">
          <div>
            <p className="eyebrow">Global Inventory Synthesis</p>
            <h2 className="mt-1 text-base font-semibold text-white">
              Compare U.S. WPSR stocks against JODI 11-economy global closing stocks &amp; Asian/Middle East hubs
            </h2>
          </div>
          <Link href="/tools/global-inventories" className="btn-primary">
            Open 4-Hub Global Inventories →
          </Link>
        </div>

        <EiaPreviewLink location="eia_weekly" />
        <SubscribeCTA
          location="eia_weekly"
          heading="Get Wednesday WPSR + SPR Reconciliation & WCRNTUS2 Forensics"
          body="Receive weekly US commercial + SPR stock deltas, adjustment-factor diagnostics, and daily Brent/WTI prints free on trading days."
        />
        <FAQ items={WPSR_FAQ} />
        <PresentedBy location="eia_weekly_sponsor" />
        <GooglePreferredSource location="eia_weekly" />
        <p className="text-sm font-medium text-steel-200">Not financial advice.</p>
        <DisclaimerBlock />
      </div>
    </>
  );
}
