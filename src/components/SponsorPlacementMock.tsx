import { SPONSOR_PAGES } from "@/lib/sponsor-slots";

/**
 * Static layout sketch of the labelled strip on the pages the pilot covers.
 * Uses the same Sponsored / Presented by wording as the site chrome.
 * No sponsor name is shown while the slot is empty.
 */
export default function SponsorPlacementMock() {
  return (
    <figure className="mt-5 overflow-hidden border border-border-strong bg-canvas">
      <figcaption className="border-b border-border-hairline px-4 py-2 font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">
        Where the founding pilot appears
      </figcaption>
      <div className="border-b border-border-hairline bg-surface-1 px-4 py-2">
        <p className="font-mono text-[10px] uppercase tracking-[0.12em] text-brass">Delayed official data</p>
        <p className="mt-1 font-sans text-xs font-semibold uppercase tracking-[0.14em] text-ink-primary">Crude Oracle</p>
        <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">
          Desk · Prices · EIA Weekly · Positioning · Phone Widget
        </p>
      </div>
      <div className="space-y-2 px-4 py-4">
        <div className="h-2 w-2/3 bg-surface-2" />
        <div className="h-2 w-full bg-surface-2" />
        <div className="h-2 w-5/6 bg-surface-2" />
        <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
          {["Brent", "WTI", "Spread", "Stocks"].map((label) => (
            <div key={label} className="border border-border-hairline bg-surface-1 px-2 py-2">
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">{label}</p>
              <p className="mt-1 text-xs text-ink-secondary">Dated figure</p>
            </div>
          ))}
        </div>
        <aside aria-label="Example sponsored placement" className="mt-4 border border-border-strong px-4 py-3">
          <p className="font-mono text-[10px] font-semibold uppercase tracking-[0.14em] text-ink-muted">Sponsored</p>
          <p className="mt-1 text-sm leading-relaxed text-ink-secondary">
            This slot is available. Founding sponsors buy a labelled association, not bought reach.{" "}
            <span className="font-semibold text-brass">Sponsor this page</span>
          </p>
        </aside>
      </div>
      <p className="border-t border-border-hairline px-4 py-2 text-xs leading-relaxed text-ink-muted">
        One strip per page, labelled Sponsored. Included pages: {SPONSOR_PAGES.map((page) => page.label).join(", ")}.
        Figures on the site are delayed and dated.
      </p>
    </figure>
  );
}
