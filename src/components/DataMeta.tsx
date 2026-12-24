import { formatUpdated } from "@/lib/data";
import FreshnessBadge from "@/components/FreshnessBadge";

const BADGE_STYLES: Record<string, string> = {
  live: "bg-gain/15 text-gain",
  delayed: "bg-risk/15 text-risk",
  manual: "bg-steel-500/15 text-steel-400",
  "API placeholder": "bg-navy-700/60 text-steel-300",
  indicative: "bg-risk/15 text-risk",
};

export function DataTypeBadge({ dataType }: { dataType: string }) {
  const style = BADGE_STYLES[dataType] ?? BADGE_STYLES.manual;
  return (
    <span className={`inline-block rounded px-1.5 py-0.5 text-xs font-semibold uppercase tracking-wide ${style}`}>
      {dataType}
    </span>
  );
}

/**
 * Compact data-health footer: source, data date, last verified, next release
 * and status on one line. Status wording stays in FreshnessBadge so it still
 * flips at view time and is not repeated.
 */
export default function DataMeta({
  source,
  sourceUrl,
  lastUpdated,
  dataType,
  staleAfterHours = 96,
  dataDate,
  nextRelease,
}: {
  source: string;
  sourceUrl?: string;
  lastUpdated: string;
  dataType: string;
  staleAfterHours?: number;
  /** Date/period the figure itself describes, when different from lastUpdated. */
  dataDate?: string;
  /** Plain-English next official release, e.g. "Wednesdays, EIA WPSR". */
  nextRelease?: string;
}) {
  return (
    <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 border-t border-ink-700 pt-2 text-xs text-ink-muted">
      <span>
        Source:{" "}
        {sourceUrl ? (
          <a href={sourceUrl} target="_blank" rel="noopener noreferrer" className="underline decoration-ink-600 underline-offset-2 hover:text-gold-400">
            {source}
          </a>
        ) : (
          source
        )}
      </span>
      {dataDate ? <span>· Data date: {dataDate}</span> : null}
      <span>· Last verified: {formatUpdated(lastUpdated)}</span>
      {nextRelease ? <span>· Next release: {nextRelease}</span> : null}
      {dataType !== "delayed" ? <DataTypeBadge dataType={dataType} /> : null}
      <FreshnessBadge lastUpdated={lastUpdated} staleAfterHours={staleAfterHours} statusLabel />
    </div>
  );
}
