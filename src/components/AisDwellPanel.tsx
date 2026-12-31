import { loadAisDwell } from "@/lib/ais-dwell";

export default async function AisDwellPanel() {
  const feed = await loadAisDwell();
  return (
    <section aria-labelledby="ais-dwell-h" className="card">
      <h2 id="ais-dwell-h" className="text-base font-semibold text-white">
        Delayed AIS dwell count
      </h2>
      <p className="mt-1 text-xs leading-relaxed text-steel-400">
        Separate from the July 2026 tables. Delayed TankerMap hulls under 1 knot that are marked anchored, moored or drifting. The moving map leaves those hulls out, so it cannot detect floating storage. This count is not cargo grade, draft, a bill of lading, or an STS event.
      </p>
      {feed.status === "unavailable" ? (
        <div className="mt-4 rounded border border-ink-700 bg-ink-900 p-3 text-sm text-steel-300">
          <p className="font-semibold text-white">Data temporarily unavailable</p>
          <p className="mt-1">TankerMap did not answer. No stand-in hulls are counted.</p>
        </div>
      ) : (
        <ul className="mt-4 grid gap-3 sm:grid-cols-2">
          {feed.boxes.map((box) => (
            <li key={box.id} className="rounded border border-ink-700 bg-ink-900 p-3">
              <div className="text-[11px] uppercase tracking-wide text-steel-500">{box.name}</div>
              <div className="num mt-1 text-lg font-semibold text-white">{box.hulls} hulls</div>
              <p className="mt-1 text-[11px] leading-snug text-steel-500">{box.note}</p>
              <p className="mt-1 font-mono text-[10px] text-steel-500">
                Newest observation {box.newestObservation ?? "—"}
              </p>
            </li>
          ))}
        </ul>
      )}
      <p className="mt-3 text-[11px] leading-relaxed text-steel-500">
        {feed.rule} Source:{" "}
        <a href={feed.sourceUrl} className="text-gold-400 underline">
          {feed.source}
        </a>
        . Retrieved {feed.retrievedAt}. The observation time is the AIS time.
      </p>
    </section>
  );
}
