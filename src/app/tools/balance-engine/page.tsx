import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import PageHeader from "@/components/PageHeader";
import DataMeta from "@/components/DataMeta";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import JsonLd from "@/components/JsonLd";
import { webApplicationLd } from "@/lib/tool-jsonld";
import ChartExportBar from "@/components/charts/ChartExportBar";
import { formatLondonTimestamp } from "@/lib/release-calendar";
import {
  STEO_SPARE_CAPACITY_METHODOLOGY_NOTE,
  formatSteoMonth,
  getSteoFeed,
  steoVerifiedAt,
  type SteoRow,
} from "@/lib/steo";

export const revalidate = 7200;

export const metadata: Metadata = pageMeta(
  "Global Oil Supply, Demand & STEO Model",
  "World liquid fuels supply, demand, OPEC spare capacity, unplanned outages and OECD stocks from EIA STEO, plus our Three-Agency (EIA/IEA/OPEC) comparison matrix.",
  "/tools/balance-engine"
);

const STEO_URL = "https://www.eia.gov/outlooks/steo/";

/** A month's data is still current until the STEO after next has had time to publish. */
const STALE_AFTER_HOURS = 24 * 75;

const THREE_AGENCY_MATRIX = [
  {
    dimension: "Publication & Cadence",
    eia: "Short-Term Energy Outlook (STEO) · Monthly public API v2 (100% open)",
    iea: "Oil Market Report (OMR) · Monthly subscription; headline summary public after lag",
    opec: "Monthly Oil Market Report (MOMR) · Monthly public PDF & secondary-source tables",
  },
  {
    dimension: "Global Liquids Demand Baseline",
    eia: "Total world petroleum & other liquids consumption (PATC_WORLD), including biofuels & NGLs",
    iea: "Total oil product demand across OECD (observed monthly) & non-OECD (modeled + customs/JODI)",
    opec: "World oil demand benchmarked heavily to direct national submissions & refinery runs",
  },
  {
    dimension: "OPEC Supply & UAE Accounting (Post-May 2026)",
    eia: "COPR_OPEC (crude) + PAPR_OPEC (total liquids); UAE (~3.4 mb/d crude, ~4.2 mb/d capacity) reclassified to non-OPEC following May 2026 exit",
    iea: "Tracks OPEC+ crude vs target quotas separately from NGLs/condensates; reports sustainable capacity",
    opec: "Publishes both Direct Communication and Secondary Sources (6-agency average) for participating members",
  },
  {
    dimension: "Spare Capacity & Shut-In Definition",
    eia: "COPS_OPEC requires 30-day startup & 90-day sustainability; Hormuz transit-blocked capacity moves into PADI_OPEC unplanned outages",
    iea: "Effective spare capacity excludes volumes shut in by sanctions, conflict or export-route blockades",
    opec: "Does not publish an official member-by-member spare capacity series in MOMR",
  },
  {
    dimension: "Implied Balance vs. Observed Stocks",
    eia: "PAPR_WORLD minus PATC_WORLD = implied global stock build/draw; OECD commercial stocks tracked via PASC_OECD_T3",
    iea: "Balances 'Call on DoC/OPEC+' against observed OECD industry stocks, oil-on-water and JODI non-OECD stocks",
    opec: "Publishes 'Difference' (Balance of Supply and Demand) alongside OECD commercial stock vs 5-year average",
  },
] as const;

