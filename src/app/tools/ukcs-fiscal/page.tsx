import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { getPublishedPrices } from "@/lib/published-prices";
import { priceFigureShown } from "@/lib/price-stamp";
import { getNstaUkcsFeed } from "@/lib/nsta-ukcs";
import { matchesOperator, parseUkcsFiscalSearchParams } from "@/lib/ukcs-fiscal-query";
import PageHeader from "@/components/PageHeader";
import JsonLd from "@/components/JsonLd";
import UkcsFiscalCalculator from "@/components/tools/UkcsFiscalCalculator";
import SubscribeCTA from "@/components/SubscribeCTA";
import DisclaimerBlock from "@/components/DisclaimerBlock";

export const revalidate = 7200;

export const metadata: Metadata = pageMeta(
  "UKCS 78% EPL Tax & Cash-Flow Model",
  "Interactive UK Continental Shelf fiscal calculator: 30% Ring-Fence CT, 10% SC, 38% Energy Profits Levy (78% marginal rate), capex shields and decommissioning.",
  "/tools/ukcs-fiscal"
);

export default async function UkcsFiscalToolPage({
  searchParams,
}: {
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  const [feed, nsta] = await Promise.all([getPublishedPrices(), Promise.resolve(getNstaUkcsFeed())]);
  const brentRow = feed.prices.find((p) => p.asset.toLowerCase().includes("brent"));
  const liveBrent = Boolean(brentRow && priceFigureShown(brentRow) && brentRow.price > 0);
  const brentSpot = liveBrent && brentRow ? brentRow.price : 72;
  const initial = parseUkcsFiscalSearchParams(searchParams ?? {}, brentSpot);

  const softwareLd = {
    "@context": "https://schema.org",
    "@type": "SoftwareApplication",
    name: "UKCS Ring-Fence & 78% Energy Profits Levy Cash-Flow Model",
    applicationCategory: "FinanceApplication",
    operatingSystem: "Web",
    isAccessibleForFree: true,
    offers: { "@type": "Offer", price: "0", priceCurrency: "GBP" },
    url: `${SITE.url}/tools/ukcs-fiscal`,
    description:
      "Deterministic UK offshore upstream tax calculator modelling 30% RFCT, 10% Supplementary Charge, 38% Energy Profits Levy (78% combined marginal rate), capital allowances, and non-deductible decommissioning sensitivity.",
    publisher: { "@id": `${SITE.url}/#organization` },
  };

  return (
    <>
      <JsonLd data={softwareLd} />
      <PageHeader
        eyebrow="Toolkit · Module 12 · UKCS Fiscal Forensics"
        title="UKCS Ring-Fence & Energy Profits Levy Cash-Flow Model"
        intro="Deterministic UK offshore upstream tax calculator modelling Ring-Fence Corporation Tax (30%), Supplementary Charge (10%), and the Energy Profits Levy (38% headline windfall rate -> 78% combined marginal rate), including capital allowance shields and non-deductible decommissioning sensitivity."
      />
      <div className="container-site space-y-8 py-10">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-border-hairline bg-surface-1 px-4 py-3 text-xs text-steel-300">
          <div>
            <span className="font-mono uppercase text-brass">Basin Context:</span> NSTA PPRS{" "}
            <strong className="text-white">{nsta.summary.period}</strong> UKCS production{" "}
            <strong className="font-mono text-white">{nsta.summary.total_kboed.toFixed(1)} kboe/d</strong>{" "}
            across {nsta.summary.active_fields} reporting fields ({nsta.summary.yoy_total_pct_change}% YoY) ·{" "}
            {liveBrent ? "EIA Brent reference" : "Scenario Brent default"}{" "}
            <strong className="font-mono text-white">${brentSpot.toFixed(2)}/bbl</strong>
            {liveBrent && brentRow ? ` as of ${brentRow.last_updated.slice(0, 10)}` : ""}.
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/north-sea" className="font-mono text-gold-400 underline">
              UKCS Basin Hub →
            </Link>
            <Link href="/company-intelligence" className="font-mono text-gold-400 underline">
              UKCS Operator Dossiers →
            </Link>
          </div>
        </div>

        <UkcsFiscalCalculator
          key={JSON.stringify(initial)}
          defaultBrent={brentSpot}
          initial={initial}
          verifiedOperator={matchesOperator(initial, nsta.top_operators)}
        />

        <section className="card space-y-3 text-sm text-steel-300">
          <h2 className="h3 text-white">Statutory Notes & Institutional Modelling Caveats</h2>
          <ul className="list-disc space-y-1.5 pl-5 text-xs leading-relaxed text-steel-400">
            <li>
              <strong className="text-steel-200">78% Headline Marginal Rate:</strong> Effective 1 November 2024 (UK Autumn Budget 2024 / Finance Act 2025), the Energy Profits Levy (EPL) increased from 35% to 38%, taking the combined UKCS upstream tax rate to 78% (30% Ring-Fence CT + 10% Supplementary Charge + 38% EPL) with the sunset extended to 31 March 2030.
            </li>
            <li>
              <strong className="text-steel-200">Capital Allowances vs. Uplift Removal:</strong> The 29% main EPL investment allowance uplift was abolished from 1 November 2024; qualifying ring-fence capital expenditure retains 100% first-year relief across RFCT, SC, and EPL (78 cents of tax shield per $1 invested), while qualifying decarbonisation/electrification expenditure retains a 66% EPL investment allowance.
            </li>
            <li>
              <strong className="text-steel-200">Decommissioning Asymmetry:</strong> Decommissioning expenditure is deductible against RFCT and SC (capped at 40% effective relief, with historic Tax History / Decommissioning Relief Deeds) but is statutorily excluded from the EPL tax base—creating effective tax rates exceeding 85–100% of pre-tax cash flow for late-life hubs with heavy concurrent abandonment schedules.
            </li>
            <li>
              <strong className="text-steel-200">Energy Security Investment Mechanism (ESIM):</strong> EPL terminates early only if BOTH 6-month rolling average Brent crude AND UK NBP gas prices fall at or below HM Treasury’s CPI-indexed ESIM floor thresholds simultaneously.
            </li>
          </ul>
        </section>

        <SubscribeCTA
          heading="UKCS Fiscal & NSTA Production Briefings"
          body="Receive monthly NSTA PPRS field updates, UKCS M&A notes and daily global crude benchmarks — 100% free."
        />
        <DisclaimerBlock />
      </div>
    </>
  );
}
