"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { buildAttributedCsv } from "@/components/charts/ChartExportBar";
import { useSpotHistory } from "@/components/charts/useSpotHistory";
import { HISTORY_RANGES } from "@/lib/historical-series";
import { buildReplay, readView, viewUrl, type SpotSpreadPayload, type View } from "@/lib/spot-replay";
import { downloadText } from "@/lib/artifact-export";
import ReplayPlot, { exportPlot } from "./replay-plot";

export type { SpotSpreadPayload } from "@/lib/spot-replay";

const control = "inline-flex min-h-11 min-w-11 cursor-pointer items-center justify-center rounded px-2 text-xs font-semibold text-ink-secondary hover:bg-surface-2 hover:text-ink-primary aria-pressed:bg-surface-3 aria-pressed:text-brass disabled:cursor-default disabled:opacity-45";
const fmt = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
const humanDate = (iso: string) => fmt.format(new Date(iso));
const signed = (value: number) => (value > 0 ? "+" : "") + value.toFixed(2);

export default function SpotSpreadView({
  data, showHenry = true, deepHistory = false, steoRelease,
}: {
  data: SpotSpreadPayload;
  showHenry?: boolean;
  deepHistory?: boolean;
  steoRelease?: string;
}) {
  // Loaded client-side via next/dynamic. URL reads never force the page into dynamic rendering.
  const [view, setView] = useState(() => readView(new URLSearchParams(window.location.search), showHenry));
  const [message, setMessage] = useState("");
  const [manual, setManual] = useState("");
  const [table, setTable] = useState(false);
  const dragging = useRef(false);
  const { range, series, mode, log, end } = view;
  const longRange = deepHistory && (range === "5Y" || range === "MAX");
  const fetched = useSpotHistory(longRange);
  const history = longRange && fetched.payload ? fetched.payload : data;
  const plot = useMemo(() => buildReplay(history, { range, series, mode, log, end }), [history, range, series, mode, log, end]);
  const { steps, plotted, gas, indexed, columns } = plot;
  const index = steps.findIndex(row => row.date === view.date);
  const current = index === -1 ? steps.length - 1 : index;
  const selected = steps[current];
  const date = selected?.date;
  const release = !gas && plotted.some(point => point.date === steoRelease) ? steoRelease : undefined;

  useEffect(() => {
    const restore = () => {
      setView(readView(new URLSearchParams(location.search), showHenry));
      setMessage("");
      setManual("");
    };
    window.addEventListener("popstate", restore);
    return () => window.removeEventListener("popstate", restore);
  }, [showHenry]);

  function update(partial: Partial<View>, preview = false) {
    const next = { ...view, ...partial };
    const href = viewUrl(location.href, next);
    if (!preview && href !== location.href) window.history.pushState(null, "", href);
    setView(next);
    setManual("");
    setMessage("");
  }

  function finishDrag() {
    if (!dragging.current) return;
    dragging.current = false;
    update({});
  }

  async function copyLink() {
    const href = viewUrl(location.href, { ...view, date: date ?? null, end: plot.end ?? null }, true);
    try {
      await navigator.clipboard.writeText(href);
      setMessage("Link copied");
    } catch {
      setManual(href);
    }
  }

  function exportCsv() {
    const contents = buildAttributedCsv({
      title: plot.title + (date ? " · Selected " + date : ""),
      sourceLine: plot.source + " · delayed spot prices", asOf: plot.end!,
      columns: [...columns], rows: plotted,
    });
    downloadText("eia-" + series + "-" + plot.end + ".csv", contents, "text/csv;charset=utf-8");
  }

  return (
    <div className="min-w-0 bg-surface-1 text-ink-secondary">
      <div className="flex flex-wrap items-center justify-between gap-x-3 border-b border-border-hairline p-2">
        <div className="flex items-center gap-1">
          <button type="button" className={control} aria-pressed={!gas} onClick={() => update({ series: "oil", date: null, end: null })}>Brent &amp; WTI</button>
          {showHenry && <button type="button" className={control} aria-pressed={gas} onClick={() => update({ series: "gas", date: null, end: null })}>Henry Hub</button>}
        </div>
        <div role="group" aria-label="Chart range" className="flex flex-wrap font-mono">
          {HISTORY_RANGES.map(r => (
            <button key={r} type="button" className={control} aria-pressed={r === range} onClick={() => update({ range: r, date: null, end: null })}>{r}</button>
          ))}
        </div>
      </div>
      {longRange && fetched.status !== "ready" && <p className="px-4 py-2 text-xs" role="status">
        {fetched.status === "loading" ? "Loading the longer EIA history…" : "Extended history unavailable. Showing the available dates only."}
      </p>}
      {!plotted.length ? <p className="p-4 text-sm">No {gas ? "Henry Hub" : "Brent or WTI"} observations in this period.</p> : (
        <>
          <div className="flex flex-wrap items-center justify-between gap-x-2 px-3 pt-1">
            <p className="text-xs">{plot.axis} · {plot.log ? "Log" : "Linear"}</p>
            <div className="flex">
              <button type="button" className={control} aria-pressed={mode === "index"} onClick={() => update({ mode: mode === "price" ? "index" : "price" })}>Rebase to 100</button>
              <button type="button" className={control} aria-pressed={log} onClick={() => update({ log: !log })}>Log scale</button>
            </div>
          </div>
          {end && end !== plot.end && <p className="px-3 text-xs">The saved end date is no longer available. Showing the current range.</p>}
          {mode === "index" && !indexed && <p className="px-3 text-xs">No usable non-zero starting observation. Showing spot prices.</p>}
          {log && !plot.log && <p className="px-3 text-xs">Log scale needs positive values. Showing a linear scale.</p>}
          <ReplayPlot plot={plot} date={date} release={release} />
          {release && <p className="px-4 pb-2 text-xs">Dashed vertical line · EIA published its Short-Term Energy Outlook on {humanDate(release)}.</p>}
          <div className="border-y border-border-hairline bg-canvas/60 px-3 py-2">
            {selected ? (
              <>
                <div className="flex flex-wrap items-center justify-between gap-x-2">
                  <div>
                    <p className="font-mono text-xs text-brass">{gas ? "Gas spot" : "Spread replay"} · {plot.unit}</p>
                    <time className="text-sm font-semibold text-ink-primary" dateTime={date}>{humanDate(date)}</time>
                  </div>
                  <div className="flex items-center gap-1">
                    <button type="button" className={control + " border border-border-strong !text-lg"} disabled={current === 0} aria-label="Previous observation" onClick={() => update({ date: steps[current - 1].date })}>←</button>
                    <button type="button" className={control + " border border-border-strong !text-lg"} disabled={current === steps.length - 1} aria-label="Next observation" onClick={() => update({ date: steps[current + 1].date })}>→</button>
                    <button type="button" className={control} disabled={current === steps.length - 1 && !end} onClick={() => update({ date: null, end: null })}>Latest</button>
                  </div>
                </div>
                <input type="range" aria-label={gas ? "Gas trade date" : "Shared trading date"} aria-valuetext={humanDate(date)}
                  min={0} max={steps.length - 1} value={current} disabled={steps.length === 1}
                  className="block h-11 w-full cursor-pointer accent-brass"
                  onPointerDown={e => { dragging.current = true; e.currentTarget.setPointerCapture(e.pointerId); }}
                  onLostPointerCapture={finishDrag} onBlur={finishDrag}
                  onKeyDown={() => { dragging.current = false; }}
                  onChange={event => {
                    update({ date: steps[event.currentTarget.valueAsNumber].date }, dragging.current);
                  }} />
                <dl className="grid grid-cols-2 gap-3 pb-1 text-xs sm:grid-cols-4" aria-live="polite" aria-atomic="true">
                  <div><dt>{gas ? "Henry Hub" : "Brent"}</dt><dd className={"num text-lg " + (gas ? "text-gas" : "text-brent")}>{selected.left?.toFixed(2)}</dd></div>
                  {!gas && <>
                    <div><dt>WTI</dt><dd className="num text-lg text-wti">{selected.right?.toFixed(2)}</dd></div>
                    <div><dt>Brent − WTI</dt><dd className="num text-lg text-ink-primary">{signed(selected.spread!)}</dd></div>
                  </>}
                  <div><dt>{gas ? "Gas" : "Spread"} change</dt><dd className="num text-lg text-ink-primary">{selected.change == null ? "—" : signed(selected.change)}</dd></div>
                </dl>
                <p className="mt-1 text-xs">{selected.change == null ? "No previous observation to compare." : gas ? "Change from the previous gas observation." : "Change from the previous date with both prices."}</p>
                {steps.length === 1 && <p className="text-xs">Only one comparable date in this range.</p>}
                {view.date && index < 0 && <p className="text-xs">Requested date unavailable. Showing the last comparable date.</p>}
              </>
            ) : <p className="py-3 text-sm">No shared trading date in this range. There is no spread to compare.</p>}
          </div>
          <div className="px-3 py-2">
            <p className="py-1 text-xs">{plot.source} · Delayed spots · Trade dates {plotted[0].date} – {plot.end}</p>
            <div className="flex flex-wrap items-center gap-1">
              <button type="button" className={control + " border border-brass/50 !text-brass"} onClick={copyLink}>Share this view</button>
              <button type="button" className={control} onClick={exportCsv}>CSV</button>
              <button type="button" className={control} onClick={() => void exportPlot(plot, date, release).catch(() => setMessage("Image export failed. Try CSV."))}>PNG</button>
              <button type="button" className={control} aria-expanded={table} onClick={() => setTable(!table)}>{table ? "Hide table" : "View table"}</button>
              <span className="text-xs" role="status">{message}</span>
            </div>
            {manual && <input aria-label="Copy chart link manually" readOnly value={manual} className="my-2 min-h-11 w-full bg-canvas p-2 text-sm" onFocus={e => e.currentTarget.select()} />}
            {table && (
              <div className="max-h-72 overflow-auto" tabIndex={0}>
                <table className="w-full text-right text-xs">
                  <caption className="py-2 text-left">{plot.title} · {plot.source} · Missing observations shown as —</caption>
                  <thead className="sticky top-0 bg-surface-2"><tr>{columns.map(c => <th key={c.key} scope="col" className="p-2">{c.label}</th>)}</tr></thead>
                  <tbody className="num">{plotted.map(r => (
                    <tr key={r.date} className={r.date === date ? "bg-surface-3 text-brass" : ""}>
                      <th scope="row" className="whitespace-nowrap p-2 font-normal">{r.date}</th>
                      <td className="p-2">{r.left?.toFixed(2) ?? "—"}</td>
                      {!gas && <><td className="p-2">{r.right?.toFixed(2) ?? "—"}</td><td className="p-2">{r.spread?.toFixed(2) ?? "—"}</td></>}
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
}
