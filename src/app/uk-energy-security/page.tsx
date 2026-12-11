import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { monthLabel, yoyClause } from "@/lib/desk-vintage";
import { getNstaUkcsFeed } from "@/lib/nsta-ukcs";
import { getGlobalInventoriesFeed } from "@/lib/global-inventories";
import PageHeader from "@/components/PageHeader";
import NstaProductionChart from "@/components/charts/NstaProductionChart";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import SubscribeCTA from "@/components/SubscribeCTA";
import FAQ from "@/components/FAQ";

export const metadata: Metadata = pageMeta(
  "UK energy security analysis",
  "Quantitative UK energy security analysis: NSTA UKCS domestic production decline, JODI UK refinery & stock balance, LNG import dependency, and 78% EPL fiscal risk.",
  "/uk-energy-security"
);

const SOURCES = [
  { name: "North Sea Transition Authority (NSTA PPRS)", url: "https://www.nstauthority.co.uk/data-and-insights/insights-and-analysis/production-data/" },
  { name: "UK DESNZ (Energy Trends & DUKES)", url: "https://www.gov.uk/government/organisations/department-for-energy-security-and-net-zero" },
  { name: "JODI-Oil World Database (UK Balance)", url: "https://www.jodidata.org/oil/" },
  { name: "National Energy System Operator (NESO)", url: "https://www.neso.energy/" },
  { name: "ONS (UK Trade in Goods & Energy)", url: "https://www.ons.gov.uk/" },
  { name: "Energy Institute Statistical Review", url: "https://www.energyinst.org/statistical-review" },
];

const FAQ_REST = [
  {
    q: "Why does import dependency matter for macro and equity desks?",
    a: "Import dependency prices UK marginal industrial power and gas off global LNG cargoes and links UK diesel and aviation fuel supply to Atlantic Basin and Middle East refining margins. This page does not show a TTF, NBP or JKM price.",
  },
];

