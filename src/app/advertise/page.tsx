import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import PageHeader from "@/components/PageHeader";
import FAQ from "@/components/FAQ";
import { AdvertiseCtaLink, SponsoredLink, TrackOnMount } from "@/components/analytics-events";
import SponsorEnquiryForm from "@/components/SponsorEnquiryForm";
import SponsorPlacementMock from "@/components/SponsorPlacementMock";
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
    term: "$2,000/month · founding rate · USD",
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
    term: "$1,000/month each · founding rate · USD",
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
    term: "$500/month · from launch · USD",
    points: [
      "Top slot in the weekday brief once sending begins",
      "Newsletter is pre-launch (see verified proof below) — priced as founding upside, not current reach",
      "Clearly labelled Sponsored",
    ],
  },
] as const;

const WHAT_YOU_GET = [
  "Your name, an HTTPS link, and a short tagline under Presented by",
  `The same labelled strip on ${SPONSOR_OFFER.placement}`,
  "A calendar-month run after payment, set once the desk has the name, link and line",
  "A clearly labelled Sponsored strip, with rel=\"sponsored\" on the outbound link",
  "No preview of data or editorial, and no say over publication",
] as const;

const FAQ_ITEMS = [
  {
    q: "What can I book on this page today?",
    a: `The founding pilot at ${SPONSOR_OFFER.price}, through ${FOUNDING_PILOT_ENDS}. That is the only placement with a Stripe checkout on this page. The larger founding packages are quoted separately and booked by enquiry.`,
  },
  {
    q: "What does the founding pilot include?",
    a: `A labelled Sponsored strip with your name, HTTPS link and short tagline on ${SPONSOR_OFFER.placement}. The run is a calendar month. You can cancel by email; the placement continues to the end of the month already paid for.`,
  },
  {
    q: "Who is the site written for?",
    a: "Oil traders, analysts and energy professionals who want delayed public prints with the source and date attached. The audience is specialist and still small. This page does not sell the placement as bought reach.",
  },
  {
    q: "When does the founding pilot end?",
    a: `The £100/month pilot is time-boxed and ends ${FOUNDING_PILOT_ENDS}. It is not the standard rate for the larger packages.`,
  },
  {
    q: "Why are some prices in dollars and the pilot in pounds?",
    a: `The founding packages are published in US dollars ($2,000, $1,000 and $500 per month). The bookable pilot is ${SPONSOR_OFFER.price} in pounds sterling, matching the Stripe checkout. The figures have not been converted.`,
  },
  {
    q: "Do sponsors see or change the data?",
    a: "No. Sponsors never see, preview or influence data or editorial before publication. That split is the product, and it is set out in the editorial policy.",
  },
  {
    q: "How do I ask about a founding package?",
    a: `Use the enquiry form on this page, or email ${SITE.contactEmail}. Say which package you want and the name, link and line you would like shown.`,
  },
] as const;

function firstParam(value: string | string[] | undefined): string | undefined {
  if (Array.isArray(value)) return value[0];
  return value;
}

