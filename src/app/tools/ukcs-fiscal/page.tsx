import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { getPublishedPrices } from "@/lib/published-prices";
import { getNstaUkcsFeed } from "@/lib/nsta-ukcs";
import PageHeader from "@/components/PageHeader";
import UkcsFiscalCalculator from "@/components/tools/UkcsFiscalCalculator";
import PresentedBy from "@/components/PresentedBy";
import DisclaimerBlock from "@/components/DisclaimerBlock";

export const metadata: Metadata = pageMeta(
  "UKCS fiscal & cash-flow model",
  "Interactive UK Continental Shelf (UKCS) fiscal regime model: Ring-Fence Corporation Tax (30%), Supplementary Charge (10%), Energy Profits Levy (38% -> 78% marginal rate), capital allowances and decommissioning cash-flow sensitivity.",
  "/tools/ukcs-fiscal"
);

export default async function UkcsFiscalToolPage() {
  const [feed, nsta] = await Promise.all([getPublishedPrices(), Promise.resolve(getNstaUkcsFeed())]);
  const brentRow = feed.prices.find((p) => p.asset.toLowerCase().includes("brent"));
  const brentSpot = brentRow && brentRow.price > 0 ? brentRow.price : 72;

  return (
    <>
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
            across {nsta.summary.active_fields} reporting fields ({nsta.summary.yoy_total_pct_change}% YoY) · Live EIA Brent reference{" "}
            <strong className="font-mono text-white">${brentSpot.toFixed(2)}/bbl</strong>.
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/north-sea" className="font-mono text-gold-400 underline">
              UKCS Basin Hub →
            </Link>
            <Link href="/watchlist" className="font-mono text-gold-400 underline">
              Listed UKCS Operators →
            </Link>
          </div>
        </div>

        <UkcsFiscalCalculator defaultBrent={brentSpot} />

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

        <PresentedBy location="ukcs_fiscal_sponsor" enquireHref="/advertise#ukcs-basin-partner" />
        <DisclaimerBlock />
      </div>
    </>
  );
}
