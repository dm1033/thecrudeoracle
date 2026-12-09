import { AdvertiseCtaLink, SponsoredLink } from "@/components/analytics-events";
import JsonLd from "@/components/JsonLd";
import { sponsorSlotOffer } from "@/lib/rate-card";
import { SITE } from "@/lib/site";
import {
  getActiveSponsor,
  sharedSponsorPrice,
  slotCheckout,
  sponsorSlotFromHref,
  type ActiveSponsor,
} from "@/lib/sponsor-slots";

/**
 * Institutional B2B Sponsor slot.
 * - Automatically resolves active booked sponsors from data/sponsor-slots.json (and auto-expires past endsAt).
 * - When open, renders a direct 1-click Stripe checkout button + live brand preview link to /advertise#preview-studio.
 * - When booked, renders the partner attribution with rel="sponsored" and strict editorial firewall disclosure.
 */
export default function PresentedBy({
  sponsor,
  location,
  enquireHref = "/advertise",
  variant = "card",
}: {
  sponsor?: ActiveSponsor | { name: string; href: string; tagline?: string; ctaLabel?: string; badge?: string } | null;
  location: string;
  enquireHref?: string;
  variant?: "card" | "compact";
}) {
  const slot = sponsorSlotFromHref(enquireHref);
  const active = sponsor ?? getActiveSponsor(slot);
  const price = slot?.price ?? sharedSponsorPrice();
  const checkout = slot ? slotCheckout(slot, SITE.contactEmail) : null;
  const previewHref = slot
    ? `/advertise?slot=${encodeURIComponent(slot.id)}#preview-studio`
    : "/advertise#preview-studio";

  if (variant === "compact") {
    return (
      <aside
        aria-label="Sponsored placement"
        className="rounded-lg border border-brass/50 bg-surface-1 px-4 py-3"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-brass">
                Sponsored · Advertisement
              </span>
              {active ? (
                <span className="rounded border border-brass/40 bg-surface-2 px-1.5 py-0.5 font-mono text-[9px] uppercase text-steel-300">
                  {active.badge ?? "Institutional Partner"}
                </span>
              ) : (
                <span className="inline-flex items-center gap-1 rounded border border-brass/40 bg-surface-2 px-1.5 py-0.5 font-mono text-[9px] uppercase text-brass">
                  <span className="h-1.5 w-1.5 rounded-full bg-gain" />
                  1-of-1 Exclusive · Open ({price ?? "$100/month"})
                </span>
              )}
            </div>
            {active ? (
              <p className="mt-1 text-xs text-steel-300">
                Presented by{" "}
                <SponsoredLink href={active.href} className="font-semibold text-white underline hover:text-gold-400">
                  {active.name}
                </SponsoredLink>
                {active.tagline ? ` — ${active.tagline}` : ""}
              </p>
            ) : (
              <p className="mt-1 text-xs text-steel-300">
                <strong className="text-white">{slot?.name ?? "Sponsor this desk"}:</strong>{" "}
                {slot?.description ?? "Category-exclusive B2B brand attribution with instant Stripe booking."}
              </p>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {active ? (
              <SponsoredLink href={active.href} className="btn-secondary px-3 py-1.5 text-xs">
                {active.ctaLabel ?? "Visit Partner ↗"}
              </SponsoredLink>
            ) : (
              <>
                {checkout?.external ? (
                  <a
                    href={checkout.href}
                    target="_blank"
                    rel="sponsored noopener"
                    className="btn-primary px-3 py-1.5 text-xs"
                  >
                    Sponsor this ({price}) →
                  </a>
                ) : (
                  <AdvertiseCtaLink href={enquireHref} location={location} className="btn-primary px-3 py-1.5 text-xs">
                    Sponsor this →
                  </AdvertiseCtaLink>
                )}
                <AdvertiseCtaLink
                  href={previewHref}
                  location={`${location}_preview`}
                  className="btn-secondary px-2.5 py-1.5 font-mono text-[11px]"
                >
                  Preview Live
                </AdvertiseCtaLink>
              </>
            )}
          </div>
        </div>
      </aside>
    );
  }

  return (
    <aside aria-label="Sponsored placement" className="rounded-lg border border-brass/50 bg-surface-1 p-6 sm:p-7">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <p className="eyebrow">Sponsored</p>
          <p className="mt-0.5 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
            Advertisement
          </p>
        </div>
        {active ? (
          <span className="rounded border border-brass/40 bg-surface-2 px-2 py-0.5 font-mono text-[10px] uppercase tracking-[0.08em] text-brass">
            {active.badge ?? "Verified Institutional Partner"}
          </span>
        ) : (
          <span className="inline-flex items-center gap-1.5 rounded border border-brass/40 bg-surface-2 px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-brass">
            <span className="h-1.5 w-1.5 rounded-full bg-gain" />
            1-of-1 Category-Exclusive · Instant Booking Open
          </span>
        )}
      </div>

      {active ? (
        <div className="mt-4 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3.5">
            <div
              aria-hidden
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded border border-brass/50 bg-surface-2 font-mono text-sm font-bold text-brass"
            >
              {active.name.slice(0, 2).toUpperCase()}
            </div>
            <div>
              <p className="text-[11px] font-semibold uppercase tracking-wide text-ink-muted">Presented by</p>
              <SponsoredLink
                href={active.href}
                className="mt-0.5 inline-block font-serif text-2xl text-ink-primary underline hover:text-gold-400"
              >
                {active.name}
              </SponsoredLink>
              {active.tagline ? (
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-secondary">{active.tagline}</p>
              ) : null}
            </div>
          </div>
          <SponsoredLink href={active.href} className="btn-primary shrink-0 text-xs">
            {active.ctaLabel ?? "Visit Partner ↗"}
          </SponsoredLink>
        </div>
      ) : (
        <>
          <div className="mt-4 flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="font-serif text-2xl text-ink-primary sm:text-3xl">
              {slot ? slot.name : "Sponsor this"}
            </h2>
            {price ? (
              <span className="font-mono text-base font-bold text-brass">
                {price} <span className="text-xs font-normal text-ink-muted">· Cancel anytime</span>
              </span>
            ) : null}
          </div>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-ink-secondary">
            {slot
              ? `${slot.description} Appears across ${slot.placement}.`
              : "Category-exclusive institutional B2B brand placement across our open-access energy analytics desk."}
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            {checkout?.external ? (
              <a
                href={checkout.href}
                target="_blank"
                rel="sponsored noopener"
                className="btn-primary text-xs"
              >
                Sponsor this — Book Instantly via Stripe ({price}) →
              </a>
            ) : (
              <AdvertiseCtaLink href={enquireHref} location={location} className="btn-primary text-xs">
                Sponsor this →
              </AdvertiseCtaLink>
            )}
            <AdvertiseCtaLink
              href={previewHref}
              location={`${location}_preview`}
              className="btn-secondary font-mono text-xs"
            >
              Preview Brand Live on This Slot →
            </AdvertiseCtaLink>
            <AdvertiseCtaLink
              href="/media-kit"
              location={`${location}_mediakit`}
              className="font-mono text-xs text-gold-400 underline hover:text-gold-300"
            >
              Media Kit &amp; B2B Bundles
            </AdvertiseCtaLink>
          </div>
        </>
      )}

      <p className="mt-4 max-w-2xl text-xs leading-relaxed text-ink-muted">
        Editorial firewall: A sponsor does not see or change the prices, agency series, or research notes prior to publication. Sponsored content stays labelled and apart from the editorial. Not financial advice.
      </p>
      {slot ? <JsonLd data={{ "@context": "https://schema.org", ...sponsorSlotOffer(slot) }} /> : null}
    </aside>
  );
}
