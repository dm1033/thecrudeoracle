import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { companyIntel, type CompanyIntel } from "@/lib/data";
import { getNstaUkcsFeed } from "@/lib/nsta-ukcs";
import PageHeader from "@/components/PageHeader";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import PresentedBy from "@/components/PresentedBy";
import PremiumGate from "@/components/PremiumGate";
import FreshnessBadge from "@/components/FreshnessBadge";
import { DataTypeBadge } from "@/components/DataMeta";
import { isSampleInstrument } from "@/lib/sample-marks";

export const metadata: Metadata = pageMeta(
  "Oil and gas company notes",
  "Structured institutional company dossiers on 12 listed oil, gas, LNG, tanker and oilfield-service leaders—integrating NSTA UKCS field production, reserves, balance sheets and official filings.",
  "/company-intelligence"
);

const FIELDS: { key: keyof CompanyIntel; label: string }[] = [
  { key: "production_exposure", label: "Production & basin exposure" },
  { key: "reserves_note", label: "Reserves & resource life" },
  { key: "financial_health_note", label: "Balance sheet & credit" },
  { key: "valuation_note", label: "Market valuation debate" },
  { key: "management_note", label: "Management & capital allocation" },
  { key: "catalyst", label: "Operational catalysts" },
  { key: "risk", label: "Key downside risks" },
];

function IntelCard({ c }: { c: CompanyIntel }) {
  return (
    <article id={c.ticker.replace(/[^a-zA-Z0-9]/g, "")} className="card p-6">
      <header className="border-b border-ink-700 pb-4">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <h2 className="text-lg font-bold text-white">{c.company}</h2>
          <span className="font-mono text-xs text-brass">
            {c.ticker} · {c.exchange} · {c.country}
          </span>
        </div>
        <p className="mt-2 text-sm text-steel-300">{c.description}</p>
      </header>
      <dl className="mt-4 grid gap-x-6 gap-y-3 sm:grid-cols-2">
        {FIELDS.map(({ key, label }) => (
          <div key={key}>
            <dt className="text-[11px] font-semibold uppercase tracking-wide text-gold-500">{label}</dt>
            <dd className="mt-0.5 text-sm leading-relaxed text-steel-400">{String(c[key])}</dd>
          </div>
        ))}
      </dl>
      <div className="mt-4 rounded border border-ink-700 bg-ink-900 p-3">
        <p className="text-[11px] font-semibold uppercase tracking-wide text-steel-500">Latest Official Filing / Basin Note</p>
        <p className="mt-1 text-sm text-steel-200">{c.latest_update}</p>
      </div>
      <footer className="mt-4 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-ink-700 pt-3 text-[11px] text-steel-500">
        <span className="font-semibold">Primary Sources:</span>
        {c.sources.map((s) => (
          <a key={s.name} href={s.url} target="_blank" rel="noopener noreferrer" className="underline hover:text-gold-400">
            {s.name}
          </a>
        ))}
        <span>· Verified: {c.last_updated}</span>
        <DataTypeBadge dataType={c.data_type} />
        <FreshnessBadge lastUpdated={c.last_updated} staleAfterHours={720} />
        <span className="rounded bg-risk/15 px-1.5 py-0.5 text-[10px] font-semibold uppercase text-risk">
          Factual Research Dossier · Not Advice
        </span>
      </footer>
    </article>
  );
}

const publishedIntel = companyIntel.filter(
  (c) => !isSampleInstrument([c.ticker, c.company, c.description, c.latest_update])
);

export default function CompanyIntelligencePage() {
  const nsta = getNstaUkcsFeed();

  return (
    <>
      <PageHeader
        eyebrow="12 Structured Institutional Dossiers"
        title="Company Intelligence"
        intro="Deep-dive factual profiles on UKCS independents (Harbour, Ithaca, Serica, EnQuest), European & US supermajors (BP, Shell, TotalEnergies, Equinor, ExxonMobil), LNG infrastructure (Cheniere), crude tankers (Frontline) and oilfield services (SLB)."
      />
      <div className="container-site space-y-8 py-10">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-border-hairline bg-surface-1 px-4 py-3 text-xs text-steel-300">
          <div>
            <span className="font-mono uppercase text-brass">Basin Cross-Reference:</span> UKCS operator profiles incorporate official NSTA PPRS{" "}
            <strong className="font-mono text-white">{nsta.as_of}</strong> field returns (NEO Next+ 188.4 kboe/d · Adura Energy 148.7 kboe/d · BP 144.3 kboe/d · Harbour 115.2 kboe/d · Ithaca 55.7 kboe/d).
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/watchlist" className="font-mono text-gold-400 underline">
              25-Company Watchlist →
            </Link>
            <Link href="/north-sea" className="font-mono text-gold-400 underline">
              NSTA UKCS Field Table →
            </Link>
          </div>
        </div>

        {/* Quick Jump Ticker Bar */}
        <div className="flex flex-wrap gap-1.5">
          {publishedIntel.map((c) => (
            <a
              key={c.ticker}
              href={`#${c.ticker.replace(/[^a-zA-Z0-9]/g, "")}`}
              className="rounded border border-border-hairline bg-surface-2 px-2.5 py-1 font-mono text-xs text-steel-200 hover:border-brass hover:text-brass"
            >
              {c.ticker} · {c.company.split(" ")[0]}
            </a>
          ))}
        </div>

        <PremiumGate title="Company Intelligence Dossiers">
          <div className="space-y-6">
            {publishedIntel.map((c) => (
              <IntelCard key={c.ticker} c={c} />
            ))}
          </div>
        </PremiumGate>
        <PresentedBy location="company_intel_sponsor" enquireHref="/advertise#ukcs-basin-partner" />
        <DisclaimerBlock />
      </div>
    </>
  );
}
