import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { companyIntel, watchlistCompanies } from "@/lib/data";
import { isSampleInstrument } from "@/lib/sample-marks";
import { ukcsProductionAnswer } from "@/lib/desk-vintage";
import { getNstaUkcsFeed, OPERATOR_LISTING_MAP } from "@/lib/nsta-ukcs";
import { operatorFiscalHref } from "@/lib/ukcs-fiscal-query";
import PageHeader from "@/components/PageHeader";
import JsonLd from "@/components/JsonLd";
import ChartExportBar from "@/components/charts/ChartExportBar";
import NstaProductionChart from "@/components/charts/NstaProductionChart";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import SubscribeCTA from "@/components/SubscribeCTA";
import FAQ from "@/components/FAQ";
import SectionJumpBar from "@/components/SectionJumpBar";
import ChartSummaryTable from "@/components/charts/ChartSummaryTable";
import { summariseSeries } from "@/lib/chart-summary";
import PresentedBy from "@/components/PresentedBy";

export const revalidate = 7200;

export const metadata: Metadata = pageMeta(
  "North Sea & UKCS Oil Production & EPL",
  "UK Continental Shelf basin intelligence: official NSTA PPRS field & operator production data, 78% EPL fiscal calculator, decommissioning and listed operators.",
  "/north-sea"
);

const THEMES = [
  {
    title: "Mature basin economics",
    body: "The UKCS is a late-life basin: high-quality hub infrastructure, declining volumes and rising unit lifting costs. Value comes from operating uptime, subsea tie-backs and tax-loss consolidation rather than frontier wildcats.",
  },
  {
    title: "78% EPL & fiscal regime",
    body: "The 38% Energy Profits Levy atop 30% RFCT and 10% SC sets a 78% headline marginal rate through March 2030. Capital allowance shields and historic ring-fence tax losses dominate corporate M&A valuation.",
  },
  {
    title: "Decommissioning asymmetry",
    body: "Abandonment spend receives 40% RFCT+SC relief (backed by Decommissioning Relief Deeds) but zero deduction against the 38% EPL—making timing of cessation of production (CoP) critical to equity free cash flow.",
  },
  {
    title: "JV consolidation & scale",
    body: "Incorporated joint ventures—such as NEO Next+ Energy and Adura Energy (Shell/Equinor UK)—alongside Harbour and Ithaca M&A illustrate how majors and independents pool tax bases, hubs, and operating synergies.",
  },
  {
    title: "Electrification & emissions",
    body: "Platform electrification retains a 66% EPL decarbonisation investment allowance and lowers UK ETS carbon costs, separating long-life West of Shetland and CNS hubs from high-intensity late-life platforms.",
  },
  {
    title: "Transition infrastructure re-use",
    body: "Depleted Southern North Sea and East Irish Sea gas reservoirs, pipelines and subsea engineering supply chains anchor Track-1 and Track-2 UK carbon capture and storage (CCS) licences.",
  },
];

const FAQ_REST = [
  {
    q: "How is UKCS upstream profit taxed in 2026?",
    a: "UK ring-fence upstream profits are subject to 30% Ring-Fence Corporation Tax (RFCT), 10% Supplementary Charge (SC), and the 38% Energy Profits Levy (EPL) for a combined 78% headline marginal rate through 31 March 2030. You can stress-test operator EBITDA, capex shields and decommissioning cash flow in our interactive UKCS Fiscal Calculator.",
  },
  {
    q: "Which listed companies have the largest UKCS operating exposure?",
    a: "Listed exposure spans UK majors and European JVs—BP (Clair Ridge, ETAP, Schiehallion), Shell & Equinor via Adura Energy (Mariner, Shearwater), and TotalEnergies via NEO Next+ Energy (Culzean, Elgin-Franklin)—alongside LSE-listed independents Harbour Energy (HBR), Ithaca Energy (ITH), Serica Energy (SQZ), and EnQuest (ENQ). Watchlist coverage is descriptive and never an investment recommendation.",
  },
];

const DOSSIER_TICKERS = new Set(companyIntel.map((c) => c.ticker));

