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
 * Compact data-health footer: source, period covered, next official release
 * and whether the stored print is the latest official one. Delayed is used
 * only when a scheduled release has been missed beyond its buffer, or when
 * a card has no release-calendar kind and the hours window has passed.
 */
export default function DataMeta({
  source,
  sourceUrl,
  lastUpdated,
  dataType,
  staleAfterHours = 96,
  dataDate,
  nextRelease,
  latestOfficial,
  missedRelease,
}: {
  source: string;
  sourceUrl?: string;
  lastUpdated: string;
  dataType: string;
  staleAfterHours?: number;
  /** Date/period the figure itself describes, when different from lastUpdated. */
  dataDate?: string;
  /** Plain-English next official release, e.g. "Wed 30 Dec 2026, 15:30 UK". */
  nextRelease?: string;
  latestOfficial?: boolean;
  missedRelease?: boolean;
}) {
  const computed = latestOfficial != null || missedRelease != null;
  const verifiedDate = lastUpdated.slice(0, 10);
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
      {dataDate ? <span>· {dataDate.startsWith("Week ending") || dataDate.startsWith("Report date") ? dataDate : `Data date: ${dataDate}`}</span> : null}
      {computed ? null : <span>· Last verified: {formatUpdated(lastUpdated)}</span>}
      {nextRelease ? <span>· Next: {nextRelease}</span> : null}
      {dataType !== "delayed" ? <DataTypeBadge dataType={dataType} /> : null}
      {computed ? (
        missedRelease ? (
          <span>
            Status:{" "}
            <span
              className="inline-block rounded bg-amber-500/15 px-1.5 py-0.5 text-xs font-bold uppercase tracking-wide text-amber-300"
              title={`A scheduled official release has been missed beyond its normal buffer. Last stored print ${verifiedDate}.`}
            >
              Delayed — last verified {verifiedDate}
            </span>
          </span>
        ) : (
          <span>Status: Latest official print</span>
        )
      ) : (
        <FreshnessBadge lastUpdated={lastUpdated} staleAfterHours={staleAfterHours} statusLabel />
      )}
    </div>
  );
}
