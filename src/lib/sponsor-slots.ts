import slotsFile from "../../data/sponsor-slots.json";
import { SITE } from "@/lib/site";
import { WIDGET_PATH } from "@/lib/widget-meta";

export const SPONSOR_PAGES = [
  { href: "/", label: "Homepage" },
  { href: "/crude-oil-prices", label: "Crude oil prices" },
  { href: "/eia-weekly", label: "EIA weekly stocks" },
  { href: "/tools/positioning", label: "Positioning" },
  { href: WIDGET_PATH, label: "Phone Widget" },
  { href: "/subscribe", label: "Newsletter" },
  { href: "/chartbook", label: "Chartbook" },
  { href: "/gas-lng", label: "Gas and LNG" },
  { href: "/north-sea", label: "North Sea" },
  { href: "/daily", label: "Daily note" },
] as const;

const pageLabels = SPONSOR_PAGES.map(({ label }) => label);
const placement = new Intl.ListFormat("en-GB", { type: "conjunction" }).format(pageLabels);

/**
 * One price. Every place is $500/month in US dollars.
 * `data/sponsor-slots.json` holds only the current booking.
 * A booking is shown when name, https link, startsAt and endsAt are all set
 * and today (UTC) falls inside that window. endsAt is the last day shown.
 * The next UTC day the slot is available again, with no webhook.
 * The retired £100 Payment Link is not offered: it does not match this price.
 */
export const SPONSOR_OFFER = {
  id: "site-sponsor",
  name: "Site sponsorship",
  description: "Sponsor name, link and a short tagline, labelled Sponsored.",
  placement,
  price: "$500/month",
  priceAmount: 500,
  priceCurrency: "USD",
  period: "month",
} as const;

/** Retired £100/month Payment Link. Do not offer it as the $500 place. */
export const LEGACY_GBP_STRIPE_SPONSOR_URL = "https://buy.stripe.com/aFa3cw3vb0LY2lfaFOgYU0b";

export const SPONSOR_SLOTS = [SPONSOR_OFFER];

export const SPONSOR_CONTACT_PATH = "/contact" as const;

/**
 * Internal advertise URL with UTM tags so Vercel Analytics can attribute
 * which placement sent the visit. Does not change the Stripe Payment Link.
 */
export function sponsorAdvertiseHref(location: string): string {
  const params = new URLSearchParams({
    utm_source: "thecrudeoracle",
    utm_medium: "sponsor_slot",
    utm_campaign: "place_500",
    utm_content: location.trim() || "site",
  });
  return `/advertise?${params.toString()}`;
}

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;
const NAME_MAX = 80;
const TAGLINE_MAX = 140;

export interface SponsorCreative {
  name: string;
  href: string;
  tagline: string;
  startsAt: string;
  endsAt: string;
}

export type SponsorState =
  | { status: "available" }
  | { status: "active"; name: string; href: string; tagline: string; endsAt: string };

export type SponsorBooking =
  | { kind: "checkout"; href: string }
  | { kind: "contact"; href: typeof SPONSOR_CONTACT_PATH; reason: "unset" | "booked" };

export interface SponsorSlot {
  id: string;
  name: string;
  description: string;
  placement: string;
  price: string;
}

/** UTC midnight for a real calendar day, or null when the text is not one. */
export function utcDayStart(value: string): number | null {
  const match = ISO_DAY.exec(value.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const ms = Date.UTC(year, month - 1, day);
  const date = new Date(ms);
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) {
    return null;
  }
  return ms;
}

export function formatSponsorDay(day: string): string {
  const ms = utcDayStart(day);
  if (ms == null) return day.trim();
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(ms));
}

function httpsUrl(value: string): string | null {
  const trimmed = value.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== "https:") return null;
    if (url.username || url.password) return null;
    return url.toString();
  } catch {
    return null;
  }
}

function withClientReference(link: string, slotId: string): string {
  const url = new URL(link);
  url.searchParams.set("client_reference_id", slotId);
  return url.toString();
}

