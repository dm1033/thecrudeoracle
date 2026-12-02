import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import PageHeader from "@/components/PageHeader";
import { AdvertiseCtaLink, TrackOnMount } from "@/components/analytics-events";
import SlotBooking from "@/components/SlotBooking";
import SponsorEnquiryForm from "@/components/SponsorEnquiryForm";
import JsonLd from "@/components/JsonLd";
import {
  PRIORITY_SPONSOR_CATEGORIES,
  RATE_PACKAGES,
  sponsorOffersJsonLd,
} from "@/lib/rate-card";
import { SITE } from "@/lib/site";
import { SPONSOR_SLOTS } from "@/lib/sponsor-slots";

export const metadata: Metadata = pageMeta(
  "Institutional B2B Sponsorship",
  "Institutional B2B sponsorship and data-barter partnerships on The Crude Oracle: category-exclusive placements across daily crude briefings, EIA Wednesday forensics, CFTC/ICE positioning, and UKCS intelligence.",
  "/advertise",
);

const MAILTO = `mailto:${SITE.contactEmail}?subject=${encodeURIComponent("Institutional B2B Sponsorship Enquiry")}`;

export default function AdvertisePage() {
  return (
    <>
      <TrackOnMount name="advertise_view" />
      <JsonLd data={sponsorOffersJsonLd()} />
      <PageHeader
        eyebrow="Institutional B2B Partnerships"
        title="Sponsor The Crude Oracle"
        intro="Category-exclusive B2B brand placements and Founding Market-Data Barter partnerships reaching physical & paper crude desks, macro pods, UKCS corporate advisers, and energy researchers."
      />
      <div className="container-site space-y-12 py-10">
        <div className="prose-dark max-w-3xl">
          <p>
            Institutional partnership & rate-card enquiries:{" "}
            <AdvertiseCtaLink href={MAILTO} location="advertise_intro">
              {SITE.contactEmail}
            </AdvertiseCtaLink>
            . Every placement listed below is live on the platform today—no unbuilt or speculative inventory is offered. Print our executive one-sheet on the{" "}
            <Link href="/media-kit">Institutional Media Kit</Link>.
          </p>
        </div>

        {/* Priority Enterprise B2B Categories */}
        <section aria-labelledby="categories-h">
          <h2 id="categories-h" className="h2">
            Priority Enterprise B2B Partner Categories
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-steel-400">
            We partner exclusively with institutional B2B data, technology, execution, and advisory firms whose workflows align with professional energy analysts. Retail CFDs, unverified crypto tokens, and tip-sheet promotions are declined.
          </p>
          <div className="mt-4 overflow-x-auto rounded-lg border border-ink-700">
            <table className="table-dark min-w-[720px]">
              <thead>
                <tr>
                  <th scope="col">Enterprise Partner Vertical</th>
                  <th scope="col">Institutional Workflow Alignment</th>
                  <th scope="col">Recommended Placements</th>
                </tr>
              </thead>
              <tbody>
                {PRIORITY_SPONSOR_CATEGORIES.map((row) => (
                  <tr key={row.category}>
                    <th scope="row" className="font-semibold text-white">
                      {row.category}
                    </th>
                    <td className="text-steel-300">{row.fit}</td>
                    <td className="text-gold-400">{row.recommendedPlacements}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* Founding Partner Packages (incl. Data API Barter) */}
        <section aria-labelledby="packages-h">
          <h2 id="packages-h" className="h2">
            Founding Partner & Market-Data Barter Mandates
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-steel-400">
            Structured quarterly and annual multi-touch mandates, including Phase 1 Founding Data Barter for licensed exchange curve, physical PRA, or AIS maritime feed providers.
          </p>
          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            {RATE_PACKAGES.map((pack) => (
              <article key={pack.name} className="card flex flex-col border-brass/40">
                <h3 className="text-base font-semibold text-white">{pack.name}</h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-steel-400">
                  {pack.includes}
                </p>
                <p className="mt-4 font-mono text-xs font-semibold uppercase tracking-wider text-gold-400">
                  {pack.price}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* 6 Live Institutional Placements */}
        <section aria-labelledby="slots-h">
          <h2 id="slots-h" className="h2">
            Live Institutional Placements (6 Category-Exclusive Slots)
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-steel-400">
            All six placements are live in production with dedicated sponsor containers and strict editorial separation. Request our quarterly B2B rate card or propose a custom mandate using the form below.
          </p>
          <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {SPONSOR_SLOTS.map((slot) => (
              <article key={slot.id} id={slot.id} className="card scroll-mt-32 flex flex-col border-brass/40">
                <p className="eyebrow">Sponsored · B2B Placement</p>
                <h3 className="mt-2 text-lg font-bold text-white">{slot.name}</h3>
                <p className="mt-1 font-mono text-xs text-brass">{slot.price}</p>
                <p className="mt-2 flex-1 text-xs leading-relaxed text-steel-400">{slot.description}</p>
                <p className="mt-2 font-mono text-[11px] text-steel-500">Surface: {slot.placement}</p>
                <div className="mt-4">
                  <SlotBooking slot={slot} />
                </div>
              </article>
            ))}
          </div>
        </section>

        <div id="enquire" className="scroll-mt-24">
          <SponsorEnquiryForm slots={SPONSOR_SLOTS} source="advertise" />
        </div>

        <div className="prose-dark max-w-3xl">
          <h2>Compliance, FCA Financial Promotions & Editorial Firewall</h2>
          <p>
            Every sponsored placement is explicitly labelled <strong>Sponsored</strong> and{" "}
            <strong>Advertisement</strong>, or &ldquo;Presented by [Partner]&rdquo;, using{" "}
            <code>rel=&quot;sponsored&quot;</code>. Sponsors never preview, edit, or influence data series,
            quantitative models, company dossiers, or research notes before publication—governed by our{" "}
            <Link href="/editorial-policy">Editorial Policy</Link>.
          </p>
          <p>
            Under UK Financial Services and Markets Act (FSMA) rules, any advertisement constituting a
            financial promotion directed at UK persons must be issued or approved by an FCA-authorised
            firm or qualify under an applicable FPO institutional/investment-professional exemption prior
            to going live.
          </p>
          <p>
            <AdvertiseCtaLink href={MAILTO} location="advertise_footer">
              Contact Institutional Partnerships ({SITE.contactEmail})
            </AdvertiseCtaLink>
          </p>
        </div>
      </div>
    </>
  );
}
