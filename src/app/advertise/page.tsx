import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import PageHeader from "@/components/PageHeader";
import { AdvertiseCtaLink, SponsoredLink, TrackOnMount } from "@/components/analytics-events";
import SponsorEnquiryForm from "@/components/SponsorEnquiryForm";
import JsonLd from "@/components/JsonLd";
import {
  FOUNDING_PILOT_ENDS,
  SPONSOR_OFFER,
  SPONSOR_PAGES,
  formatSponsorDay,
  sponsorBooking,
  sponsorOfferJsonLd,
  sponsorState,
  type SponsorBooking,
  type SponsorState,
} from "@/lib/sponsor-slots";
import { SITE } from "@/lib/site";

export const revalidate = 7200;

export const metadata: Metadata = pageMeta(
  "Advertise and sponsor The Crude Oracle",
  `One Presented by placement at ${SPONSOR_OFFER.price}. Included pages — ${SPONSOR_OFFER.placement}.`,
  "/advertise",
);

const TIERS = [
  {
    name: "Founding partner",
    title: "Founding / Category-Exclusive",
    term: "$2,000/month · founding rate",
    points: [
      "Homepage + core modules, category exclusivity",
      "Newsletter primary placement once the brief launches",
      "Chartbook page presence",
      "Right of first refusal on renewal",
      "Sponsors never preview or influence data or editorial",
    ],
  },
  {
    name: "Module partner ×2",
    title: "Module Partner (two available)",
    term: "$1,000/month each · founding rate",
    points: [
      "One core module each (e.g. EIA Weekly, COT, UKCS)",
      "Weekly recap mention",
      "Clearly labelled Partner placement with UTM link",
      "Monthly readout",
    ],
  },
  {
    name: "Newsletter",
    title: "Newsletter Primary",
    term: "$500/month · from launch",
    points: [
      "Top slot in the weekday brief once sending begins",
      "Newsletter is pre-launch (see verified proof below) — priced as founding upside, not current reach",
      "Clearly labelled Sponsored",
    ],
  },
] as const;

