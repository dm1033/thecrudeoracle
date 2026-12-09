import Link from "next/link";
import { AdvertiseCtaLink } from "@/components/analytics-events";
import {
  isSlotAvailable,
  slotArtworkMailto,
  slotCheckout,
  slotCheckoutNote,
  type SponsorSlot,
} from "@/lib/sponsor-slots";
import { SITE } from "@/lib/site";

/** Book control for one inventory row. Instant Stripe checkout when open, plus 1-click creative onboarding portal. */
export default function SlotBooking({ slot }: { slot: SponsorSlot }) {
  const open = isSlotAvailable(slot);
  const checkout = slotCheckout(slot, SITE.contactEmail);
  const artworkMail = slotArtworkMailto(slot, SITE.contactEmail);
  const onboardingUrl = `/payment/success?slot=${encodeURIComponent(slot.id)}#onboarding`;
  const noteId = `book-note-${slot.id}`;

  return (
    <div className="flex flex-col items-start gap-2">
      {open ? (
        checkout.external ? (
          <>
            <a
              href={checkout.href}
              className="btn-primary px-3 py-2 text-xs"
              rel="sponsored noopener"
              target="_blank"
              aria-describedby={noteId}
            >
              Book via Stripe ({slot.price}) →
            </a>
            <p id={noteId} className="max-w-[19rem] text-[11px] leading-snug text-steel-500">
              {slotCheckoutNote(slot)}
            </p>
          </>
        ) : (
          <AdvertiseCtaLink href={checkout.href} location={`book_${slot.id}`} className="btn-primary px-3 py-2 text-xs">
            Sponsor this
          </AdvertiseCtaLink>
        )
      ) : (
        <span className="rounded bg-brass/15 px-2 py-1 font-mono text-[10px] font-semibold uppercase tracking-[0.08em] text-brass">
          Booked · Join Waitlist
        </span>
      )}
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
        <Link
          href={onboardingUrl}
          className="font-semibold text-gold-400 underline decoration-gold-600/50 underline-offset-2 hover:text-gold-300"
        >
          Submit creative online
        </Link>
        <span className="text-steel-600">·</span>
        <a
          href={artworkMail}
          className="text-steel-400 underline decoration-ink-600 underline-offset-2 hover:text-steel-200"
        >
          Email artwork
        </a>
      </div>
    </div>
  );
}
