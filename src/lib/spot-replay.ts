import { HISTORY_RANGES, brentWtiSpread, sliceRange, type HistoryRange, type SpotHistory } from "./historical-series";

export type SpotSpreadPayload = Omit<SpotHistory, "fetchedAt">;
export type View = {
  range: HistoryRange;
  series: "oil" | "gas";
  mode: "price" | "index";
  log: boolean;
  date: string | null;
  end: string | null;
};

function iso(value: string | null): string | null {
  if (!value || !/^\d{4}-\d\d-\d\d$/.test(value)) return null;
  const day = Date.parse(value);
  return Number.isFinite(day) && new Date(day).toISOString().slice(0, 10) === value ? value : null;
}

export function readView(params: URLSearchParams, gas: boolean): View {
  const one = (name: string) => params.getAll(name).length === 1 ? params.get(name) : null;
  return {
    range: HISTORY_RANGES.find(r => r === one("spotRange")) ?? "1Y",
    series: gas && one("spotSeries") === "gas" ? "gas" : "oil",
    mode: one("spotMode") === "index" ? "index" : "price",
    date: iso(one("spotDate")),
    end: iso(one("spotEnd")),
    log: one("spotScale") === "log",
  };
}

export function viewUrl(href: string, view: View, share = false): string {
  const url = new URL(href);
  if (share) {
    url.search = "";
    url.hash = "spot-replay";
  }
  const p = url.searchParams;
  p.set("spotRange", view.range);
  p.set("spotSeries", view.series);
  p.set("spotMode", view.mode);
  p.set("spotScale", view.log ? "log" : "linear");
  if (view.date) p.set("spotDate", view.date);
  else p.delete("spotDate");
  if (view.end) p.set("spotEnd", view.end);
  else p.delete("spotEnd");
  return url.href;
}

const round = (value: number) => Math.round(value * 100) / 100;

export function buildReplay(history: SpotSpreadPayload, view: Omit<View, "date">) {
  const gas = view.series === "gas";
  const first = gas ? history.henryHub : history.brent;
  const second = gas ? [] : history.wti;
  const a = new Map(first.map(p => [p.date, p.value]));
  const b = new Map(second.map(p => [p.date, p.value]));
  const allDates = Array.from(new Set([...first, ...second].map(p => p.date))).sort();
  // Anchor shared links at the last print in the original chart, even after fresh prints arrive.
  const end = view.end && allDates.includes(view.end) ? view.end : allDates.at(-1);
  const matched = gas ? first : brentWtiSpread(first, second);
  const diffs = new Map(matched.map((p, i) => [p.date, i > 0 ? round(p.value - matched[i - 1].value) : null]));
  const points = sliceRange(allDates.filter(date => end && date <= end).map(date => ({ date, value: a.get(date) ?? b.get(date)! })), view.range);
  const rows = points.map(({ date }) => {
    const left = a.get(date) ?? null;
    const right = b.get(date) ?? null;
    const spread = left == null || right == null ? null : round(left - right);
    return { date, left, right, spread, change: diffs.get(date) ?? null };
  });
  const steps = rows.filter(r => gas || r.spread !== null);
  const base = steps[0];
  const indexed = view.mode === "index" && !!base?.left && (gas || !!base.right);
  const plotted = rows.map(row => {
    const index = (value: number | null, start: number | null) =>
      indexed && value !== null && start ? round(value * 100 / start) : value;
    return { ...row, left: index(row.left, base?.left), right: index(row.right, base?.right) };
  });
  const log = view.log && plotted.every(r => (r.left === null || r.left > 0) && (r.right === null || r.right > 0));
  const unit = gas ? "USD/MMBtu" : "USD/bbl";
  const axis = indexed ? "Index 100 on " + base.date : unit;
  const columns = [
    { key: "date", label: "Trade date" },
    { key: "left", label: (gas ? "Henry Hub" : "Brent") + " (" + axis + ")" },
    ...(gas ? [] : [
      { key: "right", label: "WTI (" + axis + ")" },
      { key: "spread", label: "Brent minus WTI (USD/bbl)" },
    ]),
  ] as const;
  const source = gas ? "EIA RNGWHHD" : "EIA RBRTE & RWTC";
  const title = (gas ? "Henry Hub" : "Brent & WTI") + " · " + axis + (log ? " · log scale" : "") + (gas ? "" : " · Spread in USD/bbl");
  return { gas, steps, plotted, unit, axis, columns, indexed, log, title, source, end };
}
export type Replay = ReturnType<typeof buildReplay>;