export default function AdvertisePage() {
  const state = sponsorState();
  const booking = sponsorBooking();
  return (
    <>
      <TrackOnMount name="advertise_view" />
      <JsonLd data={sponsorOfferJsonLd()} />
      <PageHeader artwork="platform-dusk-sm"
        eyebrow="Sponsorship"
        title="Advertise"
        intro="Founding sponsorship for a free, auditable oil-data reference. Independence pledge: sponsors never see, preview or influence data or editorial before publication — that independence is the product. Packages below total $4,500/month across all founding inventory."
      />
      <div className="container-site max-w-3xl space-y-10 py-10">
        <section aria-labelledby="tiers-h">
          <h2 id="tiers-h" className="h2">
            Sponsorship tiers
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-steel-300">
            Founding rates, sold directly, one sponsor per category. Ask about a custom tier in the form below, or email {SITE.contactEmail}. The £100/month placement further down is a time-boxed founding pilot ending {FOUNDING_PILOT_ENDS}, not the headline rate.
          </p>
          <div className="mt-5 grid gap-4 lg:grid-cols-3">
            {TIERS.map((tier) => (
              <article key={tier.title} className="card flex flex-col">
                <p className="eyebrow">{tier.name}</p>
                <h3 className="mt-2 text-base font-semibold text-white">{tier.title}</h3>
                <p className="mt-1 font-mono text-xs text-brass">{tier.term}</p>
                <ul className="mt-3 list-disc space-y-1 pl-5 text-sm leading-relaxed text-steel-300">
                  {tier.points.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </article>
            ))}
          </div>
          <p className="mt-4 text-sm leading-relaxed text-steel-300">
            On these tiers, every sponsored placement is labeled Sponsored or Partner so editorial independence stays
            clear. A sponsor does not see or change the data or the writing before publication.
          </p>
        </section>

        <section aria-labelledby="proof-h">
          <h2 id="proof-h" className="h2">Verified audience proof — honest, dated</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-steel-300">
            <li>Website: 743 unique visitors and 901 pageviews, 22 November–22 December 2026 (Vercel Analytics, checked 22 December 2026). Top pages: homepage, crude oil prices, gas/LNG, EIA weekly. Caveat: some traffic (notably a block of single-pageview visits) may be automated, so treat this as an upper bound, not a guarantee.</li>
            <li>Newsletter: pre-launch. 3 active subscribers and no sends yet (Beehiiv, checked 27 December 2026). We will not sell it as current reach; founding sponsors get the upside as the weekday brief starts sending.</li>
            <li>What you are buying at founding stage: category exclusivity and association with a sourced, timestamped, corrections-publishing data reference — not bought reach. Figures will be updated here as they are verified.</li>
          </ul>
        </section>

        <section aria-labelledby="offer-h">
          <h2 id="offer-h" className="h2">
            Founding pilot placement (£100/month, ends {FOUNDING_PILOT_ENDS})
          </h2>
          <p className="mt-3 font-mono text-xl text-brass">{SPONSOR_OFFER.price}</p>
          <p className="mt-3 text-sm leading-relaxed text-steel-300">
            This pilot runs for a calendar month, is time-boxed while founding packages are sold, and ends {FOUNDING_PILOT_ENDS}; it is not the standard rate. You can cancel by emailing {SITE.contactEmail}; the placement continues
            to the end of the month already paid for. The terms of use set that out.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-steel-300">The monthly placement covers these pages.</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-steel-200">
            {SPONSOR_PAGES.map((page) => (
              <li key={page.href}>
                <Link href={page.href} className="text-gold-400 underline">
                  {page.label}
                </Link>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm leading-relaxed text-steel-300">
            Readers can pin the Phone Widget to an iPhone or Android home screen. The advert appears inside
            the page below the sharing and pinning controls. Figures are delayed and dated. Missing values
            show as Unavailable.
          </p>
          <a className="mt-4 inline-block text-sm text-gold-400 underline" href="/Crude-Oracle-Sponsor-Kit.pdf" download>
            Download the sponsor kit (PDF)
          </a>
        </section>

        <section aria-labelledby="book-h" className="card border-brass/40">
          <h2 id="book-h" className="h2">
            Book it
          </h2>
          <PlacementStatus state={state} />
          <div className="mt-5">
            <BookLink booking={booking} />
          </div>
          <BookingNote booking={booking} />
        </section>

        <div id="enquire" className="scroll-mt-24">
          <SponsorEnquiryForm source="advertise" />
        </div>

        <section className="prose-dark" aria-labelledby="firewall-h">
          <h2 id="firewall-h">Label and independence</h2>
          <p>
            The strip is labelled Advertisement. The sponsor link uses <code>rel=&quot;sponsored&quot;</code>. A
            sponsor does not see or change the data or the writing before publication. That split is in the{" "}
            <Link href="/editorial-policy">editorial policy</Link>. The Crude Oracle is not authorised or regulated by
            the UK Financial Conduct Authority (FCA). This is not financial advice.
          </p>
        </section>
      </div>
    </>
  );
}

function PlacementStatus({ state }: { state: SponsorState }) {
  switch (state.status) {
    case "available":
      return <p className="mt-3 text-sm leading-relaxed text-steel-300">This placement is available.</p>;
    case "active":
      return (
        <p className="mt-3 text-sm leading-relaxed text-steel-300">
          Presented by{" "}
          <SponsoredLink href={state.href} className="font-semibold text-white underline">
            {state.name}
          </SponsoredLink>
          {state.tagline ? <> — {state.tagline}</> : null} through {formatSponsorDay(state.endsAt)}.
        </p>
      );
    default: {
      const _exhaustive: never = state;
      return _exhaustive;
    }
  }
}

function BookLink({ booking }: { booking: SponsorBooking }) {
  switch (booking.kind) {
    case "checkout":
      return (
        <AdvertiseCtaLink
          href={booking.href}
          location="advertise_book"
          className="btn-primary"
          rel="noopener noreferrer"
        >
          Book £100/month sponsorship now
        </AdvertiseCtaLink>
      );
    case "contact":
      return (
        <AdvertiseCtaLink href={booking.href} location="advertise_book" className="btn-primary">
          {booking.reason === "booked" ? "Ask about the next month" : "Contact us to book"}
        </AdvertiseCtaLink>
      );
    default: {
      const _exhaustive: never = booking;
      return _exhaustive;
    }
  }
}

function BookingNote({ booking }: { booking: SponsorBooking }) {
  switch (booking.kind) {
    case "checkout":
      return (
        <p className="mt-3 max-w-xl text-xs leading-relaxed text-steel-500">
          Payment is {SPONSOR_OFFER.price} on Stripe. Send the name, link and line in the form as well, so the
          placement can be set for the month you paid.
        </p>
      );
    case "contact":
      return (
        <p className="mt-3 max-w-xl text-xs leading-relaxed text-steel-500">
          {booking.reason === "booked"
            ? "This month is taken. Use the contact page, or the form below, to ask about the next one."
            : `Use the contact page, or the form below. The price is ${SPONSOR_OFFER.price}.`}
        </p>
      );
    default: {
      const _exhaustive: never = booking;
      return _exhaustive;
    }
  }
}
