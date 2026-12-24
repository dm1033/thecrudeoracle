import { fiveYearDeltaLabel, fiveYearPlace, type FiveYearContext } from "@/lib/five-year";

/** Compact versus-average line and a min–max marker. Facts only. */
export default function FiveYearRange({ context }: { context: FiveYearContext }) {
  const place = fiveYearPlace(context);
  return (
    <div className="mt-2">
      <p className="text-xs leading-relaxed text-ink-secondary">{fiveYearDeltaLabel(context)}</p>
      <div
        className="relative mt-1.5 h-2 w-full overflow-hidden rounded-sm bg-surface-3"
        role="img"
        aria-label={`${context.basis}: ${context.current} ${context.unit}, range ${context.min} to ${context.max} ${context.unit}`}
      >
        <div className="absolute inset-y-0 left-0 bg-brass/35" style={{ width: `${place}%` }} />
        <span
          className="absolute top-1/2 h-2.5 w-0.5 -translate-x-1/2 -translate-y-1/2 bg-brass"
          style={{ left: `${place}%` }}
        />
      </div>
      <p className="mt-1 font-mono text-xs text-ink-muted">
        5-year range {context.min.toLocaleString("en-GB")}–{context.max.toLocaleString("en-GB")} {context.unit}
      </p>
    </div>
  );
}
