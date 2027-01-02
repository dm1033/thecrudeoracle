import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { getPublishedPrices } from "@/lib/published-prices";
import { priceFigureShown } from "@/lib/price-stamp";
import { newsletterFormReady } from "@/lib/newsletter";
import { getEiaWeekly } from "@/lib/eia-weekly";
import { getSteoFeed } from "@/lib/steo";
import {
  getGlobalPositioningFeed,
  iceContractIsStale,
  nymexCotDate,
  regimeLabel,
} from "@/lib/cot-positioning";
import { getGlobalInventoriesFeed } from "@/lib/global-inventories";
import { getNstaUkcsFeed } from "@/lib/nsta-ukcs";
import PageHeader from "@/components/PageHeader";
import SavePdfButton from "@/components/SavePdfButton";
import { BrentWtiChart } from "@/components/charts/Charts";
import DualCotChart from "@/components/charts/DualCotChart";
import NstaProductionChart from "@/components/charts/NstaProductionChart";
import NewsletterSignup from "@/components/NewsletterSignup";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import PresentedBy from "@/components/PresentedBy";
import SectionJumpBar from "@/components/SectionJumpBar";
import ChartSummaryTable from "@/components/charts/ChartSummaryTable";
import { summariseSeries } from "@/lib/chart-summary";

export const revalidate = 7200;

export const metadata: Metadata = pageMeta(
  "Monthly Global & UKCS Oil Chartbook",
  "Printable institutional oil & gas chartbook: EIA spot spreads & WPSR/SPR stocks, STEO balance, Dual CFTC+ICE COT, JODI 11-economy stocks and UK NSTA output.",
  "/chartbook"
);

