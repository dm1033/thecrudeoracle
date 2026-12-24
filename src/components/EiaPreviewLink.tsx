import Link from "next/link";

export const EIA_PREVIEW_PATH = "/eia-preview/2026-12-23";

/** Weekly EIA preview/recap loop. Copy stays factual and does not invent a print. */
export default function EiaPreviewLink({ location }: { location: string }) {
  return (
    <aside
      aria-label="EIA weekly preview"
      data-eia-preview-location={location}
      className="rounded-lg border border-gold-600/40 bg-navy-900/30 p-4 text-sm leading-relaxed text-steel-300"
    >
      <p className="eyebrow">EIA weekly · 23 December 2026</p>
      <p className="mt-2">
        Pre-release reconciliation for the Weekly Petroleum Status Report due 23 December 2026, covering the week
        ending 18 December. After the official print, use the same page as the recap against the preview figures.
      </p>
      <p className="mt-3">
        <Link href={EIA_PREVIEW_PATH} className="font-semibold text-gold-400 hover:text-gold-300">
          Open the 23 Dec EIA preview and recap →
        </Link>
      </p>
    </aside>
  );
}