function amount(value: number): string {
  const digits = Math.abs(value) >= 1000 ? 0 : Math.abs(value) >= 100 ? 1 : 2;
  return value.toLocaleString("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function signed(value: number): string {
  const text = amount(Math.abs(value));
  return value > 0 ? `+${text}` : value < 0 ? `−${text}` : text;
}

function Group({ title, accent, rows }: { title: string; accent: string; rows: SteoRow[] }) {
  if (!rows.length) return null;
  return (
    <section aria-label={title}>
      <div className="flex items-center gap-2">
        <span aria-hidden className={`h-3 w-1 rounded-full ${accent}`} />
        <h2 className="h2">{title}</h2>
      </div>
      <div className="mt-4 overflow-x-auto rounded-lg border border-ink-700">
        <table className="table-dark min-w-[760px]">
          <caption className="sr-only">{title}: EIA Short-Term Energy Outlook series</caption>
          <thead className="bg-ink-900">
            <tr>
              <th scope="col">Series</th>
              <th scope="col" className="text-right">Observed / Latest Estimate</th>
              <th scope="col" className="text-right">Year Earlier</th>
              <th scope="col" className="text-right">Change on Year</th>
              <th scope="col" className="border-l border-ink-700 text-right">EIA Projection (+3m)</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id}>
                <th scope="row" className="max-w-[320px] font-medium text-steel-200">
                  {row.description}
                  <span className="mt-0.5 block text-[10px] font-normal text-steel-500">
                    <span className="font-mono">{row.id}</span> · {row.unit}
                  </span>
                </th>
                <td className="whitespace-nowrap text-right">
                  <span className="num font-semibold text-white">{amount(row.latest.value)}</span>
                  <span className="mt-0.5 block text-[10px] text-steel-500">{formatSteoMonth(row.latest.period)}</span>
                </td>
                <td className="whitespace-nowrap text-right">
                  {row.yearAgo ? (
                    <>
                      <span className="num">{amount(row.yearAgo.value)}</span>
                      <span className="mt-0.5 block text-[10px] text-steel-500">{formatSteoMonth(row.yearAgo.period)}</span>
                    </>
                  ) : (
                    <span className="text-steel-500">n/a</span>
                  )}
                </td>
                <td className="whitespace-nowrap text-right">
                  {row.changeOnYear == null ? (
                    <span className="text-steel-500">n/a</span>
                  ) : (
                    <span className="num">{signed(row.changeOnYear)}</span>
                  )}
                </td>
                <td className="whitespace-nowrap border-l border-ink-700 bg-ink-900/40 text-right">
                  {row.forecast ? (
                    <>
                      <span className="num text-steel-300">{amount(row.forecast.value)}</span>
                      <span className="mt-0.5 block text-[10px] text-steel-500">
                        {formatSteoMonth(row.forecast.period)} (proj.)
                      </span>
                    </>
                  ) : (
                    <span className="text-steel-500">n/a</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

export default async function BalanceEnginePage() {
  const feed = await getSteoFeed();
  const supply = feed?.rows.filter((row) => row.role === "world_supply" || row.role === "supply") ?? [];
  const demand = feed?.rows.filter((row) => row.role === "world_demand" || row.role === "demand") ?? [];
  const stocks = feed?.rows.filter((row) => row.role === "stocks") ?? [];
  const balance = feed?.balance ?? null;

  const csvColumns = [
    { key: "id", label: "EIA Series ID" },
    { key: "description", label: "Series Description" },
    { key: "unit", label: "Unit" },
    { key: "latestPeriod", label: "Latest Estimated Month" },
    { key: "latestValue", label: "Latest Estimate" },
    { key: "yearAgoValue", label: "Year Earlier" },
    { key: "yoyChange", label: "YoY Change" },
    { key: "forecastPeriod", label: "STEO Forecast Month (+3m)" },
    { key: "forecastValue", label: "STEO Forecast" },
  ];
  const csvRows = (feed?.rows ?? []).map((r) => ({
    id: r.id,
    description: r.description,
    unit: r.unit,
    latestPeriod: r.latest.period,
    latestValue: r.latest.value,
    yearAgoValue: r.yearAgo?.value ?? "",
    yoyChange: r.changeOnYear != null ? Math.round(r.changeOnYear * 1000) / 1000 : "",
    forecastPeriod: r.forecast?.period ?? "",
    forecastValue: r.forecast?.value ?? "",
  }));

  return (
    <>
      <JsonLd
        data={webApplicationLd({
          name: "Global Oil Supply, Demand & STEO Model",
          path: "/tools/balance-engine",
          description:
            "World liquid fuels supply, demand, OPEC spare capacity, unplanned outages and OECD stocks from EIA STEO, plus our Three-Agency (EIA/IEA/OPEC) comparison matrix.",
        })}
      />
      <PageHeader
        eyebrow="Trader Toolkit · Module 1"
        title="Global Balance Engine"
        intro="World oil supply, demand, OPEC surplus capacity, unplanned disruptions and OECD stocks from the EIA Short-Term Energy Outlook — strictly separating historical estimates from forward projections."
      />
      <div className="container-site space-y-10 py-10">
        {feed ? (
          <>
            {balance ? (
              <section
                aria-label="World balance"
                className="rounded-lg border border-gold-600/40 bg-gradient-to-r from-navy-900 to-ink-900 p-5"
              >
                <p className="text-[11px] font-semibold uppercase tracking-widest text-steel-500">
                  Observed / Estimated Historical Balance · {formatSteoMonth(balance.period)} (Forecast Months Excluded)
                </p>
                <dl className="mt-3 grid gap-4 sm:grid-cols-3">
                  <div>
                    <dt className="text-[10px] font-semibold uppercase tracking-widest text-steel-500">World supply</dt>
                    <dd className="num mt-1 text-2xl font-bold text-white">{amount(balance.supply)}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-semibold uppercase tracking-widest text-steel-500">World demand</dt>
                    <dd className="num mt-1 text-2xl font-bold text-white">{amount(balance.demand)}</dd>
                  </div>
                  <div>
                    <dt className="text-[10px] font-semibold uppercase tracking-widest text-steel-500">
                      Supply minus demand
                    </dt>
                    <dd className="num mt-1 text-2xl font-bold text-white">{signed(balance.balance)}</dd>
                    <dd className="mt-0.5 text-[11px] text-steel-400">
                      {balance.balance > 0
                        ? "Supply above demand: stocks implied to build"
                        : balance.balance < 0
                          ? "Demand above supply: stocks implied to draw"
                          : "Supply and demand level"}
                    </dd>
                  </div>
                </dl>
                <p className="mt-3 text-[11px] text-steel-500">
                  In {balance.unit}. Computed strictly on EIA estimate months through the STEO last historical month so
                  EIA projections never distort historical supply-demand gauges.
                </p>
              </section>
            ) : null}

            <Group title="Supply, Spare Capacity & Unplanned Disruptions" accent="bg-gold-500" rows={supply} />
            <Group title="Demand" accent="bg-gain" rows={demand} />
            <Group title="OECD Commercial Stocks" accent="bg-risk" rows={stocks} />

            <div className="card">
              <p className="text-xs text-steel-500">Fetched {formatLondonTimestamp(feed.fetchedAt)}.</p>
              <DataMeta
                source="EIA Short-Term Energy Outlook"
                sourceUrl={STEO_URL}
                lastUpdated={steoVerifiedAt(feed)}
                dataDate={formatSteoMonth(feed.asOf)}
                nextRelease={feed.nextReleaseDate ? `EIA STEO ${feed.nextReleaseDate}` : "next monthly EIA STEO release"}
                dataType="delayed"
                staleAfterHours={STALE_AFTER_HOURS}
              />
              <ChartExportBar
                title={`Global Oil Balance Engine — EIA STEO (${feed.asOf})`}
                sourceLine="U.S. Energy Information Administration, Short-Term Energy Outlook"
                asOf={feed.releaseDate ?? feed.asOf}
                slug="eia-steo-global-oil-balance"
                columns={csvColumns}
                rows={csvRows}
              />
            </div>
          </>
        ) : (
          <section className="max-w-3xl rounded-lg border border-ink-700 bg-ink-900 p-5 text-sm leading-relaxed text-steel-300">
            <p className="text-lg font-semibold text-white">EIA STEO figures temporarily unavailable</p>
            <p className="mt-2 text-steel-400">
              EIA Short-Term Energy Outlook series are not loaded on this read. No synthetic or sample balance
              numbers are substituted. For national production, refinery
              intake and closing stocks across 11 major economies today, open the{" "}
              <Link href="/tools/global-inventories" className="text-gold-400 underline hover:text-gold-300">
                JODI 4-Hub Global Inventory Tracker
              </Link>
              .
            </p>
          </section>
        )}

        <section
          aria-labelledby="spare-note-h"
          className="rounded-lg border border-gold-600/40 bg-ink-900 p-5 text-sm leading-relaxed text-steel-300"
        >
          <p className="eyebrow">2026 STEO Accounting Forensics</p>
          <h2 id="spare-note-h" className="mt-1 text-base font-semibold text-white">
            OPEC Surplus Capacity (COPS_OPEC) vs. Unplanned Disruptions (PADI_OPEC)
          </h2>
          <p className="mt-2">{STEO_SPARE_CAPACITY_METHODOLOGY_NOTE}</p>
        </section>

        <section aria-labelledby="matrix-h">
          <h2 id="matrix-h" className="h2">
            Three-Agency Balance Reconciliation Matrix (EIA vs. IEA vs. OPEC)
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-steel-400">
            Why bank and hedge fund commodity desks see 1.0–2.0 mb/d divergences across the three monthly benchmark
            reports — and how each agency treats NGLs, post-May 2026 OPEC membership and shut-in capacity.
          </p>
          <div className="mt-4 overflow-x-auto rounded-lg border border-ink-700">
            <table className="table-dark min-w-[820px]">
              <caption className="sr-only">Comparison of EIA STEO, IEA OMR and OPEC MOMR oil balance methodologies</caption>
              <thead className="bg-ink-900">
                <tr>
                  <th scope="col">Balance Dimension</th>
                  <th scope="col">U.S. EIA (STEO)</th>
                  <th scope="col">IEA (Oil Market Report)</th>
                  <th scope="col">OPEC Secretariat (MOMR)</th>
                </tr>
              </thead>
              <tbody>
                {THREE_AGENCY_MATRIX.map((item) => (
                  <tr key={item.dimension}>
                    <th scope="row" className="w-48 font-semibold text-steel-200">
                      {item.dimension}
                    </th>
                    <td>{item.eia}</td>
                    <td>{item.iea}</td>
                    <td>{item.opec}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ink-700 bg-ink-900 p-4 text-sm">
          <span className="text-steel-400">Cross-check global balances against observed national JODI stocks and weekly WPSR.</span>
          <div className="flex flex-wrap gap-4">
            <Link href="/tools/global-inventories" className="font-semibold text-gold-400 hover:text-gold-300">
              4-Hub Global Inventories →
            </Link>
            <Link href="/eia-weekly" className="font-semibold text-gold-400 hover:text-gold-300">
              EIA Weekly WPSR →
            </Link>
            <Link href="/tools/what-changed" className="font-semibold text-gold-400 hover:text-gold-300">
              What Changed →
            </Link>
          </div>
        </div>

        <p className="text-sm font-medium text-steel-200">Not financial advice.</p>
        <DisclaimerBlock />
      </div>
    </>
  );
}