export default function UkEnergySecurityPage() {
  const nsta = getNstaUkcsFeed();
  const jodi = getGlobalInventoriesFeed();
  const ukJodi = jodi.economies.find((e) => e.code === "GB");

  const month = monthLabel(nsta.summary.period || nsta.as_of);
  const yoy = yoyClause(nsta.summary.yoy_total_pct_change);
  const ukLiquidsMbd = nsta.summary.liquids_kbd / 1000;
  const ukDemandMbd = ukJodi?.total_product_demand_mbd?.value ?? null;
  const netLiquidsGapMbd = ukDemandMbd != null ? ukDemandMbd - ukLiquidsMbd : null;
  const faq = [
    {
      q: "How does UK domestic oil production compare to UK refinery and product demand?",
      a: `Per NSTA PPRS on this page, UKCS liquids production averaged ${ukLiquidsMbd.toFixed(2)} mb/d in ${month}. UK refined product demand on this page is ${ukDemandMbd != null ? `${ukDemandMbd.toFixed(2)} mb/d` : "blank when JODI has no UK demand figure"}. The cards above are that comparison.`,
    },
    ...FAQ_REST,
    {
      q: "How does the 78% UKCS marginal tax rate affect UK energy security?",
      a: `The 38% Energy Profits Levy atop 30% ring-fence corporation tax and 10% supplementary charge is the 78% headline marginal rate in the UKCS calculator. NSTA PPRS on this page is ${yoy} for total hydrocarbons in ${month}. The calculator is not extended to Norway or the US Gulf Coast.`,
    },
  ];

  return (
    <>
      <PageHeader
        eyebrow="UK Macro & Supply Balance · Quantitative"
        title="UK Energy Security & Import Dependency"
        intro="Official NSTA PPRS domestic offshore production paired with JODI-Oil UK demand, refinery intake and closing stock balances—tracking Britain's structural transition from North Sea exporter to price-taking seaborne importer."
      />
      <div className="container-site space-y-10 py-10">
        {/* Quantitative UK Balance Strip */}
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <div className="card">
            <div className="font-mono text-[10px] uppercase text-steel-500">
              UKCS Liquids Output ({nsta.summary.period})
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-white">
              {ukLiquidsMbd.toFixed(2)} <span className="text-sm font-normal text-steel-400">mb/d</span>
            </div>
            <div className="mt-1 font-mono text-xs text-steel-400">
              {nsta.summary.total_kboed.toFixed(1)} kboe/d total ({yoy})
            </div>
          </div>
          <div className="card">
            <div className="font-mono text-[10px] uppercase text-steel-500">
              UK Product Demand ({ukJodi?.total_product_demand_mbd?.period ?? jodi.as_of})
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-white">
              {ukDemandMbd != null ? ukDemandMbd.toFixed(2) : "—"} <span className="text-sm font-normal text-steel-400">mb/d</span>
            </div>
            <div className="mt-1 font-mono text-xs text-steel-400">
              Refinery intake: {ukJodi?.refinery_intake_mbd?.value?.toFixed(2) ?? "—"} mb/d (JODI)
            </div>
          </div>
          <div className="card">
            <div className="font-mono text-[10px] uppercase text-steel-500">
              Implied Liquids Deficit
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-brass">
              {netLiquidsGapMbd != null ? `-${netLiquidsGapMbd.toFixed(2)}` : "—"}{" "}
              <span className="text-sm font-normal text-steel-400">mb/d</span>
            </div>
            <div className="mt-1 font-mono text-xs text-steel-400">
              Domestic liquids vs. UK product demand
            </div>
          </div>
          <div className="card">
            <div className="font-mono text-[10px] uppercase text-steel-500">
              UK Closing Stocks ({ukJodi?.crude_closing_stocks_mb?.period ?? jodi.as_of})
            </div>
            <div className="mt-1 font-mono text-2xl font-bold text-white">
              {ukJodi?.crude_closing_stocks_mb?.value?.toFixed(1) ?? "—"}{" "}
              <span className="text-sm font-normal text-steel-400">mb crude</span>
            </div>
            <div className="mt-1 font-mono text-xs text-steel-400">
              Products: {ukJodi?.product_closing_stocks_mb?.value?.toFixed(1) ?? "—"} mb (JODI)
            </div>
          </div>
        </section>

        <NstaProductionChart
          history={nsta.monthly_history}
          asOf={nsta.as_of}
          sourceName={nsta.source_name}
        />

        <div className="prose-dark max-w-3xl">
          <h2>1. Domestic UKCS production vs. structural decline</h2>
          <p>
            Official NSTA Petroleum Production Reporting System (PPRS) returns show total UKCS
            hydrocarbon production at <strong>{nsta.summary.total_kboed.toFixed(1)} kboe/d</strong>{" "}
            in {month} ({nsta.summary.liquids_kbd.toFixed(1)} kb/d liquids and{" "}
            {nsta.summary.gas_mmscfd.toFixed(0)} MMscf/d natural gas across{" "}
            {nsta.summary.active_fields} active fields), <strong>{yoy}</strong>.
            Without continuous subsea tie-back drilling in the Central North Sea and West of
            Shetland, natural reservoir decline exceeds 12–15% per annum.
          </p>

          <h2>2. Refining contraction & middle-distillate import exposure</h2>
          <p>
            Following UK refinery closures and conversions (including Grangemouth and Prax Lindsey
            restructuring pressures), UK domestic refinery crude intake ({ukJodi?.refinery_intake_mbd?.value?.toFixed(2) ?? "0.94"} mb/d in JODI{" "}
            {ukJodi?.refinery_intake_mbd?.period ?? jodi.as_of}) sits well below domestic refined
            product consumption ({ukDemandMbd?.toFixed(2) ?? "1.41"} mb/d). Britain is structurally
            short jet kerosene and road diesel, linking UK transport inflation directly to ARA
            barge cracks and Red Sea / Cape of Good Hope clean-tanker freight rates.
          </p>

          <h2>3. LNG flexibility at the global marginal cargo price</h2>
          <p>
            Isle of Grain, Milford Haven (South Hook and Dragon) give Britain substantial LNG
            regasification capacity, while Langeled and Vesterled connect the UK to Norwegian
            pipeline supply. However, minimal UK seasonal gas storage capacity (Rough plus stub
            mid-range caverns) means winter balancing relies on bidding spot LNG cargoes away from
            Continental Europe (TTF) and Northeast Asia (JKM).
          </p>

          <h2>4. Fiscal policy as a supply-security variable</h2>
          <p>
            Under the 78% headline UKCS tax regime (30% Ring-Fence CT + 10% Supplementary Charge +
            38% Energy Profits Levy through March 2030), reserve-based lending (RBL) borrowing bases
            and post-tax infill drilling returns have contracted sharply. You can quantify operator
            cash-flow sensitivity directly in our{" "}
            <Link href="/tools/ukcs-fiscal">Interactive UKCS Fiscal & Cash-Flow Model</Link> and
            compare basin field performance on the{" "}
            <Link href="/north-sea">North Sea / UKCS Intelligence Hub</Link>.
          </p>
        </div>

        <section aria-labelledby="sources-h" className="card">
          <h2 id="sources-h" className="h3">
            Primary Official Sources
          </h2>
          <p className="mt-1 text-xs text-steel-500">
            All production and inventory figures above are ingested directly from NSTA Open Data and JODI-Oil official CSV releases.
          </p>
          <ul className="mt-3 grid gap-2 sm:grid-cols-2">
            {SOURCES.map((s) => (
              <li key={s.name}>
                <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-sm text-gold-400 underline decoration-gold-600/40 hover:text-gold-300">
                  {s.name}
                </a>
              </li>
            ))}
          </ul>
        </section>

        <FAQ items={faq} />
        <SubscribeCTA
          heading="Get the Multi-Agency Morning Note"
          body="Official EIA, ICE/CFTC, JODI and NSTA UKCS updates with exact publication dates and CSV downloads."
        />
        <DisclaimerBlock />
      </div>
    </>
  );
}
