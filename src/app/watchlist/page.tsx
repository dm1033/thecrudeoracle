import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { watchlistCategories, watchlistCompanies, type WatchlistCompany } from "@/lib/data";
import { getNstaUkcsFeed } from "@/lib/nsta-ukcs";
import PageHeader from "@/components/PageHeader";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import PremiumGate from "@/components/PremiumGate";
import FreshnessBadge from "@/components/FreshnessBadge";
import { DataTypeBadge } from "@/components/DataMeta";
import { isSampleInstrument } from "@/lib/sample-marks";

export const metadata: Metadata = pageMeta(
  "Investment Watchlist — Oil & Gas Equities",
  "25 oil and gas equities across 12 subsectors: UKCS operators, supermajors, Permian E&Ps, LNG, midstream, services, drillers, tankers and refiners.",
  "/watchlist"
);

/** Six-week re-verification cycle from the manual verification date. */
function nextReviewDate(lastUpdated: string): string {
  const parsed = Date.parse(lastUpdated);
  if (Number.isNaN(parsed)) return "to be scheduled";
  return new Date(parsed + 42 * 86_400_000).toISOString().slice(0, 10);
}

function CompanyCard({ c }: { c: WatchlistCompany }) {
  return (
    <div className="card card-hover flex flex-col">
      <div className="flex items-start justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-white">{c.company}</h3>
          <p className="mt-0.5 font-mono text-[11px] text-steel-400">
            {c.ticker} · {c.exchange} · {c.country}
          </p>
        </div>
        <span className="whitespace-nowrap rounded bg-navy-800 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-brass">
          {c.status}
        </span>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
        <div>
          <dt className="text-steel-500">Sector</dt>
          <dd className="text-steel-300">{c.sector}</dd>
        </div>
        <div>
          <dt className="text-steel-500">Index / Cap Tier</dt>
          <dd className="text-steel-300">{c.market_cap}</dd>
        </div>
        <div>
          <dt className="text-steel-500">Distribution Policy</dt>
          <dd className="text-steel-300">{c.dividend_yield}</dd>
        </div>
        <div>
          <dt className="text-steel-500">Commodity Exposure</dt>
          <dd className="text-steel-300">{c.commodity_exposure}</dd>
        </div>
      </dl>
      <div className="mt-3 space-y-2 text-xs leading-relaxed">
        <p>
          <span className="font-semibold text-gold-500">Structural Positioning: </span>
          <span className="text-steel-300">{c.investment_theme}</span>
        </p>
        <p>
          <span className="font-semibold text-steel-200">Reported operational milestones: </span>
          <span className="text-steel-400">{c.catalyst}</span>
        </p>
        <p>
          <span className="font-semibold text-loss">Key Risks: </span>
          <span className="text-steel-400">{c.risk}</span>
        </p>
        <p>
          <span className="font-semibold text-steel-200">Balance Sheet: </span>
          <span className="text-steel-400">{c.debt_note}</span>
        </p>
      </div>
      <div className="mt-auto flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-ink-700 pt-2 text-[11px] text-steel-500">
        <span>
          Filings:{" "}
          <a href={c.source_url} target="_blank" rel="noopener noreferrer" className="underline hover:text-gold-400">
            {c.source}
          </a>
        </span>
        <span>Verified: {c.last_updated}</span>
        <span>Next review: {nextReviewDate(c.last_updated)}</span>
        <DataTypeBadge dataType={c.data_type} />
        <FreshnessBadge lastUpdated={c.last_updated} staleAfterHours={1008} />
        <span className="rounded bg-risk/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-risk">
          Factual Coverage · Not Advice
        </span>
      </div>
    </div>
  );
}

function isPublishedName(c: WatchlistCompany) {
  return !isSampleInstrument([c.ticker, c.company, c.market_cap, c.investment_theme, c.catalyst]);
}

const publishedCompanies = watchlistCompanies.filter(isPublishedName);

function WatchlistContent() {
  if (publishedCompanies.length === 0) {
    return (
      <p className="text-sm text-ink-secondary">
        No verified companies are currently published.
      </p>
    );
  }

  return (
    <div className="space-y-10">
      {watchlistCategories.map((cat) => {
        const companies = publishedCompanies.filter((c) => c.category === cat);
        if (companies.length === 0) return null;
        return (
          <section key={cat} aria-label={cat}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 className="h2">{cat}</h2>
              <span className="font-mono text-xs text-steel-500">
                {companies.length} {companies.length === 1 ? "issuer" : "issuers"}
              </span>
            </div>
            <div className="mt-4 grid gap-4 lg:grid-cols-2">
              {companies.map((c) => (
                <CompanyCard key={c.ticker} c={c} />
              ))}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export default function WatchlistPage() {
  const nsta = getNstaUkcsFeed();

  return (
    <>
      <PageHeader
        eyebrow="25 Verified Listed Issuers · Non-Recommendation Coverage"
        title="Energy Equity & Basin Watchlist"
        intro="Factual institutional coverage of 25 listed oil, gas, LNG, midstream, oilfield services, drilling, tanker and refining issuers across 12 subsectors—linked directly to LSE RNS, SEC EDGAR, Oslo Børs and NSTA UKCS field returns. Never a buy, sell or hold recommendation."
      />
      <div className="container-site space-y-8 py-10">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-border-hairline bg-surface-1 px-4 py-3 text-xs text-steel-300">
          <div>
            <span className="font-mono uppercase text-brass">Coverage Universe:</span>{" "}
            <strong className="text-white">{publishedCompanies.length} verified issuers</strong> across{" "}
            {watchlistCategories.length} subsectors · UKCS operators cross-referenced to NSTA PPRS{" "}
            <strong className="font-mono text-white">{nsta.as_of}</strong> ({nsta.summary.total_kboed.toFixed(1)} kboe/d).
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/company-intelligence" className="font-mono text-gold-400 underline">
              12 Deep-Dive Company Dossiers →
            </Link>
            <Link href="/tools/ukcs-fiscal" className="font-mono text-gold-400 underline">
              78% EPL Cash-Flow Model →
            </Link>
          </div>
        </div>

        <PremiumGate title="Institutional Energy Watchlist">
          <WatchlistContent />
        </PremiumGate>
        <DisclaimerBlock />
      </div>
    </>
  );
}
