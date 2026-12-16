import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import PageHeader from "@/components/PageHeader";
import { AdvertiseCtaLink, SponsoredLink, TrackOnMount } from "@/components/analytics-events";
import SponsorEnquiryForm from "@/components/SponsorEnquiryForm";
import JsonLd from "@/components/JsonLd";
import {
  SPONSOR_OFFER,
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
  "Advertise",
  "One sponsorship on The Crude Oracle: $100 a month, shown as Presented by on the homepage, crude oil prices, EIA weekly stocks, and positioning.",
  "/advertise",
);

const PAGES = [
  { href: "/", label: "Homepage" },
  { href: "/crude-oil-prices", label: "Crude oil prices" },
  { href: "/eia-weekly", label: "EIA weekly stocks" },
  { href: "/tools/positioning", label: "Positioning" },
] as const;

export default function AdvertisePage() {
  const state = sponsorState();
  const booking = sponsorBooking();
  return (
    <>
      <TrackOnMount name="advertise_view" />
      <JsonLd data={sponsorOfferJsonLd()} />
      <PageHeader
        eyebrow="Sponsorship"
        title="Advertise"
        intro="One placement. $100 a month. Your name, link and a short line appear as Presented by. The prices and the notes are written without the sponsor."
      />
      <div className="container-site max-w-3xl space-y-10 py-10">
        <section aria-labelledby="offer-h">
          <h2 id="offer-h" className="h2">
            The placement
          </h2>
          <p className="mt-3 font-mono text-xl text-brass">{SPONSOR_OFFER.price}</p>
          <p className="mt-3 text-sm leading-relaxed text-steel-300">
            It runs for a calendar month. You can cancel by emailing {SITE.contactEmail}; the placement continues
            to the end of the month already paid for. The terms of use set that out.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-steel-300">It is on these pages:</p>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-steel-200">
            {PAGES.map((page) => (
              <li key={page.href}>
                <Link href={page.href} className="text-gold-400 underline">
                  {page.label}
                </Link>
              </li>
            ))}
          </ul>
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
            <Link href="/editorial-policy">editorial policy</Link>. This is not financial advice.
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
          Book this placement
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