function publishedCreative(): SponsorCreative | null {
  const sponsor = (slotsFile as { sponsor?: unknown }).sponsor;
  if (!sponsor || typeof sponsor !== "object") return null;
  const record = sponsor as Record<string, unknown>;
  return {
    name: typeof record.name === "string" ? record.name : "",
    href: typeof record.href === "string" ? record.href : "",
    tagline: typeof record.tagline === "string" ? record.tagline : "",
    startsAt: typeof record.startsAt === "string" ? record.startsAt : "",
    endsAt: typeof record.endsAt === "string" ? record.endsAt : "",
  };
}

export function sponsorState(now: Date = new Date(), creative: SponsorCreative | null = publishedCreative()): SponsorState {
  if (!creative) return { status: "available" };
  const name = creative.name.trim().slice(0, NAME_MAX);
  const href = httpsUrl(creative.href);
  const start = utcDayStart(creative.startsAt);
  const end = utcDayStart(creative.endsAt);
  if (!name || !href || start == null || end == null) return { status: "available" };
  const endExclusive = end + DAY_MS;
  if (endExclusive <= start) return { status: "available" };
  const nowMs = now.getTime();
  if (nowMs < start || nowMs >= endExclusive) return { status: "available" };
  const tagline = creative.tagline.trim().replace(/\s+/g, " ").slice(0, TAGLINE_MAX);
  return { status: "active", name, href, tagline, endsAt: creative.endsAt.trim() };
}

/**
 * Checkout only when an https Payment Link is set in the environment and it
 * is not the retired £100 link. Otherwise the place is booked by enquiry.
 */
export function sponsorCheckoutUrl(
  env: Record<string, string | undefined> = process.env,
): string {
  const preferred = env.NEXT_PUBLIC_STRIPE_SPONSOR_URL?.trim();
  const legacy = env.NEXT_PUBLIC_SPONSOR_CHECKOUT_URL?.trim();
  const chosen = preferred || legacy || "";
  if (!chosen || chosen === LEGACY_GBP_STRIPE_SPONSOR_URL) return "";
  return chosen;
}

/**
 * An https Payment Link from the environment, when it is not the retired £100
 * link. A blank or non-https override uses the contact page. A booked window
 * does not open checkout.
 */
export function sponsorBooking(
  now: Date = new Date(),
  checkoutRaw: string | null | undefined = sponsorCheckoutUrl(),
  creative: SponsorCreative | null = publishedCreative(),
): SponsorBooking {
  const state = sponsorState(now, creative);
  switch (state.status) {
    case "active":
      return { kind: "contact", href: SPONSOR_CONTACT_PATH, reason: "booked" };
    case "available": {
      const checkout = httpsUrl(checkoutRaw ?? "");
      if (!checkout) return { kind: "contact", href: SPONSOR_CONTACT_PATH, reason: "unset" };
      return { kind: "checkout", href: withClientReference(checkout, SPONSOR_OFFER.id) };
    }
    default: {
      const _exhaustive: never = state;
      return _exhaustive;
    }
  }
}

export function sponsorOfferJsonLd(now: Date = new Date(), creative: SponsorCreative | null = publishedCreative()) {
  const state = sponsorState(now, creative);
  const availability =
    state.status === "available" ? "https://schema.org/InStock" : "https://schema.org/OutOfStock";
  return {
    "@context": "https://schema.org",
    "@type": "Offer",
    name: `${SITE.name} sponsorship`,
    description: `${SPONSOR_OFFER.description} Shown on ${SPONSOR_OFFER.placement}.`,
    url: `${SITE.url}/advertise`,
    price: SPONSOR_OFFER.priceAmount.toFixed(2),
    priceCurrency: SPONSOR_OFFER.priceCurrency,
    availability,
    seller: { "@type": "Organization", name: SITE.name, url: SITE.url },
  };
}
