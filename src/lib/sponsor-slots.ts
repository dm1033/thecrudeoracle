import slotsFile from "../../data/sponsor-slots.json";

export interface ActiveSponsor {
  name: string;
  href: string;
  tagline?: string;
  ctaLabel?: string;
  badge?: string;
  startsAt?: string;
  endsAt?: string;
}

export interface SponsorSlot {
  id: string;
  name: string;
  description: string;
  placement: string;
  /** Published figure, already including its unit, such as "$100/month". */
  price: string;
  priceUsd?: number;
  period: string;
  /** Stripe Payment Link. One link is shared by every slot. */
  stripePaymentLink: string;
  available: boolean;
  /** Populated when booked via Stripe webhook, onboarding, or manage-sponsor-slot CLI. */
  activeSponsor?: ActiveSponsor | null;
}

export const SPONSOR_SLOTS: SponsorSlot[] = slotsFile.slots as SponsorSlot[];

const STRIPE_LINK = /^https:\/\/\S+$/;
/** Stripe drops a client_reference_id that is not alphanumeric, a dash or an underscore, or that is longer than 200 characters. */
const CLIENT_REFERENCE_MAX = 200;

export function isActiveSponsorLive(
  sponsor: ActiveSponsor | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!sponsor) return false;
  const name = sponsor.name?.trim() ?? "";
  const href = sponsor.href?.trim() ?? "";
  if (!name || !STRIPE_LINK.test(href)) return false;

  const hasStart = Boolean(sponsor.startsAt?.trim());
  const hasEnd = Boolean(sponsor.endsAt?.trim());
  if (!hasStart && !hasEnd) return true;

  const nowMs = now.getTime();
  if (hasStart) {
    const startMs = Date.parse(sponsor.startsAt!);
    if (!Number.isFinite(startMs) || nowMs < startMs) return false;
  }
  if (hasEnd) {
    const endMs = Date.parse(sponsor.endsAt!);
    if (!Number.isFinite(endMs) || nowMs >= endMs) return false;
  }
  if (hasStart && hasEnd) {
    const startMs = Date.parse(sponsor.startsAt!);
    const endMs = Date.parse(sponsor.endsAt!);
    if (endMs <= startMs) return false;
  }
  return true;
}

export function getActiveSponsor(
  slot: SponsorSlot | null | undefined,
  now: Date = new Date(),
): ActiveSponsor | null {
  const candidate = slot?.activeSponsor;
  if (!candidate) return null;
  return isActiveSponsorLive(candidate, now) ? candidate : null;
}

/**
 * Deterministic slot availability:
 * - False when an activeSponsor is currently live.
 * - True when an activeSponsor has a finite endsAt in the past (auto-reopens checkout automatically on expiry).
 * - Otherwise falls back to slot.available.
 */
export function isSlotAvailable(slot: SponsorSlot, now: Date = new Date()): boolean {
  if (isActiveSponsorLive(slot.activeSponsor, now)) return false;
  if (slot.activeSponsor?.endsAt) {
    const endMs = Date.parse(slot.activeSponsor.endsAt);
    if (Number.isFinite(endMs) && now.getTime() >= endMs) {
      return true;
    }
  }
  return slot.available;
}

/** The price every slot publishes, or null when the file does not agree with itself. */
export function sharedSponsorPrice(): string | null {
  const [first, ...rest] = SPONSOR_SLOTS;
  if (!first) return null;
  const uniform = rest.every((slot) => slot.price === first.price && slot.period === first.period);
  return uniform ? first.price : null;
}

/** Slot named by an advertise-page hash or query, such as `/advertise#price-board`. */
export function sponsorSlotFromHref(href: string): SponsorSlot | undefined {
  const id = href.split("#")[1]?.split(/[?&]/)[0];
  if (!id) return undefined;
  return SPONSOR_SLOTS.find((slot) => slot.id === id);
}

export interface SlotCheckout {
  href: string;
  /** True when the href is a Stripe Payment Link. False when it is the enquiry mailto. */
  external: boolean;
}

/**
 * Slot id in the form a Payment Link will keep.
 * Invalid characters become dashes. An empty result means the parameter must be omitted.
 */
export function slotClientReferenceId(slotId: string): string | null {
  const cleaned = slotId
    .trim()
    .replace(/[^A-Za-z0-9_-]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, CLIENT_REFERENCE_MAX);
  return cleaned.length > 0 ? cleaned : null;
}

/** Append client_reference_id so one shared Payment Link still records which slot was booked. */
function withClientReferenceId(link: string, slotId: string): string {
  const reference = slotClientReferenceId(slotId);
  if (!reference) return link;
  try {
    const url = new URL(link);
    url.searchParams.set("client_reference_id", reference);
    return url.toString();
  } catch {
    return link;
  }
}

/** Payment Link when one is set and the slot is open. Otherwise the sponsorship enquiry address. */
export function slotCheckout(
  slot: SponsorSlot,
  contactEmail: string,
  now: Date = new Date(),
): SlotCheckout {
  const link = slot.stripePaymentLink.trim();
  if (isSlotAvailable(slot, now) && STRIPE_LINK.test(link)) {
    return { href: withClientReferenceId(link, slot.id), external: true };
  }
  const subject = encodeURIComponent(`Sponsorship enquiry: ${slot.name}`);
  return { href: `mailto:${contactEmail}?subject=${subject}`, external: false };
}

/** Buyer-facing reminder. client_reference_id already names the slot on the shared Payment Link. */
export function slotCheckoutNote(slot: Pick<SponsorSlot, "name" | "price">): string {
  return `${slot.name} at ${slot.price} (cancel anytime). The slot ID is attached automatically to Stripe checkout.`;
}

/** After payment: sponsor name, URL and artwork, in a prefilled email fallback. */
export function slotArtworkMailto(slot: SponsorSlot, contactEmail: string): string {
  const subject = encodeURIComponent(`Sponsor artwork and details: ${slot.name}`);
  const body = encodeURIComponent(
    `Slot: ${slot.name} (${slot.id})\nPlacement: ${slot.placement}\n\nSponsor name:\nURL:\nTagline (max 120 chars):\nArtwork notes:\n`,
  );
  return `mailto:${contactEmail}?subject=${subject}&body=${body}`;
}
