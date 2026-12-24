import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import AudienceMetrics from "@/components/AudienceMetrics";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import SavePdfButton from "@/components/SavePdfButton";
import { SPONSOR_OFFER, sponsorBooking } from "@/lib/sponsor-slots";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const metadata: Metadata = pageMeta(
  "Media kit and chart reproduction license",
  "Chart reproduction license and the £100/month sponsorship for The Crude Oracle.",
  "/media-kit",
);

const MAILTO = `mailto:${SITE.contactEmail}?subject=${encodeURIComponent("Media kit enquiry")}`;

export default function MediaKitPage() {
  const booking = sponsorBooking();
  return (
    <>
      <div className="media-kit-screen">
        <PageHeader
          eyebrow="Press"
          title="Media kit and chart license"
          intro="What the site publishes, the chart reproduction license, and the sponsorship."
        />
        <div className="container-site space-y-10 py-10">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-2xl text-sm text-steel-400">
              Use <strong className="text-white">Save one-page PDF</strong> for a one-page sheet: the public data, the chart license, and the sponsorship.
            </p>
            <SavePdfButton />
          </div>

          <section className="prose-dark max-w-3xl" aria-labelledby="what-h">
            <h2 id="what-h">Platform Scope & Official Multi-Agency Cadence</h2>
            <p>
              {SITE.name} is an open-access crude oil, natural gas, positioning, and UK Continental Shelf (UKCS) research site founded by{" "}
              <Link href="/about">David John Miller CEng</Link>.
            </p>
            <p>
              Every dataset on the platform follows the exact release schedule of its primary public statistical authority—never synthetic estimates or unlicensed exchange scrapes:
            </p>
            <ul>
              <li>
                <strong>US EIA Open Data API v2 (Weekly & Monthly):</strong> Spot benchmark series for Europe Brent (<code>RBRTE</code>), Cushing WTI (<code>RWTC</code>), NY Harbor cracks, and Henry Hub (<code>RNGWHHD</code>) are published weekly by the EIA alongside the Wednesday 10:30 ET Weekly Petroleum Status Report (WPSR, covering commercial crude, SPR <code>WCSSTUS1</code>, refinery runs, imports/exports, and unaccounted-for crude adjustment <code>WCRNTUS2</code>), supplemented monthly by the Short-Term Energy Outlook (STEO).
              </li>
              <li>
                <strong>Dual CFTC & ICE Futures Europe COT:</strong> 52-week disaggregated managed-money and producer/merchant positioning across NYMEX WTI, ICE Brent, ICE Gasoil, RBOB, ULSD, Henry Hub, and ICE Dubai 1st Line. CFTC publishes Wednesday and Friday; ICE remains weekly.
              </li>
              <li>
                <strong>JODI-Oil & UK NSTA Open Data (Monthly):</strong> Closing crude and product stocks, refinery intake, and demand across 11 major global economies (JODI-Oil) plus field-by-field UKCS hydrocarbon production returns (NSTA PPRS) paired with an interactive 78% EPL fiscal calculator.
              </li>
            </ul>
            <p>
              {SITE.name} is not authorised or regulated by the UK Financial Conduct Authority (FCA). All outputs are factual market and engineering research—never investment advice or buy/sell recommendations.
            </p>
          </section>

          {/* Accredited Media Chart Reproduction License */}
          <section className="card border-brass/50" aria-labelledby="press-license-h">
            <p className="eyebrow">Press & Research Desk Distribution</p>
            <h2 id="press-license-h" className="h2 mt-1">
              Accredited Media & Institutional Chart Reproduction License
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-steel-300">
              Every interactive chart on {SITE.name} includes a one-click <strong className="text-white">Download CSV</strong>, watermarked <strong className="text-white">Save Hi-Res PNG</strong>, and <strong className="text-white">Copy Attribution</strong> toolbar. Financial journalists, wire services, sell-side research desks, and academic publications are granted a royalty-free license to reproduce our charts and derived forensic tables provided that:
            </p>
            <ol className="mt-3 list-decimal space-y-1.5 pl-5 text-xs leading-relaxed text-steel-300">
              <li>
                Visible text attribution cites <strong>&ldquo;The Crude Oracle (thecrudeoracle.com)&rdquo;</strong> alongside the primary statistical agency (e.g., EIA, CFTC, ICE Futures Europe, JODI-Oil, or UK NSTA).
              </li>
              <li>
                Digital articles include a canonical hyperlink to the originating tool or <Link href="/chartbook" className="text-gold-400 underline">/chartbook</Link> URL.
              </li>
              <li>
                Data series and timestamps are reproduced unaltered without implying trading advice.
              </li>
            </ol>
          </section>

          <section aria-labelledby="audience-h">
            <h2 id="audience-h" className="h2">
              Reader Profile & Verified Onboarding Segmentation
            </h2>
            <div className="prose-dark mt-3 max-w-3xl">
              <p>
                {SITE.name} is built for physical and paper commodity traders, hedge fund / CTA analysts, long-only energy equity PMs, UKCS corporate finance & tax advisers, and energy journalists. Subscriber onboarding captures institutional desk role and primary coverage focus directly. Unverified audience estimates are never published; verified metrics render automatically below once audited.
              </p>
            </div>
            <AudienceMetrics />
          </section>

          <section aria-labelledby="inventory-h">
            <h2 id="inventory-h" className="h2">
              Sponsorship
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-steel-300">
              One placement at {SPONSOR_OFFER.price}, labelled Presented by, on the {SPONSOR_OFFER.placement.toLowerCase()}.
              Booking is on the{" "}
              <Link href="/advertise" className="text-gold-400 underline">
                advertise page
              </Link>
              {booking.kind === "checkout" ? (
                <>
                  {" "}
                  or with the Stripe checkout below.
                </>
              ) : (
                "."
              )}
            </p>
            {booking.kind === "checkout" ? (
              <p className="mt-4">
                <a
                  href={booking.href}
                  className="btn-primary inline-flex"
                  rel="noopener noreferrer"
                >
                  Book £100/month sponsorship now
                </a>
              </p>
            ) : null}
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-steel-300">
              Enquiries:{" "}
              <a href={`mailto:${SITE.contactEmail}`} className="text-gold-400 underline">
                {SITE.contactEmail}
              </a>
              . The Crude Oracle is not authorised or regulated by the FCA. Sponsorship is not financial advice.
            </p>
          </section>

          <section className="prose-dark max-w-3xl" aria-labelledby="contact-h">
            <h2 id="contact-h">Contact</h2>
            <p>
              Press and sponsorship: <a href={MAILTO}>{SITE.contactEmail}</a>.
            </p>
          </section>

          <DisclaimerBlock />
        </div>
      </div>

      {/* Printable One-Page Executive Media Kit */}
      <article className="media-kit-one-page">
        <p style={{ letterSpacing: "0.12em", textTransform: "uppercase", fontSize: "9pt" }}>
          {SITE.name} · Media kit
        </p>
        <p className="media-kit-print-title" style={{ fontSize: "16pt", fontWeight: 700, margin: "8pt 0" }}>
          Media kit
        </p>
        <p>
          Open-access oil, gas, positioning, inventory and UKCS research ({SITE.url}). David John Miller CEng. Not a recommendation.
        </p>

        <h2>Public data</h2>
        <p>
          US EIA WPSR/SPR/STEO (Wednesdays and monthly), CFTC COT across NYMEX contracts (Wednesday and Friday) and ICE Futures Europe COT across Brent, Gasoil and Dubai (weekly), JODI-Oil stocks and demand (monthly), UK NSTA field production and the EPL fiscal calculator, and 25 listed energy issuers. Figures are delayed public data.
        </p>

        <h2>Sponsorship</h2>
        <p>
          One Presented by placement at {SPONSOR_OFFER.price} on the {SPONSOR_OFFER.placement.toLowerCase()}. {SITE.url}/advertise
        </p>

        <h2>Editorial independence</h2>
        <p>
          The placement is labelled Advertisement and the link uses rel=&quot;sponsored&quot;. A sponsor does not preview or change data or research before publication. Contact: {SITE.contactEmail}
        </p>
      </article>
    </>
  );
}
