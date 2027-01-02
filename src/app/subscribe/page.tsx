import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { FREE_ANNOUNCEMENT } from "@/lib/site";
import { PAPER_FUND_PUBLISHED } from "@/lib/sample-marks";
import PageHeader from "@/components/PageHeader";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import PresentedBy from "@/components/PresentedBy";
import GooglePreferredSource from "@/components/GooglePreferredSource";
import NewsletterSignup from "@/components/NewsletterSignup";
import FAQ from "@/components/FAQ";
import { newsletterFormReady } from "@/lib/newsletter";

export const metadata: Metadata = pageMeta(
  "Free Access — The Crude Oracle is now 100% free",
  "Open-access EIA, CFTC/ICE, JODI and NSTA data, 9 tools, 25 watchlist companies, 12 dossiers and the Oil Chartbook.",
  "/subscribe"
);

const INCLUDED = [
  ["Full market dashboard", "/dashboard", "Brent, WTI and Henry Hub from EIA daily spots alongside STEO global balances, Dual COT, and macro drivers."],
  ["Daily 11-part briefing", "/daily-briefing", "Automated multi-agency morning note synthesized from EIA, CFTC/ICE, JODI-Oil and UK NSTA feeds. GIE AGSI+ EU gas storage is currently unavailable."],
  ["25-company watchlist", "/watchlist", "25 verified listed issuers across 12 energy subsectors linked to LSE RNS, SEC EDGAR, Oslo Børs and NSTA field returns."],
  ["12 company dossiers", "/company-intelligence", "Structured institutional profiles on Harbour, Ithaca, Serica, EnQuest, BP, Shell, TotalEnergies, Equinor, ExxonMobil, Cheniere, Frontline and SLB."],
  ["9 analytical tools", "/tools", "Global Balance Engine, Curve & Cracks, Dual CFTC+ICE COT, Global 4-Hub Inventories, 78% EPL UKCS Fiscal Calculator, and Event Study."],
  ["Monthly Oil Chartbook", "/chartbook", "Printable PDF & media-ready chartbook with one-click CSV and watermarked PNG exports."],
  ...(PAPER_FUND_PUBLISHED
    ? [["$100,000,000 paper fund", "/portfolio", "The published paper fund: every open line, the closed trade, and the profit on each. Virtual capital."] as const]
    : []),
  ["Research library", "/research-library", "9 full-text open-access technical papers by David John Miller CEng, including Dual-Exchange COT & 2026 OPEC Spare Capacity Forensics."],
  ["North Sea & UK security", "/north-sea", "NSTA PPRS field, operator and basin production data paired with UK import-dependency analysis."],
] as const;

const FAQ_ITEMS = [
  {
    q: "Is every tool, chart export, and research paper genuinely free?",
    a: "Yes. The former £299.99/month paywall has been permanently retired. All 9 quantitative tools, CSV/PNG exports, the 25-company watchlist, 12 company dossiers, and the Monthly Global & UKCS Oil Chartbook are open to everyone without a card or login.",
  },
  {
    q: "Can journalists and analysts reproduce charts from The Crude Oracle?",
    a: "Yes. Under our Accredited Media & Institutional Chart Reproduction License (/media-kit), journalists and research desks may export and publish our charts free of charge with attribution to The Crude Oracle (thecrudeoracle.com) and the underlying official agency.",
  },
  {
    q: "Is this financial or investment advice?",
    a: "No. The Crude Oracle publishes factual market, statistical, and engineering analysis for information purposes only. Nothing on this site is a recommendation to buy, sell, or hold any security, commodity, or derivative.",
  },
  {
    q: "How is the platform funded without reader paywalls?",
    a: "The Crude Oracle is free to read. It is funded by sponsorship places at $500/month each (/advertise). A sponsor does not preview or change the data or the research before publication.",
  },
];

export default function FreeAccessPage() {
  return (
    <>
      <PageHeader
        eyebrow="Open Institutional Access"
        title="Zero Paywall. Full Multi-Agency Access."
        intro={FREE_ANNOUNCEMENT}
      />
      <div className="container-site space-y-12 pb-16">
        <section className="mx-auto max-w-xl">
          <div className="rounded-xl border border-gold-600/50 bg-gradient-to-b from-ink-800 to-ink-900 p-8 text-center shadow-2xl shadow-gold-600/5">
            <p className="eyebrow">No Tiers · No Paywall · Open CSV & PNG Export</p>
            <h2 className="mt-3 text-2xl font-bold text-white">Institutional Energy Intelligence</h2>
            <div className="mt-4">
              <span className="text-5xl font-bold tracking-tight text-white">£0</span>
              <span className="text-base text-steel-500">/open access</span>
            </div>
            <p className="mt-4 text-sm text-steel-400">
              Every official EIA, CFTC, ICE Futures Europe, JODI-Oil and UK NSTA dataset, interactive fiscal calculator, and company dossier is unlocked by default.
            </p>
            <div className="mt-6 flex flex-col gap-3 sm:flex-row">
              <Link href="/dashboard" className="btn-primary flex-1">
                Open Dashboard →
              </Link>
              <Link href="/chartbook" className="btn-secondary flex-1">
                Monthly Chartbook →
              </Link>
            </div>
          </div>
        </section>

        <section aria-labelledby="included-h">
          <h2 id="included-h" className="h2">
            Included Across the Platform
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {INCLUDED.map(([title, href, body]) => (
              <Link key={href} href={href} className="card card-hover block">
                <h3 className="h3 text-gold-400">{title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-steel-400">{body}</p>
              </Link>
            ))}
          </div>
        </section>

        <NewsletterSignup configured={newsletterFormReady()} location="subscribe" />
        <GooglePreferredSource location="subscribe" />

        <section aria-labelledby="faq-h">
          <h2 id="faq-h" className="sr-only">
            Frequently asked questions
          </h2>
          <FAQ items={FAQ_ITEMS} />
        </section>

        <PresentedBy location="newsletter" />
        <DisclaimerBlock />
      </div>
    </>
  );
}
