import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import PageHeader from "@/components/PageHeader";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import JsonLd from "@/components/JsonLd";
import ChartExportBar from "@/components/charts/ChartExportBar";
import { getEiaWeekly } from "@/lib/eia-weekly";
import { getGlobalInventoriesFeed, type JodiMetric } from "@/lib/global-inventories";
import { SITE } from "@/lib/site";
import { visitorGieReason } from "@/lib/gie-access";

function visitorHubCadence(cadence: string): string {
  return visitorGieReason(cadence) === cadence ? cadence : "Currently unavailable";
}

export const revalidate = 7200;

export const metadata: Metadata = pageMeta(
  "JODI Global Oil Stocks: 11 Economies",
  "4-hub global visible oil stock synthesis: US EIA commercial & SPR stocks, JODI 11-economy national crude & product stocks, plus Fujairah FOIZ & PAJ hub links.",
  "/tools/global-inventories"
);

function signed(val: number | null, digits = 2): string {
  if (val == null) return "n/a";
  const prefix = val > 0 ? "+" : "";
  return `${prefix}${val.toFixed(digits)}`;
}

function MetricCell({ metric, unit }: { metric: JodiMetric | null; unit: string }) {
  if (!metric) return <span className="text-steel-500">—</span>;
  return (
    <div className="whitespace-nowrap text-right">
      <span className="num font-semibold text-white">{metric.value.toFixed(2)}</span>{" "}
      <span className="text-[10px] text-steel-500">{unit}</span>
      <span className="mt-0.5 block font-mono text-[10px] text-steel-400">
        {metric.period}
        {metric.mom_change != null ? ` · ${signed(metric.mom_change)} m/m` : ""}
        {metric.yoy_change != null ? ` · ${signed(metric.yoy_change)} y/y` : ""}
      </span>
    </div>
  );
}

