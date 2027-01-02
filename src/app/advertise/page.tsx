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
import SectorCrests from "@/components/SectorCrests";

export const revalidate = 7200;

export const metadata: Metadata = pageMeta(
  "Advertise and sponsor The Crude Oracle",
  `Every place is ${SPONSOR_OFFER.price}. Places — ${SPONSOR_OFFER.placement}.`,
  "/advertise",
);

const PLACE_TOTAL = SPONSOR_PAGES.length * SPONSOR_OFFER.priceAmount;

const WHAT_YOU_GET = [
  "Your name, an HTTPS link, and a short tagline under Presented by",
  `A labelled strip on the place you book. The places are ${SPONSOR_OFFER.placement}`,
  "A calendar-month run after the desk has the name, link and line",
  "A clearly labelled Sponsored strip, with rel=\"sponsored\" on the outbound link",
  "No preview of data or editorial, and no say over publication",
] as const;

const FAQ_ITEMS = [
  {
    q: "What can I book on this page today?",
    a: `Any one place at ${SPONSOR_OFFER.price}. Every place is the same price. Booking is by enquiry on this page. There is no card checkout until a payment link is set for this price.`,
  },
  {
    q: "What does a place include?",
    a: `A labelled Sponsored strip with your name, HTTPS link and short tagline on the place you book. The places are ${SPONSOR_OFFER.placement}. The run is a calendar month. You can cancel by email; the placement continues to the end of the month already paid for.`,
  },
  {
    q: "Who is the site written for?",
    a: "Oil traders, analysts and energy professionals who want delayed public prints with the source and date attached. The audience is specialist and still small. This page does not sell the placement as bought reach.",
  },
  {
    q: "Is there more than one price?",
    a: `No. Every place is ${SPONSOR_OFFER.price}, quoted in US dollars. ${SPONSOR_PAGES.length} places is $${PLACE_TOTAL.toLocaleString("en-US")} a month if every place is taken.`,
  },
  {
    q: "Do sponsors see or change the data?",
    a: "No. Sponsors never see, preview or influence data or editorial before publication. That split is the product, and it is set out in the editorial policy.",
  },
  {
    q: "How do I book a place?",
    a: `Use the enquiry form on this page, or email ${SITE.contactEmail}. Say which place you want and the name, link and line you would like shown.`,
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
        intro={`A labelled place on a free oil-data desk for oil traders, analysts and energy professionals. Every place is ${SPONSOR_OFFER.price}, quoted in US dollars. Sponsors never see, preview or influence data or editorial before publication.`}
      />
      <div className="container-site max-w-3xl space-y-10 py-10">
        <section aria-labelledby="offer-h" className="card border-brass/40">
          <p className="eyebrow">Bookable now</p>
          <h2 id="offer-h" className="h2 mt-1">
            Every place is {SPONSOR_OFFER.price}
          </h2>
          <p className="mt-3 font-mono text-xl text-brass">{SPONSOR_OFFER.price}</p>
          <PlacementStatus state={state} />
          <p className="mt-3 text-sm leading-relaxed text-steel-300">
            One price, quoted in US dollars. A place runs for a calendar month. You can cancel by emailing {SITE.contactEmail}; the placement continues
            to the end of the month already paid for. The terms of use set that out. {SPONSOR_PAGES.length} places is $
            {PLACE_TOTAL.toLocaleString("en-US")} a month if every place is taken.
          </p>
          <SectorCrests className="mt-5" />
          <div className="mt-5 flex flex-col gap-3 sm:flex-row sm:items-center">
            <BookLink booking={booking} />
            <AdvertiseCtaLink href="#enquire" location="advertise_enquire" className="btn-secondary">
              Send an enquiry
            </AdvertiseCtaLink>
          </div>
          <BookingNote booking={booking} />
          <p className="mt-4 text-sm leading-relaxed text-steel-300">Each of these places is {SPONSOR_OFFER.price}.</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-steel-200">
            {SPONSOR_PAGES.map((page) => (
              <li key={page.href}>
                <Link href={page.href} className="text-gold-400 underline">
                  {page.label}
                </Link>
                <span className="text-steel-400"> — {SPONSOR_OFFER.price}</span>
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
            public prices, stocks, positioning and UK supply. Audience size is small. A sponsor buys a labelled
            association with a sourced, timestamped reference, not a reach package.
          </p>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-steel-300">
            <li>Website: 743 unique visitors and 901 pageviews, 22 November–22 December 2026 (Vercel Analytics, checked 22 December 2026). Top pages: homepage, crude oil prices, gas/LNG, EIA weekly. Caveat: some traffic (notably a block of single-pageview visits) may be automated, so treat this as an upper bound, not a guarantee.</li>
            <li>Newsletter: pre-launch. 3 active subscribers and no sends yet (Beehiiv, checked 27 December 2026). We will not sell it as current reach.</li>
            <li>What you are buying: a labelled association with a sourced, timestamped, corrections-publishing data reference — not bought reach. Figures will be updated here as they are verified.</li>
          </ul>
        </section>

        <section aria-labelledby="tiers-h">
          <h2 id="tiers-h" className="h2">
            One price
          </h2>
          <p className="mt-3 text-sm leading-relaxed text-steel-300">
            These places are quoted in US dollars, one sponsor per place, each at {SPONSOR_OFFER.price}. Ask about a place in the form below, or email {SITE.contactEmail}. There is no second rate.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-steel-300">
            {SPONSOR_PAGES.length} places at {SPONSOR_OFFER.price} is ${PLACE_TOTAL.toLocaleString("en-US")} a month if every place is taken. On every place, the strip is labelled Sponsored so editorial independence stays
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
          Book $500/month sponsorship now
        </AdvertiseCtaLink>
      );
    case "contact":
      if (booking.reason === "unset") {
        return (
          <AdvertiseCtaLink href="#enquire" location="advertise_book" className="btn-primary">
            Book $500/month sponsorship now
          </AdvertiseCtaLink>
        );
      }
      return (
        <AdvertiseCtaLink href={booking.href} location="advertise_book" className="btn-primary">
          Ask about the next month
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
          Payment is {SPONSOR_OFFER.price} on the payment link. Send the name, link and line in the form as well, so the
          placement can be set for the month you paid.
        </p>
      );
    case "contact":
      return (
        <p className="mt-3 max-w-xl text-xs leading-relaxed text-steel-500">
          {booking.reason === "booked"
            ? "This month is taken. Use the contact page, or the form below, to ask about the next one."
            : `Use the form below. The price is ${SPONSOR_OFFER.price}.`}
        </p>
      );
    default: {
      const _exhaustive: never = booking;
      return _exhaustive;
    }
  }
}
