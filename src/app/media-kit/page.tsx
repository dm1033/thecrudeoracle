import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import AudienceMetrics from "@/components/AudienceMetrics";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import SavePdfButton from "@/components/SavePdfButton";
import SlotBooking from "@/components/SlotBooking";
import SponsorEnquiryForm from "@/components/SponsorEnquiryForm";
import JsonLd from "@/components/JsonLd";
import {
  PRIORITY_SPONSOR_CATEGORIES,
  RATE_PACKAGES,
  sponsorOffersJsonLd,
} from "@/lib/rate-card";
import { SPONSOR_SLOTS } from "@/lib/sponsor-slots";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/lib/site";

export const metadata: Metadata = pageMeta(
  "Media kit & press license",
  "Institutional B2B sponsorship media kit and accredited journalist chart-reproduction license for The Crude Oracle.",
  "/media-kit",
);

const MAILTO = `mailto:${SITE.contactEmail}?subject=${encodeURIComponent("Institutional Media Kit & Partnership Enquiry")}`;

export default function MediaKitPage() {
  return (
    <>
      <div className="media-kit-screen">
        <PageHeader
          eyebrow="Institutional Partnerships & Press"
          title="Media Kit & Chart Reproduction License"
          intro="Platform architecture, official multi-agency publication cadence, accredited media chart licensing, and B2B sponsorship inventory."
        />
        <JsonLd data={sponsorOffersJsonLd()} />
        <div className="container-site space-y-10 py-10">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="max-w-2xl text-sm text-steel-400">
              Use <strong className="text-white">Save one-page PDF</strong> to print a clean executive briefing sheet with our data architecture, live B2B placements, Founding Partner mandates, and press contact details.
            </p>
            <SavePdfButton />
          </div>

          <section className="prose-dark max-w-3xl" aria-labelledby="what-h">
            <h2 id="what-h">Platform Scope & Official Multi-Agency Cadence</h2>
            <p>
              {SITE.name} is an open-access institutional crude oil, natural gas, positioning, and UK Continental Shelf (UKCS) intelligence platform founded by Chartered Engineer{" "}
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
                <strong>Dual CFTC & ICE Futures Europe COT (Fridays):</strong> 52-week disaggregated managed-money and producer/merchant positioning across NYMEX WTI, ICE Brent, ICE Gasoil, RBOB, ULSD, Henry Hub, and ICE Dubai 1st Line.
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
              Institutional B2B Inventory & Founding Mandates
            </h2>
            <p className="mt-2 max-w-3xl text-sm text-steel-400">
              Synchronised with our <Link href="/advertise" className="text-gold-400 underline">/advertise</Link> specification. All six placements are live on the platform today and offered on custom quarterly B2B mandates or Founding Market-Data API Barter terms.
            </p>
            <div className="mt-4 overflow-x-auto rounded-lg border border-ink-700">
              <table className="table-dark min-w-[760px]">
                <caption className="sr-only">Live Institutional B2B Sponsorship Placements</caption>
                <thead>
                  <tr>
                    <th scope="col">Placement</th>
                    <th scope="col">Live Surface</th>
                    <th scope="col">Commercial Basis</th>
                    <th scope="col" className="no-print">Enquire</th>
                  </tr>
                </thead>
                <tbody>
                  {SPONSOR_SLOTS.map((slot) => (
                    <tr key={slot.id} id={slot.id}>
                      <th scope="row" className="font-medium text-steel-200">
                        {slot.name}
                      </th>
                      <td>{slot.placement}</td>
                      <td className="whitespace-nowrap font-mono text-xs text-brass">{slot.price}</td>
                      <td className="no-print">
                        <SlotBooking slot={slot} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-6 grid gap-4 lg:grid-cols-3">
              {RATE_PACKAGES.map((pack) => (
                <article key={pack.name} className="card border-brass/40">
                  <h3 className="text-base font-semibold text-white">{pack.name}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-steel-400">{pack.includes}</p>
                  <p className="mt-4 font-mono text-xs font-semibold uppercase text-gold-400">{pack.price}</p>
                </article>
              ))}
            </div>
          </section>

          <SponsorEnquiryForm slots={SPONSOR_SLOTS} source="media-kit" />

          <section className="prose-dark max-w-3xl" aria-labelledby="contact-h">
            <h2 id="contact-h">Editorial & Commercial Contact</h2>
            <p>
              Institutional partnerships, data-barter proposals, and press inquiries:{" "}
              <a href={MAILTO}>{SITE.contactEmail}</a>.
            </p>
          </section>

          <DisclaimerBlock />
        </div>
      </div>

      {/* Printable One-Page Executive Media Kit */}
      <article className="media-kit-one-page">
        <p style={{ letterSpacing: "0.12em", textTransform: "uppercase", fontSize: "9pt" }}>
          {SITE.name} · Institutional Media Kit & Press License
        </p>
        <h1>Institutional B2B Sponsorship & Data Architecture</h1>
        <p>
          Open-access quantitative oil, gas, positioning, global inventory, and UKCS basin intelligence ({SITE.url}). Founded by David John Miller CEng. Strictly non-recommendation research.
        </p>

        <h2>Live Multi-Agency Coverage</h2>
        <p>
          US EIA WPSR/SPR/STEO (Wednesdays & monthly), Dual CFTC & ICE Futures Europe COT across 7 benchmarks (Fridays), JODI-Oil 11-economy stocks & demand (monthly), UK NSTA PPRS field production & 78% EPL fiscal calculator, and 25 verified listed energy issuers.
        </p>

        <h2>6 Live Category-Exclusive B2B Placements</h2>
        <table>
          <thead>
            <tr>
              <th align="left">Placement</th>
              <th align="left">Surface</th>
              <th align="left">Basis</th>
            </tr>
          </thead>
          <tbody>
            {SPONSOR_SLOTS.map((slot) => (
              <tr key={slot.id}>
                <td>{slot.name}</td>
                <td>{slot.placement}</td>
                <td>{slot.price}</td>
              </tr>
            ))}
          </tbody>
        </table>

        <h2>Founding Partner & API Barter Mandates</h2>
        <ul>
          {RATE_PACKAGES.map((pack) => (
            <li key={pack.name}>
              <strong>{pack.name}</strong> ({pack.price}) — {pack.includes}
            </li>
          ))}
        </ul>

        <h2>Priority Enterprise B2B Verticals</h2>
        <ul>
          {PRIORITY_SPONSOR_CATEGORIES.map((c) => (
            <li key={c.category}>
              <strong>{c.category}:</strong> {c.fit}
            </li>
          ))}
        </ul>

        <h2>Editorial Independence & Contact</h2>
        <p>
          All placements carry Sponsored / Advertisement disclosure and rel=&quot;sponsored&quot;. Partners never preview or influence data or research prior to publication. Contact: {SITE.contactEmail} · {SITE.url}/advertise
        </p>
      </article>
    </>
  );
}
