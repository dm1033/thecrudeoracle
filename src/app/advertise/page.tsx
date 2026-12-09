import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import PageHeader from "@/components/PageHeader";
import { AdvertiseCtaLink, TrackOnMount } from "@/components/analytics-events";
import PlatformCoverageMetrics from "@/components/PlatformCoverageMetrics";
import SlotBooking from "@/components/SlotBooking";
import SponsorEnquiryForm from "@/components/SponsorEnquiryForm";
import SponsorPreviewStudio from "@/components/SponsorPreviewStudio";
import JsonLd from "@/components/JsonLd";
import {
  PRIORITY_SPONSOR_CATEGORIES,
  RATE_PACKAGES,
  sponsorOffersJsonLd,
} from "@/lib/rate-card";
import { SITE } from "@/lib/site";
import { SPONSOR_SLOTS } from "@/lib/sponsor-slots";

export const revalidate = 7200;

export const metadata: Metadata = pageMeta(
  "Institutional B2B Sponsorship",
  "Sponsor The Crude Oracle: instant $100/month self-serve Stripe placements, multi-slot B2B bundles, and Founding Market-Data & Cursor MCP partnerships.",
  "/advertise",
);

const MAILTO = `mailto:${SITE.contactEmail}?subject=${encodeURIComponent("Institutional B2B Sponsorship Enquiry")}`;

export default function AdvertisePage() {
  return (
    <>
      <TrackOnMount name="advertise_view" />
      <JsonLd data={sponsorOffersJsonLd()} />
      <PageHeader
        eyebrow="Institutional B2B Partnerships · Instant Self-Serve Checkout"
        title="Sponsor The Crude Oracle"
        intro="Category-exclusive B2B placements reaching physical & paper crude desks, macro pods, Cursor IDE energy quants, UKCS corporate advisers, and energy journalists — bookable in 60 seconds via Stripe ($100/month, cancel anytime) or custom enterprise mandate."
      />
      <div className="container-site space-y-12 py-10">
        {/* Fast-Track Action Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-lg border border-brass/50 bg-surface-1 px-5 py-4">
          <div className="space-y-1 text-xs text-steel-300">
            <p className="font-mono text-[11px] font-semibold uppercase tracking-wider text-brass">
              100% Automated Self-Serve Booking &amp; Creative Activation
            </p>
            <p>
              1. Preview your brand below · 2. Book your category-exclusive slot via Stripe (<strong className="text-white">$100/month</strong>, cancel anytime) · 3. Submit creative online for immediate deployment.
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link href="/payment/success#onboarding" className="btn-secondary text-xs">
              Already Booked? Upload Creative →
            </Link>
            <Link href="/media-kit" className="btn-secondary text-xs">
              1-Page Media Kit (PDF) →
            </Link>
          </div>
        </div>

        {/* Interactive Brand Preview & Instant Checkout Studio */}
        <SponsorPreviewStudio slots={SPONSOR_SLOTS} packages={RATE_PACKAGES} />

        {/* Live Deterministic Platform Coverage Telemetry */}
        <PlatformCoverageMetrics />

        {/* Live Institutional Placements */}
        <section aria-labelledby="slots-h">
          <h2 id="slots-h" className="h2">
            Live Institutional Placements ({SPONSOR_SLOTS.length} Category-Exclusive Slots)
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-steel-400">
            Every placement below is active in production today with dedicated sponsor containers and strict editorial separation. Book any open slot immediately via Stripe ($100/month, slot ID attached automatically, cancel anytime with zero fee) or bundle multiple placements below.
          </p>
          <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {SPONSOR_SLOTS.map((slot) => (
              <article key={slot.id} id={slot.id} className="card scroll-mt-32 flex flex-col border-brass/40">
                <div className="flex items-center justify-between gap-2">
                  <p className="eyebrow">Sponsored · B2B Placement</p>
                  <span className="font-mono text-xs font-bold text-brass">{slot.price}</span>
                </div>
                <h3 className="mt-2 text-lg font-bold text-white">{slot.name}</h3>
                <p className="mt-2 flex-1 text-xs leading-relaxed text-steel-400">{slot.description}</p>
                <p className="mt-2 font-mono text-[11px] text-steel-500">Surface: {slot.placement}</p>
                <div className="mt-4 border-t border-ink-800 pt-3">
                  <SlotBooking slot={slot} />
                </div>
              </article>
            ))}
          </div>
        </section>

        {/* Founding Partner Packages (incl. Data API Barter & Multi-Slot Bundles) */}
        <section aria-labelledby="packages-h">
          <h2 id="packages-h" className="h2">
            Multi-Slot Bundles &amp; Founding Market-Data Barter Mandates
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-steel-400">
            Need multi-surface exclusivity, quarterly corporate invoicing, or a Founding Market-Data API Barter partnership (licensed exchange curves, physical PRA differentials, or AIS vessel feeds)? Select a mandate below.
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

        {/* Priority Enterprise B2B Categories */}
        <section aria-labelledby="categories-h">
          <h2 id="categories-h" className="h2">
            Priority Enterprise B2B Partner Categories
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-steel-400">
            We partner exclusively with institutional B2B data, AI/quant developer tooling, execution, and advisory firms whose workflows align with professional energy analysts. Retail CFDs, unverified crypto tokens, and tip-sheet promotions are declined.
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

        <div id="enquire" className="scroll-mt-24">
          <SponsorEnquiryForm slots={SPONSOR_SLOTS} source="advertise" />
        </div>

        <div className="prose-dark max-w-3xl">
          <h2>Compliance, Cancellation, FCA Financial Promotions &amp; Editorial Firewall</h2>
          <p>
            Every sponsored placement is explicitly labelled <strong>Sponsored</strong> and{" "}
            <strong>Advertisement</strong>, or &ldquo;Presented by [Partner]&rdquo;, using{" "}
            <code>rel=&quot;sponsored&quot;</code>. Sponsors never preview, edit, or influence data series,
            quantitative models, company dossiers, or research notes before publication—governed by our{" "}
            <Link href="/editorial-policy">Editorial Policy</Link>.
          </p>
          <p>
            Self-serve Stripe sponsorships ($100/month per placement) can be cancelled at any time with zero notice period or fee by emailing{" "}
            <AdvertiseCtaLink href={MAILTO} location="advertise_cancel">
              {SITE.contactEmail}
            </AdvertiseCtaLink>
            ; no further payment is taken and the placement runs through the end of the paid period. Any non-compliant creative declined under our institutional B2B policy is refunded in full.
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