export default async function GlobalInventoriesPage() {
  const [jodi, wpsr] = await Promise.all([
    Promise.resolve(getGlobalInventoriesFeed()),
    getEiaWeekly(),
  ]);

  const csvColumns = [
    { key: "code", label: "ISO Code" },
    { key: "country", label: "Economy" },
    { key: "region", label: "Region" },
    { key: "crudeStocksPeriod", label: "Crude Stocks Month" },
    { key: "crudeStocksMb", label: "Crude Closing Stocks (mb)" },
    { key: "crudeStocksYoY", label: "Crude Stocks YoY (mb)" },
    { key: "productStocksMb", label: "Product Closing Stocks (mb)" },
    { key: "crudeProdMbd", label: "Crude Production (mb/d)" },
    { key: "refineryIntakeMbd", label: "Refinery Intake (mb/d)" },
    { key: "totalDemandMbd", label: "Total Product Demand (mb/d)" },
  ];

  const csvRows = jodi.economies.map((e) => ({
    code: e.code,
    country: e.country,
    region: e.region,
    crudeStocksPeriod: e.crude_closing_stocks_mb?.period ?? e.refinery_intake_mbd?.period ?? "",
    crudeStocksMb: e.crude_closing_stocks_mb?.value ?? "",
    crudeStocksYoY: e.crude_closing_stocks_mb?.yoy_change ?? "",
    productStocksMb: e.product_closing_stocks_mb?.value ?? "",
    crudeProdMbd: e.crude_production_mbd?.value ?? "",
    refineryIntakeMbd: e.refinery_intake_mbd?.value ?? "",
    totalDemandMbd: e.total_product_demand_mbd?.value ?? "",
  }));

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Dataset",
          name: "Global Visible Oil Inventories & JODI 11-Economy Balance Tracker",
          description: jodi.note,
          url: `${SITE.url}/tools/global-inventories`,
          temporalCoverage: jodi.as_of,
          isAccessibleForFree: true,
          creator: { "@type": "Organization", name: jodi.source_name, url: jodi.source_url },
          publisher: { "@id": `${SITE.url}/#organization` },
        }}
      />
      <PageHeader
        eyebrow="Trader Toolkit · Module 9"
        title="4-Hub Global Visible Inventory & JODI Tracker"
        intro="Cross-agency synthesis of global oil inventories and refinery throughput: weekly U.S. EIA WPSR commercial + SPR stocks, monthly JODI-Oil closing stocks across 11 major economies, and official Asian & Middle East storage hub feeds."
      />
      <div className="container-site space-y-10 py-10">
        {wpsr?.report.sprReconciliation ? (
          <section className="rounded-lg border border-gold-600/40 bg-ink-900 p-5">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <p className="eyebrow">Hub 1 · High-Frequency U.S. Weekly WPSR ({wpsr.report.weekEnding})</p>
              <Link href="/eia-weekly" className="font-mono text-xs text-gold-400 hover:underline">
                Full WPSR + Adjustment Forensics →
              </Link>
            </div>
            <div className="mt-3 grid gap-4 sm:grid-cols-4">
              <div>
                <p className="text-[10px] uppercase tracking-widest text-steel-500">Commercial Crude</p>
                <p className="num mt-1 text-lg font-bold text-white">
                  {wpsr.report.sprReconciliation.commercialMb.toFixed(2)} mb
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-widest text-steel-500">U.S. SPR</p>
                <p className="num mt-1 text-lg font-bold text-white">
                  {wpsr.report.sprReconciliation.sprMb.toFixed(2)} mb
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-widest text-steel-500">Total U.S. Crude</p>
                <p className="num mt-1 text-lg font-bold text-white">
                  {wpsr.report.sprReconciliation.totalCrudeMb.toFixed(2)} mb
                </p>
              </div>
              <div>
                <p className="text-[10px] uppercase tracking-widest text-steel-500">Net Weekly Change</p>
                <p className="num mt-1 text-lg font-bold text-gold-400">
                  {signed(wpsr.report.sprReconciliation.netTotalChangeMb, 2)} mb
                </p>
              </div>
            </div>
          </section>
        ) : null}

        <section id="jodi-table" aria-labelledby="jodi-h">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="jodi-h" className="h2">
              JODI-Oil 11-Economy Closing Stocks, Production, Intake &amp; Demand
            </h2>
            <span className="font-mono text-xs text-steel-400">
              Latest JODI cycle: {jodi.as_of} · Fetched {jodi.fetched_utc.slice(0, 10)}
            </span>
          </div>
          <p className="mt-2 max-w-4xl text-sm leading-relaxed text-steel-400">{jodi.note}</p>

          <div className="mt-4 overflow-x-auto rounded-lg border border-ink-700">
            <table className="table-dark min-w-[960px]">
              <caption className="sr-only">
                JODI-Oil national closing stocks, crude production, refinery intake and demand across 11 economies
              </caption>
              <thead className="bg-ink-900">
                <tr>
                  <th scope="col">Economy</th>
                  <th scope="col" className="text-right">Crude Closing Stocks</th>
                  <th scope="col" className="text-right">Refined Product Stocks</th>
                  <th scope="col" className="text-right">Crude Production</th>
                  <th scope="col" className="text-right">Refinery Intake</th>
                  <th scope="col" className="text-right">Product Demand</th>
                </tr>
              </thead>
              <tbody>
                {jodi.economies.map((row) => (
                  <tr key={row.code}>
                    <th scope="row" className="font-medium text-steel-200">
                      {row.country}
                      <span className="mt-0.5 block font-mono text-[10px] font-normal text-steel-500">
                        {row.code} · {row.region}
                      </span>
                    </th>
                    <td>
                      <MetricCell metric={row.crude_closing_stocks_mb} unit="mb" />
                    </td>
                    <td>
                      <MetricCell metric={row.product_closing_stocks_mb} unit="mb" />
                    </td>
                    <td>
                      <MetricCell metric={row.crude_production_mbd} unit="mb/d" />
                    </td>
                    <td>
                      <MetricCell metric={row.refinery_intake_mbd} unit="mb/d" />
                    </td>
                    <td>
                      <MetricCell metric={row.total_product_demand_mbd} unit="mb/d" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card mt-3">
            <ChartExportBar
              title={`JODI-Oil 11-Economy Global Inventory & Balance Matrix (${jodi.as_of})`}
              sourceLine={jodi.source_name}
              asOf={jodi.as_of}
              slug="jodi-global-oil-inventories"
              columns={csvColumns}
              rows={csvRows}
            />
          </div>
        </section>

        <section id="regional-hubs" aria-labelledby="hubs-h">
          <h2 id="hubs-h" className="h2">
            Global Visible Storage Hub Directory &amp; Licensing Coverage
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-steel-400">
            Official weekly and monthly public storage disclosures across North America, Europe, the Middle East and
            Asia-Pacific. Commercial PRA tank surveys (such as Insights Global ARA) require paid redistribution
            subscriptions and are omitted rather than scraped.
          </p>
          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {jodi.hub_directory.map((hub) => (
              <article key={hub.id} className="card flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="eyebrow">{visitorHubCadence(hub.cadence)}</span>
                    <span className={`rounded px-2 py-0.5 text-[10px] font-semibold uppercase ${hub.status === "live_automated" ? "bg-gain/15 text-gain" : hub.status === "key_required" ? "bg-risk/15 text-risk" : "bg-steel-500/15 text-steel-300"}`}>
                      {hub.status === "live_automated" ? "Automated Feed" : hub.status === "key_required" ? "Key required" : "Official Public Portal"}
                    </span>
                  </div>
                  <h3 className="mt-2 text-base font-semibold text-white">{hub.hub}</h3>
                  <p className="mt-1 text-xs text-steel-400">{hub.agency}</p>
                </div>
                <div className="mt-4 flex flex-wrap gap-3 text-xs">
                  {hub.internal_href.startsWith("/") && !hub.internal_href.includes("#regional-hubs") ? (
                    <Link href={hub.internal_href} className="font-semibold text-gold-400 underline hover:text-gold-300">
                      Open on Crude Oracle →
                    </Link>
                  ) : null}
                  <a
                    href={hub.source_url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-steel-300 underline hover:text-white"
                  >
                    Primary agency source ↗
                  </a>
                </div>
              </article>
            ))}
          </div>
        </section>

        <DisclaimerBlock />
      </div>
    </>
  );
}
