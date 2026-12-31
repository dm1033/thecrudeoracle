import { AdvertiseCtaLink, SponsoredLink } from "@/components/analytics-events";
import { sponsorAdvertiseHref, sponsorState, type SponsorState } from "@/lib/sponsor-slots";

/**
 * One advertisement strip. A booked window shows the sponsor.
 * An open window links to the advertise page. It is not a second sales page.
 */
export default function PresentedBy({ location }: { location: string }) {
  const state = sponsorState();
  return (
    <aside aria-label="Sponsored placement" className="border border-border-strong px-4 py-3">
      <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">Sponsored</p>
      <PresentedLine state={state} location={location} />
    </aside>
  );
}

function PresentedLine({ state, location }: { state: SponsorState; location: string }) {
  switch (state.status) {
    case "active":
      return (
        <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
          Presented by{" "}
          <SponsoredLink href={state.href} className="font-semibold text-ink-primary underline">
            {state.name}
          </SponsoredLink>
          {state.tagline ? <span className="text-ink-muted"> — {state.tagline}</span> : null}
        </p>
      );
    case "available":
      return (
        <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
          This slot is available. Founding sponsors buy a labelled association, not bought reach.{" "}
          <AdvertiseCtaLink
            href={sponsorAdvertiseHref(location)}
            location={location}
            className="font-semibold text-brass underline"
          >
            Sponsor this page
          </AdvertiseCtaLink>
        </p>
      );
    default: {
      const _exhaustive: never = state;
      return _exhaustive;
    }
  }
}