export default function NorthSeaPage() {
  const nsta = getNstaUkcsFeed();
  const faq = [
    {
      q: "How much oil and gas does the UK Continental Shelf currently produce?",
      a: ukcsProductionAnswer(nsta),
    },
    ...FAQ_REST,
  ];
  const ukcsNames = watchlistCompanies.filter(
    (c) =>
      (c.category === "North Sea / UKCS" || c.country === "United Kingdom") &&
      !isSampleInstrument([c.ticker, c.company, c.market_cap, c.investment_theme])
  );

  const topFieldRows = nsta.top_fields.slice(0, 15).map((f) => ({
    field_name: f.field_name,
    basin: f.basin,
    operator_group: f.operator_group,
    oil_kbd: f.oil_kbd.toFixed(2),
    condensate_kbd: f.condensate_kbd.toFixed(2),
    gas_mmscfd: f.gas_mmscfd.toFixed(1),
    total_kboed: f.total_kboed.toFixed(2),
  }));

  const datasetLd = {
    "@context": "https://schema.org",
    "@type": "Dataset",
    name: `UK Continental Shelf (UKCS) Field & Basin Production (${nsta.as_of})`,
    description:
      "Monthly UK Continental Shelf oil, condensate and natural gas production by field, basin and operator group from the North Sea Transition Authority (NSTA) PPRS under UK Open Government Licence v3.0.",
    url: `${SITE.url}/north-sea`,
    dateModified: nsta.fetched_utc,
    temporalCoverage: nsta.as_of,
    isAccessibleForFree: true,
    license: "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/",
    creator: {
      "@type": "Organization",
      name: "North Sea Transition Authority (NSTA)",
      url: "https://www.nstauthority.co.uk/",
    },
    publisher: { "@id": `${SITE.url}/#organization` },
  };

  return (
    <>
      <JsonLd data={datasetLd} />
      <PageHeader artwork="north-sea"
        eyebrow="Basin Coverage · Official NSTA PPRS Data"
        title="North Sea / UKCS Basin Intelligence"
        intro="Quantitative coverage of the UK Continental Shelf: NSTA field, basin and operator production returns, interactive 78% EPL fiscal modelling, decommissioning economics, and listed UKCS operators."
      />
      <SectionJumpBar
        items={[
          { id: "metrics-h", label: "Metrics" },
          { id: "production-h", label: "Production" },
          { id: "basins-h", label: "Basins" },
          { id: "operators-h", label: "Operators" },
          { id: "fields-h", label: "Fields" },
          { id: "themes-h", label: "Themes" },
          { id: "names-h", label: "Names" },
        ]}
      />
      <div className="container-site space-y-10 py-10">
        <div
          data-speakable="summary"
          className="rounded-lg border border-border-hairline bg-surface-1 px-4 py-3 text-xs leading-relaxed text-steel-300"
        >
          <strong className="text-white">Executive Summary:</strong> Official NSTA PPRS returns for{" "}
          <strong className="text-white">{nsta.summary.period}</strong> record UK Continental Shelf output of{" "}
          <strong className="font-mono text-white">{nsta.summary.total_kboed.toFixed(1)} kboe/d</strong> across{" "}
          {nsta.summary.active_fields} fields ({nsta.summary.liquids_kbd.toFixed(1)} kb/d liquids and{" "}
          {nsta.summary.gas_mmscfd.toLocaleString("en-GB", { maximumFractionDigits: 0 })} MMscf/d gas), subject to the 78% Ring-Fence + EPL marginal tax rate.
        </div>

        {/* Live NSTA Headline Strip */}
        <section id="metrics-h" aria-label="NSTA UKCS Headline Metrics" className="section-anchor grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="card">
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-steel-500">
              UKCS Total Output ({nsta.summary.period})
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-white">
              {nsta.summary.total_kboed.toFixed(1)} <span className="text-sm font-normal text-steel-400">kboe/d</span>
            </div>
            <div className="mt-1 font-mono text-xs text-bear">
              {nsta.summary.yoy_total_pct_change != null ? `${nsta.summary.yoy_total_pct_change}% YoY` : "Official PPRS"} ({nsta.summary.yoy_total_kboed_change} kboe/d)
            </div>
          </div>
          <div className="card">
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-steel-500">
              Crude & Condensate Liquids
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-white">
              {nsta.summary.liquids_kbd.toFixed(1)} <span className="text-sm font-normal text-steel-400">kb/d</span>
            </div>
            <div className="mt-1 font-mono text-xs text-steel-400">
              Crude {nsta.summary.oil_kbd.toFixed(1)} · Cond. {nsta.summary.condensate_kbd.toFixed(1)} kb/d
            </div>
          </div>
          <div className="card">
            <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-steel-500">
              UKCS Natural Gas Output
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-white">
              {nsta.summary.gas_mmscfd.toLocaleString("en-GB", { maximumFractionDigits: 0 })}{" "}
              <span className="text-sm font-normal text-steel-400">MMscf/d</span>
            </div>
            <div className="mt-1 font-mono text-xs text-steel-400">
              Across {nsta.summary.active_fields} reporting fields
            </div>
          </div>
          <div className="card flex flex-col justify-between border-brass/40">
            <div>
              <div className="font-mono text-[10px] uppercase tracking-[0.08em] text-brass">
                Interactive Fiscal Tool
              </div>
              <div className="mt-1 text-sm font-semibold text-white">
                78% EPL & Ring-Fence Model
              </div>
              <p className="mt-1 text-xs text-steel-400">
                Stress-test operator EBITDA, capex allowances & decom cash flows.
              </p>
            </div>
            <Link
              href="/tools/ukcs-fiscal"
              className="mt-3 inline-block font-mono text-xs font-semibold text-gold-400 underline hover:text-gold-300"
            >
              Launch UKCS Fiscal Calculator →
            </Link>
          </div>
        </section>

        {/* Monthly Production Trajectory Chart */}
        <section id="production-h" className="section-anchor space-y-3">
          <h2 id="production-heading" className="sr-only">
            UKCS monthly production trajectory
          </h2>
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

        {/* Regional Basin Breakdown & Top Operators */}
        <div className="grid gap-6 lg:grid-cols-12">
          <section id="basins-h" className="card section-anchor lg:col-span-5">
            <h2 id="basins-heading" className="h3">Production by UKCS Basin ({nsta.as_of})</h2>
            <p className="mt-1 text-xs text-steel-400">
              Aggregated from NSTA PPRS field-level returns under UK Open Government Licence v3.0.
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border-hairline font-mono text-[10px] uppercase text-steel-500">
                    <th className="py-2 pr-2">Basin</th>
                    <th className="py-2 px-2 text-right">Fields</th>
                    <th className="py-2 px-2 text-right">Oil (kb/d)</th>
                    <th className="py-2 px-2 text-right">Gas (MMscf/d)</th>
                    <th className="py-2 pl-2 text-right">Total (kboe/d)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-hairline font-mono">
                  {nsta.basins.map((b) => (
                    <tr key={b.basin_code}>
                      <td className="py-2 pr-2 font-sans font-medium text-white">{b.basin}</td>
                      <td className="py-2 px-2 text-right text-steel-400">{b.field_count}</td>
                      <td className="py-2 px-2 text-right text-steel-200">{b.oil_kbd.toFixed(1)}</td>
                      <td className="py-2 px-2 text-right text-steel-200">{b.gas_mmscfd.toFixed(0)}</td>
                      <td className="py-2 pl-2 text-right font-semibold text-brass">{b.total_kboed.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>

          <section id="operators-h" className="card section-anchor lg:col-span-7">
            <h2 id="operators-heading" className="h3">Top UKCS Gross Operators & Listed Equity Mapping ({nsta.as_of})</h2>
            <p className="mt-1 text-xs text-steel-400">
              Gross operated field volumes reported to NSTA, deep-linked to Company Intelligence dossiers and our 78% EPL model.
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border-hairline font-mono text-[10px] uppercase text-steel-500">
                    <th className="py-2 pr-2">NSTA Operator Group</th>
                    <th className="py-2 px-2">Dossier / Fiscal</th>
                    <th className="py-2 px-2 text-right">Fields</th>
                    <th className="py-2 px-2 text-right">Liquids (kb/d)</th>
                    <th className="py-2 pl-2 text-right">Total (kboe/d)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-hairline font-mono">
                  {nsta.top_operators.slice(0, 12).map((op) => {
                    const link = OPERATOR_LISTING_MAP[op.operator_group];
                    const primaryTicker = link ? link.ticker.split(" / ")[0] : null;
                    const dossierHref =
                      primaryTicker && DOSSIER_TICKERS.has(primaryTicker)
                        ? `/company-intelligence#${primaryTicker.replace(/[^a-zA-Z0-9]/g, "")}`
                        : "/watchlist";
                    return (
                      <tr key={op.operator_group}>
                        <td className="py-2 pr-2 font-sans font-medium text-white">{op.operator_group}</td>
                        <td className="py-2 px-2 text-[11px]">
                          {link ? (
                            <span className="inline-flex flex-wrap items-center gap-2">
                              <Link href={dossierHref} className="text-gold-400 underline hover:text-gold-300" title={link.equity_note}>
                                {link.ticker}
                              </Link>
                              <Link href={operatorFiscalHref(op)} className="text-[10px] text-brass hover:underline">
                                EPL →
                              </Link>
                            </span>
                          ) : (
                            <span className="font-sans text-steel-500">Private / NOC</span>
                          )}
                        </td>
                        <td className="py-2 px-2 text-right text-steel-400">{op.field_count}</td>
                        <td className="py-2 px-2 text-right text-steel-200">
                          {(op.oil_kbd + op.condensate_kbd).toFixed(1)}
                        </td>
                        <td className="py-2 pl-2 text-right font-semibold text-white">
                          {op.total_kboed.toFixed(1)}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        {/* Top 15 Producing UKCS Fields */}
        <section id="fields-h" className="card section-anchor">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 id="fields-heading" className="h3">Top 15 Producing UKCS Fields ({nsta.as_of})</h2>
              <p className="mt-0.5 text-xs text-steel-400">
                Ranked by total hydrocarbon output (kboe/d) from official NSTA PPRS field reports.
              </p>
            </div>
            <span className="font-mono text-[11px] text-steel-500">Source: NSTA Open Data</span>
          </div>
          <div className="mt-3 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-border-hairline font-mono text-[10px] uppercase text-steel-500">
                  <th className="py-2 pr-3">Field Name</th>
                  <th className="py-2 px-3">Basin</th>
                  <th className="py-2 px-3">Operator Group</th>
                  <th className="py-2 px-3 text-right">Oil (kb/d)</th>
                  <th className="py-2 px-3 text-right">Gas (MMscf/d)</th>
                  <th className="py-2 pl-3 text-right">Total (kboe/d)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border-hairline font-mono">
                {nsta.top_fields.slice(0, 15).map((f) => (
                  <tr key={`${f.field_name}-${f.basin_code}`}>
                    <td className="py-2 pr-3 font-sans font-semibold text-white">{f.field_name}</td>
                    <td className="py-2 px-3 font-sans text-steel-300">{f.basin}</td>
                    <td className="py-2 px-3 font-sans text-steel-300">{f.operator_group}</td>
                    <td className="py-2 px-3 text-right text-steel-200">{f.oil_kbd.toFixed(2)}</td>
                    <td className="py-2 px-3 text-right text-steel-200">{f.gas_mmscfd.toFixed(1)}</td>
                    <td className="py-2 pl-3 text-right font-semibold text-brass">{f.total_kboed.toFixed(2)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="mt-4 border-t border-ink-700 pt-3">
            <ChartExportBar
              title={`Top 15 Producing UKCS Fields (${nsta.as_of})`}
              sourceLine="North Sea Transition Authority (NSTA) PPRS Open Data (OGL v3.0)"
              asOf={nsta.as_of}
              slug="nsta-ukcs-top-15-fields"
              columns={[
                { key: "field_name", label: "Field Name" },
                { key: "basin", label: "Basin" },
                { key: "operator_group", label: "Operator Group" },
                { key: "oil_kbd", label: "Oil (kb/d)" },
                { key: "condensate_kbd", label: "Condensate (kb/d)" },
                { key: "gas_mmscfd", label: "Gas (MMscf/d)" },
                { key: "total_kboed", label: "Total (kboe/d)" },
              ]}
              rows={topFieldRows}
            />
          </div>
        </section>

        <section id="themes-h" aria-labelledby="themes-h-heading" className="section-anchor">
          <h2 id="themes-h-heading" className="h2">
            The six structural drivers of UKCS equity & asset value
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {THEMES.map((t) => (
              <div key={t.title} className="card card-hover">
                <h3 className="h3">{t.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-steel-400">{t.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section id="names-h" aria-labelledby="names-h-heading" className="card section-anchor">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="names-h-heading" className="h3">
              UKCS & UK-Listed Energy Companies on the Watchlist
            </h2>
            <Link href="/company-intelligence" className="font-mono text-xs text-gold-400 underline">
              Company Intelligence Dossiers →
            </Link>
          </div>
          {ukcsNames.length === 0 ? (
            <p className="mt-3 text-sm leading-relaxed text-steel-400">
              No published UKCS names are currently loaded.
            </p>
          ) : (
            <div className="mt-3 grid gap-3 sm:grid-cols-2">
              {ukcsNames.map((c) => (
                <div key={c.ticker} className="rounded border border-border-hairline bg-surface-2 p-3 text-sm">
                  <div className="flex items-baseline justify-between gap-2">
                    <span className="font-semibold text-white">{c.company}</span>
                    <span className="font-mono text-xs text-brass">
                      {c.ticker} · {c.exchange}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-steel-400">{c.investment_theme}</p>
                </div>
              ))}
            </div>
          )}
          <p className="mt-4 text-xs text-steel-500">
            Full factual asset summaries, filing links and operational risks on the{" "}
            <Link href="/watchlist" className="text-gold-400 underline">
              25-Company Watchlist
            </Link>
            . Descriptive equity intelligence — never investment advice or buy/sell recommendations.
          </p>
        </section>

        <section className="card">
          <h2 className="h3">Primary Official UKCS Data & Regulatory Sources</h2>
          <ul className="mt-3 space-y-1.5 text-sm">
            <li>
              <a href="https://www.nstauthority.co.uk/data-and-insights/data/themes/production/" target="_blank" rel="noopener noreferrer" className="text-gold-400 underline decoration-gold-600/40 hover:text-gold-300">
                North Sea Transition Authority (NSTA) — Open Data PPRS field production, licensing & reserves
              </a>
            </li>
            <li>
              <a href="https://www.gov.uk/government/organisations/department-for-energy-security-and-net-zero" target="_blank" rel="noopener noreferrer" className="text-gold-400 underline decoration-gold-600/40 hover:text-gold-300">
                UK DESNZ — Digest of UK Energy Statistics (DUKES) & monthly oil/gas balance tables
              </a>
            </li>
            <li>
              <a href="https://www.gov.uk/government/publications/energy-profits-levy-reforms-2024" target="_blank" rel="noopener noreferrer" className="text-gold-400 underline decoration-gold-600/40 hover:text-gold-300">
                HM Treasury / HMRC — Energy Profits Levy & Ring-Fence Corporation Tax statutory guidance
              </a>
            </li>
            <li>
              <a href="https://www.londonstockexchange.com/news" target="_blank" rel="noopener noreferrer" className="text-gold-400 underline decoration-gold-600/40 hover:text-gold-300">
                London Stock Exchange RNS — regulatory operational & reserves announcements
              </a>
            </li>
          </ul>
        </section>

        <FAQ items={faq} />
        <SubscribeCTA
          heading="Institutional Global & UKCS Intelligence"
          body="Official EIA, ICE/CFTC, JODI and NSTA UKCS field updates — delivered free with verifiable source timestamps."
        />
        <PresentedBy location="north_sea" />
        <DisclaimerBlock />
      </div>
    </>
  );
}
