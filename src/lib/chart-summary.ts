export interface ChartSummaryRow {
  label: string;
  value: string;
}

export interface NumericPoint {
  date: string;
  value: number;
}

function fmt(value: number, digits: number): string {
  return value.toLocaleString("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

/** Latest print, prior change, and range — enough to cite without dumping every observation. */
export function summariseSeries(points: readonly NumericPoint[], digits = 2, unit = ""): ChartSummaryRow[] {
  if (!points.length) return [];
  const latest = points[points.length - 1];
  const previous = points.length > 1 ? points[points.length - 2] : null;
  const values = points.map((point) => point.value);
  const min = Math.min(...values);
  const max = Math.max(...values);
  const suffix = unit ? ` ${unit}` : "";
  const change =
    previous == null ? "n/a" : `${latest.value - previous.value > 0 ? "+" : ""}${fmt(latest.value - previous.value, digits)}${suffix}`;
  return [
    { label: "Latest print", value: `${latest.date} · ${fmt(latest.value, digits)}${suffix}` },
    { label: "Previous print", value: previous ? `${previous.date} · ${fmt(previous.value, digits)}${suffix}` : "n/a" },
    { label: "Change vs previous", value: change },
    { label: "Range in loaded window", value: `${fmt(min, digits)} – ${fmt(max, digits)}${suffix}` },
    { label: "Observations", value: String(points.length) },
    { label: "Window", value: `${points[0].date} to ${latest.date}` },
  ];
}

export function latestPair(
  points: readonly { date: string; brent: number; wti: number }[],
): { date: string; brent: number; wti: number } | null {
  return points.length ? points[points.length - 1] : null;
}
