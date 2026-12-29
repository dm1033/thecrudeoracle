import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import AudienceMetrics from "@/components/AudienceMetrics";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import SavePdfButton from "@/components/SavePdfButton";
import { FOUNDING_PILOT_ENDS, SPONSOR_OFFER, sponsorBooking } from "@/lib/sponsor-slots";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { WIDGET_PATH, WIDGET_URL } from "@/lib/widget-meta";

export const metadata: Metadata = pageMeta(
  "Media kit and chart reproduction license",
  `Chart reproduction license and ${SPONSOR_OFFER.price} site sponsorship including the Phone Widget.`,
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
              Use <strong className="text-white">Save one-page PDF</strong> for a summary of the data, chart licence and sponsorship.
            </p>
            <SavePdfButton />
          </div>

          <section className="prose-dark max-w-3xl" aria-labelledby="what-h">
            <h2 id="what-h">Research and public data sources</h2>
            <p>
              {SITE.name} is an open-access crude oil, natural gas, positioning, and UK Continental Shelf (UKCS) research site founded by{" "}
              <Link href="/about">David John Miller CEng</Link>.
            </p>
            <p>
              Publication dates vary by series. Check the source and date on each figure.
            </p>
            <ul>
              <li>
                <strong>US Energy Information Administration (EIA)</strong> publishes Brent, WTI and Henry Hub spot series, weekly petroleum stocks and the monthly Short-Term Energy Outlook (STEO).
              </li>
              <li>
                <strong>CFTC and ICE Futures Europe</strong> publish positioning reports covering contracts including WTI, Brent and gasoil.
              </li>
              <li>
                <strong>JODI-Oil and the UK NSTA</strong> supply oil inventory, demand and UK field production data. The site also offers a UKCS fiscal calculator.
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
              Who the site is designed for
            </h2>
            <div className="prose-dark mt-3 max-w-3xl">
              <p>
                We design the tools for commodity traders, energy analysts, portfolio managers, UKCS advisers and energy journalists. We publish audience figures only when verified: 743 unique visitors / 901 pageviews, 22 Nov–22 Dec 2026 (Vercel Analytics; some traffic may be automated). Newsletter is pre-launch — 3 subscribers, no sends yet (checked 27 Dec 2026) — and is not sold as current reach.
              </p>
            </div>
            <AudienceMetrics />
          </section>

          <section aria-labelledby="inventory-h">
            <h2 id="inventory-h" className="h2">
              Sponsorship
            </h2>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-steel-300">
              Founding packages: Founding / Category-Exclusive $2,000/month, Module Partner $1,000/month (two available), Newsletter Primary $500/month from launch — $4,500/month across all founding inventory, quoted in US dollars. A time-boxed founding pilot placement costs {SPONSOR_OFFER.price} in pounds sterling, runs for a calendar month, and ends {FOUNDING_PILOT_ENDS}. Dollar and pound figures are shown as published; they have not been converted.
              It includes your name, HTTPS link and short tagline across these pages — {SPONSOR_OFFER.placement}.
            </p>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-steel-300">
              Readers can pin the <Link href={WIDGET_PATH} className="text-gold-400 underline">Phone Widget</Link> to
              an iPhone or Android home screen. The advert appears inside the page below the share and pin controls.
              Figures are delayed and dated. Missing values show as Unavailable.
            </p>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-steel-300">
              We label the strip Advertisement and mark the link as sponsored. Sponsors cannot preview or influence
              research, data or publication timing. Sponsorship implies no endorsement.{" "}
              <Link href="/editorial-policy" className="text-gold-400 underline">Editorial policy</Link>
            </p>
            <p className="mt-3 text-sm">
              <a className="text-gold-400 underline" href="/Crude-Oracle-Sponsor-Kit.pdf" download>
                Download the sponsor kit (PDF)
              </a>
            </p>
            <p className="mt-3 max-w-3xl text-sm leading-relaxed text-steel-300">
              Module and briefing tiers are separate.{" "}
              Check availability on the{" "}
              <Link href="/advertise" className="text-gold-400 underline">
                advertise page
              </Link>
              {booking.kind === "checkout" ? (
                <>
                  {" "}
                  or book with the Stripe checkout below.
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
          EIA spot prices, weekly stocks and the monthly outlook, CFTC and ICE positioning, JODI-Oil inventories and UK NSTA production. Public figures are delayed. Some data may be indicative or manually updated. Check dates and primary sources. We withhold figures requiring a licence.
        </p>

        <h2>Chart reproduction licence</h2>
        <p>
          Financial journalists, wire services, sell-side research desks and academic publications may reproduce charts and derived forensic tables royalty-free. Credit The Crude Oracle (thecrudeoracle.com) and the source agency. For digital articles, link to the original tool or {SITE.url}/chartbook. Keep data and timestamps unchanged and imply no trading advice. Full terms at {SITE.url}/media-kit.
        </p>

        <h2>Monthly sponsorship</h2>
        <p>
          Founding packages $500–$2,000/month (see /advertise). Time-boxed founding pilot at {SPONSOR_OFFER.price} (ends {FOUNDING_PILOT_ENDS}) includes a name, HTTPS link and short tagline. Audience proof (verified, dated): 743 visitors / 901 pageviews 22 Nov–22 Dec 2026, some traffic may be automated; newsletter pre-launch, 3 subscribers, no sends yet.
          Included pages — {SPONSOR_OFFER.placement}. Module and briefing tiers are separate.
        </p>
        <p>
          Readers can pin {WIDGET_URL} on iPhone or Android. The advert appears inside the page below
          the sharing and pinning controls. Figures are dated. Missing values show as Unavailable.
          For availability visit {SITE.url}/advertise.
        </p>

        <h2>Editorial independence</h2>
        <p>
          The placement is labelled Advertisement and the link uses rel=&quot;sponsored&quot;. Sponsors cannot preview or influence data, research or publication timing. Sponsorship implies no endorsement.
        </p>
        <p>
          {SITE.name} is not authorised or regulated by the UK Financial Conduct Authority (FCA). For information only. No financial, investment or tax advice. Capital at risk. Contact {SITE.contactEmail}.
        </p>
      </article>
    </>
  );
}