export default function AdvertisePage({
  searchParams,
}: {
  searchParams?: Record<string, string | string[] | undefined>;
}) {
  const state = sponsorState();
  const booking = sponsorBooking();
  const viewLocation =
    firstParam(searchParams?.utm_content) || firstParam(searchParams?.utm_source) || "advertise";
  return (
    <>
      <TrackOnMount name="advertise_view" location={viewLocation} />
      <JsonLd data={sponsorOfferJsonLd()} />
      <PageHeader artwork="platform-dusk-sm"
        eyebrow="Sponsorship"
        title="Advertise"
        intro={`A labelled placement on a free oil-data desk for oil traders, analysts and energy professionals. The founding pilot is ${SPONSOR_OFFER.price} and ends ${FOUNDING_PILOT_ENDS}. Sponsors never see, preview or influence data or editorial before publication.`}
      />
      <div className="container-site max-w-3xl space-y-10 py-10">
        <section aria-labelledby="offer-h" className="card border-brass/40">
          <p className="eyebrow">Bookable now</p>
          <h2 id="offer-h" className="h2 mt-1">
            Founding pilot placement (£100/month, ends {FOUNDING_PILOT_ENDS})
          </h2>
          <p className="mt-3 font-mono text-xl text-brass">{SPONSOR_OFFER.price}</p>
          <PlacementStatus state={state} />
          <p className="mt-3 text-sm leading-relaxed text-steel-300">
            This pilot runs for a calendar month, is time-boxed while founding packages are sold, and ends {FOUNDING_PILOT_ENDS}; it is not the standard rate. You can cancel by emailing {SITE.contactEmail}; the placement continues
            to the end of the month already paid for. The terms of use set that out.
          </p>
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
            <BookLink booking={booking} />
            <AdvertiseCtaLink href="#enquire" location="advertise_enquire" className="btn-secondary">
              Send an enquiry
            </AdvertiseCtaLink>
          </div>
          <BookingNote booking={booking} />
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

        <section aria-labelledby="gets-h">
          <h2 id="gets-h" className="h2">
            What a sponsor gets
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-steel-300">
            {WHAT_YOU_GET.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        <section aria-labelledby="where-h">
          <h2 id="where-h" className="h2">
            Where the placement appears
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-steel-300">
            One strip per page, below the page content. The sketch uses the same Sponsored label and empty-slot
            wording as the site. It is a layout guide, not a promise of a named sponsor.
          </p>
          <SponsorPlacementMock />
        </section>

        <section aria-labelledby="proof-h">
          <h2 id="proof-h" className="h2">Who the site is for</h2>
          <p className="mt-3 text-sm leading-relaxed text-steel-300">
            The Crude Oracle is written for oil traders, analysts and energy professionals. The tools cover delayed
            public prices, stocks, positioning and UK supply. Audience size is small. Founding sponsors buy a labelled
            association with a sourced, timestamped reference, not a reach package.
          </p>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-steel-300">
            <li>Website: 743 unique visitors and 901 pageviews, 22 November–22 December 2026 (Vercel Analytics, checked 22 December 2026). Top pages: homepage, crude oil prices, gas/LNG, EIA weekly. Caveat: some traffic (notably a block of single-pageview visits) may be automated, so treat this as an upper bound, not a guarantee.</li>
            <li>Newsletter: pre-launch. 3 active subscribers and no sends yet (Beehiiv, checked 27 December 2026). We will not sell it as current reach; founding sponsors get the upside as the weekday brief starts sending.</li>
            <li>What you are buying at founding stage: category exclusivity and association with a sourced, timestamped, corrections-publishing data reference — not bought reach. Figures will be updated here as they are verified.</li>
          </ul>
        </section>

        <section aria-labelledby="tiers-h">
          <h2 id="tiers-h" className="h2">
            Founding packages
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-steel-300">
            These packages are quoted in US dollars, sold directly, one sponsor per category. Ask about a package in the form below, or email {SITE.contactEmail}. The £100/month pilot above is a time-boxed founding placement ending {FOUNDING_PILOT_ENDS}, not the headline rate. Dollar and pound figures are shown as published; they have not been converted.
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
            Packages below total $4,500/month across all founding inventory. On these tiers, every sponsored placement is labeled Sponsored or Partner so editorial independence stays
            clear. A sponsor does not see or change the data or the writing before publication.
          </p>
        </section>

        <FAQ items={[...FAQ_ITEMS]} title="Sponsorship questions" />

        <div id="enquire" className="scroll-mt-24">
          <SponsorEnquiryForm source="advertise" />
        </div>

        <section className="prose-dark" aria-labelledby="firewall-h">
          <h2 id="firewall-h">Label and independence</h2>
          <p>
            The strip is labelled Sponsored. The sponsor link uses <code>rel=&quot;sponsored&quot;</code>. A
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