export default async function MonthlyChartbookPage() {
  const [prices, weekly, steo] = await Promise.all([
    getPublishedPrices(),
    getEiaWeekly(),
    getSteoFeed(),
  ]);
  const positioning = getGlobalPositioningFeed();
  const jodi = getGlobalInventoriesFeed();
  const nsta = getNstaUkcsFeed();

  const brent = prices.prices.find((p) => p.ticker === "BRN");
  const wti = prices.prices.find((p) => p.ticker === "WTI");
  const brentShown = Boolean(brent && priceFigureShown(brent));
  const wtiShown = Boolean(wti && priceFigureShown(wti));
  const sameDay = Boolean(
    brentShown &&
      wtiShown &&
      brent &&
      wti &&
      brent.last_updated.slice(0, 10) === wti.last_updated.slice(0, 10)
  );
  const spread = sameDay && brent && wti ? brent.price - wti.price : null;
  const editionMonth = positioning.as_of.slice(0, 7);
  const nymexDate = nymexCotDate(positioning);

  return (
    <>
      <PageHeader
        eyebrow={`Institutional Chartbook · ${editionMonth} Edition`}
        title="Monthly Global & UKCS Oil Chartbook"
        intro="Executive multi-agency visual pack synthesizing US EIA benchmarks & SPR reconciliation, CFTC & ICE Futures Europe positioning, JODI-Oil 11-economy stocks, and UK NSTA PPRS field production—built for one-click PDF printing and accredited media reproduction."
      />
      <SectionJumpBar
        items={[
          { id: "cb-prices", label: "Prices" },
          { id: "cb-cot", label: "COT" },
          { id: "cb-stocks", label: "Stocks" },
          { id: "cb-ukcs", label: "UKCS" },
        ]}
      />
      <div className="container-site space-y-10 py-10">
        {/* Top Action & Media Attribution Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-brass/50 bg-surface-1 p-5">
          <div className="space-y-1">
            <div className="font-mono text-xs uppercase tracking-[0.08em] text-brass">
              Open Institutional & Media Reproduction License
            </div>
            <p className="max-w-2xl text-xs leading-relaxed text-steel-300">
              Every chart below includes CSV data export and watermarked PNG download. Journalists, research desks and investment committees may reproduce charts free of charge with attribution to{" "}
              <strong className="text-white">{SITE.name} ({SITE.domain})</strong> and the underlying official statistical agency.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <SavePdfButton />
            <Link href="/media-kit" className="btn-secondary text-xs">
              Co-Brand Chartbook →
            </Link>
          </div>
        </div>

        {/* Section 1: Crude Benchmarks & Transatlantic Spread */}
        <section id="cb-prices" className="section-anchor space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="cb-prices-heading" className="h2">1 · Global Crude Benchmarks & Brent–WTI Spread</h2>
            <span className="font-mono text-xs text-steel-400">
              Source: U.S. EIA Open Data API (RBRTE, RWTC)
            </span>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            <div className="card">
              <div className="font-mono text-[10px] uppercase text-steel-500">Europe Brent Spot (RBRTE)</div>
              <div className="mt-1 font-mono text-2xl font-bold text-white">
                {brentShown && brent ? `$${brent.price.toFixed(2)}/bbl` : "—"}
              </div>
              <div className="mt-0.5 font-mono text-xs text-steel-400">
                {brentShown && brent ? `As of ${brent.last_updated.slice(0, 10)}` : "EIA Brent spot unavailable"}
              </div>
            </div>
            <div className="card">
              <div className="font-mono text-[10px] uppercase text-steel-500">Cushing WTI Spot (RWTC)</div>
              <div className="mt-1 font-mono text-2xl font-bold text-white">
                {wtiShown && wti ? `$${wti.price.toFixed(2)}/bbl` : "—"}
              </div>
              <div className="mt-0.5 font-mono text-xs text-steel-400">
                {wtiShown && wti ? `As of ${wti.last_updated.slice(0, 10)}` : "EIA WTI spot unavailable"}
              </div>
            </div>
            <div className="card">
              <div className="font-mono text-[10px] uppercase text-steel-500">Brent–WTI Transatlantic Spread</div>
              <div className="mt-1 font-mono text-2xl font-bold text-brass">
                {spread != null ? `${spread >= 0 ? "+" : ""}$${spread.toFixed(2)}/bbl` : "—"}
              </div>
              <div className="mt-0.5 font-mono text-xs text-steel-400">
                <Link href="/tools/curve-monitor" className="text-gold-400 underline">
                  Full Curve & Cracks →
                </Link>
              </div>
            </div>
          </div>
          {brentShown && wtiShown && brent && wti ? (
            <ChartSummaryTable
              caption="Latest delayed EIA Brent and WTI spot prints"
              rows={[
                { label: "Brent latest print", value: `${brent.last_updated.slice(0, 10)} · $${brent.price.toFixed(2)}/bbl` },
                { label: "WTI latest print", value: `${wti.last_updated.slice(0, 10)} · $${wti.price.toFixed(2)}/bbl` },
                {
                  label: "Brent–WTI spread",
                  value: spread != null ? `$${spread.toFixed(2)}/bbl` : "n/a",
                },
              ]}
            />
          ) : null}
          <BrentWtiChart
            latest={
              sameDay && brent && wti
                ? { date: brent.last_updated.slice(0, 10), brent: brent.price, wti: wti.price }
                : null
            }
          />
        </section>

        {/* Section 2: Dual CFTC & ICE Speculative Positioning */}
        <section id="cb-cot" className="section-anchor space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="cb-cot-heading" className="h2">2 · Dual CFTC & ICE Futures Europe COT Positioning ({positioning.as_of})</h2>
            <Link href="/tools/positioning" className="font-mono text-xs text-gold-400 underline">
              Full 52-Week Positioning Engine →
            </Link>
          </div>
          <DualCotChart
            seed={positioning.contracts.map((contract) => ({
              id: contract.id,
              instrument: contract.instrument,
              exchange: contract.exchange,
              report_date: contract.report_date,
              managed_money_net: contract.managed_money_net,
              zscore_52w: contract.zscore_52w,
            }))}
          />
          <div className="card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border-hairline font-mono text-[10px] uppercase text-steel-500">
                  <th className="py-2 pr-3">Contract</th>
                  <th className="py-2 px-3">Exchange</th>
                  <th className="py-2 px-3">Report</th>
                  <th className="py-2 px-3 text-right">MM Net</th>
                  <th className="py-2 px-3 text-right">WoW Change</th>
                  <th className="py-2 px-3 text-right">52w Pct</th>
                  <th className="py-2 px-3 text-right">52w Z-Score</th>
                  <th className="py-2 pl-3">Regime</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline font-mono">
                {positioning.contracts.map((c) => (
                  <tr key={c.id}>
                    <td className="py-2 pr-3 font-sans font-semibold text-white">{c.instrument}</td>
                    <td className="py-2 px-3 font-sans text-steel-400">{c.exchange}</td>
                    <td className="py-2 px-3 font-sans text-steel-400">
                      {c.report_date}
                      {iceContractIsStale(c, nymexDate) ? " · stale ICE" : ""}
                    </td>
                    <td className="py-2 px-3 text-right text-white">{c.managed_money_net.toLocaleString("en-GB")}</td>
                    <td className={`py-2 px-3 text-right ${(c.net_change ?? 0) >= 0 ? "text-bull" : "text-bear"}`}>
                      {c.net_change != null ? `${c.net_change >= 0 ? "+" : ""}${c.net_change.toLocaleString("en-GB")}` : "—"}
                    </td>
                    <td className="py-2 px-3 text-right text-brass">{c.percentile_52w.toFixed(0)}%</td>
                    <td className="py-2 px-3 text-right text-steel-200">
                      {c.zscore_52w != null ? (c.zscore_52w > 0 ? `+${c.zscore_52w.toFixed(2)}` : c.zscore_52w.toFixed(2)) : "—"}
                    </td>
                    <td className="py-2 pl-3 font-sans text-steel-300">{regimeLabel(c.crowding_regime)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Section 3: Global 4-Hub & JODI-Oil Closing Stocks */}
        <section id="cb-stocks" className="section-anchor space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="cb-stocks-heading" className="h2">3 · Global Petroleum Stocks & Demand ({jodi.as_of})</h2>
            <Link href="/tools/global-inventories" className="font-mono text-xs text-gold-400 underline">
              4-Hub Inventory Tracker →
            </Link>
          </div>
          {weekly && (
            <div className="rounded border border-border-hairline bg-surface-1 px-4 py-3 text-xs text-steel-300">
              <strong className="text-white">Latest US EIA WPSR ({weekly.report.weekEnding}):</strong>{" "}
              {weekly.report.lines
                .map((l) => {
                  const chg = l.changeMillionBarrels != null ? ` (${l.changeMillionBarrels >= 0 ? "+" : ""}${l.changeMillionBarrels.toFixed(2)} mb)` : "";
                  return `${l.name}: ${l.millionBarrels.toFixed(1)} mb${chg}`;
                })
                .join(" · ")}
            </div>
          )}
          <div className="card overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border-hairline font-mono text-[10px] uppercase text-steel-500">
                  <th className="py-2 pr-3">Economy</th>
                  <th className="py-2 px-3">Region</th>
                  <th className="py-2 px-3 text-right">Crude Stocks (mb)</th>
                  <th className="py-2 px-3 text-right">Product Stocks (mb)</th>
                  <th className="py-2 px-3 text-right">Refinery Intake (mb/d)</th>
                  <th className="py-2 pl-3 text-right">Product Demand (mb/d)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline font-mono">
                {jodi.economies.map((e) => (
                  <tr key={e.code}>
                    <td className="py-2 pr-3 font-sans font-semibold text-white">{e.country}</td>
                    <td className="py-2 px-3 font-sans text-steel-400">{e.region}</td>
                    <td className="py-2 px-3 text-right text-white">
                      {e.crude_closing_stocks_mb ? e.crude_closing_stocks_mb.value.toFixed(1) : "—"}
                    </td>
                    <td className="py-2 px-3 text-right text-steel-200">
                      {e.product_closing_stocks_mb ? e.product_closing_stocks_mb.value.toFixed(1) : "—"}
                    </td>
                    <td className="py-2 px-3 text-right text-steel-300">
                      {e.refinery_intake_mbd ? e.refinery_intake_mbd.value.toFixed(2) : "—"}
                    </td>
                    <td className="py-2 pl-3 text-right text-brass">
                      {e.total_product_demand_mbd ? e.total_product_demand_mbd.value.toFixed(2) : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {steo?.balance && (
            <p className="text-xs text-steel-400">
              EIA STEO Global Liquids Balance ({steo.balance.period}): World Supply{" "}
              <strong className="font-mono text-white">{steo.balance.supply.toFixed(2)} mb/d</strong> vs. World Consumption{" "}
              <strong className="font-mono text-white">{steo.balance.demand.toFixed(2)} mb/d</strong> (Implied balance{" "}
              <strong className="font-mono text-brass">
                {steo.balance.balance >= 0 ? "+" : ""}
                {steo.balance.balance.toFixed(2)} mb/d
              </strong>
              ).
            </p>
          )}
        </section>

        {/* Section 4: UK Continental Shelf (NSTA PPRS) */}
        <section id="cb-ukcs" className="section-anchor space-y-4">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="cb-ukcs-heading" className="h2">4 · UK Continental Shelf Field & Basin Output ({nsta.as_of})</h2>
            <div className="flex gap-3">
              <Link href="/north-sea" className="font-mono text-xs text-gold-400 underline">
                UKCS Hub →
              </Link>
              <Link href="/tools/ukcs-fiscal" className="font-mono text-xs text-gold-400 underline">
                78% EPL Model →
              </Link>
            </div>
          </div>
          <ChartSummaryTable
            caption="UKCS monthly hydrocarbon production summary"
            rows={summariseSeries(
              nsta.monthly_history.map((point) => ({ date: point.period, value: point.total_kboed })),
              1,
              "kboe/d",
            )}
          />
          <NstaProductionChart
            asOf={nsta.as_of}
            sourceName={nsta.source_name}
            latestKboed={nsta.summary.total_kboed}
          />
        </section>

        <NewsletterSignup configured={newsletterFormReady()} location="chartbook" />
        <PresentedBy location="chartbook" />
        <DisclaimerBlock />
      </div>
    </>
  );
}
