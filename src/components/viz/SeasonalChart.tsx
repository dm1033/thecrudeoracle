"use client";

import { useRef, useState } from "react";
import EChart from "@/components/charts/EChart";
import ChartExportBar from "@/components/charts/ChartExportBar";
import type { SeasonalBand, SeasonalSeries, SeasonalSuite } from "@/lib/eia-seasonal";
import { THEME } from "@/lib/theme-tokens";

export default function SeasonalChart({ suite }: { suite: SeasonalSuite | null }) {
  const [id, setId] = useState(suite?.series[0]?.id ?? "");
  const [excludeCovid, setExcludeCovid] = useState(true);
  const chartRef = useRef<HTMLDivElement>(null);

  const series = suite?.series.find((item) => item.id === id) ?? suite?.series[0] ?? null;
  if (!suite || !series) {
    return (
      <p className="p-4 text-sm text-ink-secondary">
        The five-year EIA stock band is not loaded. No range is drawn from memory.
      </p>
    );
  }

  const activeBands =
    excludeCovid && Array.isArray(series.bandsExCovid) && series.bandsExCovid.length > 0
      ? series.bandsExCovid
      : series.bands;

  const csvColumns = [
    { key: "isoWeek", label: "ISO Week" },
    { key: "current", label: "Current Year (mb)" },
    { key: "prior", label: "Prior Year (mb)" },
    { key: "mean", label: excludeCovid ? "5y Mean ex-COVID (mb)" : "5y Mean (mb)" },
    { key: "min", label: excludeCovid ? "5y Min ex-COVID (mb)" : "5y Min (mb)" },
    { key: "max", label: excludeCovid ? "5y Max ex-COVID (mb)" : "5y Max (mb)" },
  ];
  const csvRows = activeBands.map((b) => ({
    isoWeek: b.isoWeek,
    current: b.current ?? "",
    prior: b.prior ?? "",
    mean: b.mean ?? "",
    min: b.min ?? "",
    max: b.max ?? "",
  }));

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-hairline px-3 py-2">
        <div className="flex flex-wrap gap-1">
          {suite.series.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setId(item.id)}
              className={`px-2 py-1 font-mono text-xs uppercase tracking-[0.08em] ${
                item.id === series.id ? "bg-brass text-canvas" : "text-ink-secondary hover:text-ink-primary"
              }`}
            >
              {item.name}
            </button>
          ))}
        </div>
        <button
          type="button"
          onClick={() => setExcludeCovid((prev) => !prev)}
          aria-pressed={excludeCovid}
          className={`border px-2 py-1 font-mono text-xs uppercase tracking-[0.08em] ${
            excludeCovid
              ? "border-brass bg-brass/15 text-brass"
              : "border-border-strong text-ink-secondary hover:text-ink-primary"
          }`}
        >
          {excludeCovid ? "Excl. 2020–21 COVID ✓" : "Incl. 2020–21 COVID"}
        </button>
      </div>
      <div ref={chartRef} className="flex flex-1 flex-col">
        <Band series={series} bands={activeBands} excludeCovid={excludeCovid} />
      </div>
      <div className="border-t border-border-hairline px-3 pb-2.5 pt-2">
        <p className="font-mono text-xs uppercase tracking-[0.08em] text-ink-muted">
          EIA weekly · million barrels ·{" "}
          {excludeCovid
            ? "ISO-week band uses up to five prior non-COVID ISO years (2020–2021 excluded)"
            : "ISO-week band uses the five prior ISO years"}{" "}
          · as of {series.asOf}
        </p>
        <ChartExportBar
          title={`${series.name} — EIA seasonal stock band (${excludeCovid ? "ex-2020/21 COVID" : "5-year"})`}
          sourceLine="U.S. Energy Information Administration (WPSR)"
          asOf={series.asOf ?? ""}
          slug={`eia-seasonal-${series.id}`}
          columns={csvColumns}
          rows={csvRows}
          chartContainerRef={chartRef}
        />
      </div>
    </div>
  );
}

function Band({
  series,
  bands,
  excludeCovid,
}: {
  series: SeasonalSeries;
  bands: SeasonalBand[];
  excludeCovid: boolean;
}) {
  const weeks = bands.map((band) => String(band.isoWeek));
  const recent = series.points.slice(-16);
  const meanName = excludeCovid ? "5y mean (ex-COVID)" : "5y mean";
  return (
    <div className="grid min-h-72 flex-1 gap-[1px] bg-border-hairline lg:grid-cols-2">
      <div className="min-h-72 bg-surface-1">
        <EChart
          className="h-full min-h-72 w-full"
          option={{
            backgroundColor: "transparent",
            grid: { left: 48, right: 12, top: 36, bottom: 24 },
            tooltip: { trigger: "axis" },
            legend: { data: [meanName, "Prior year", "Current year"], textStyle: { color: THEME.inkSecondary, fontSize: 12 }, top: 4 },
            xAxis: { type: "category", data: weeks, axisLabel: { color: THEME.inkMuted, fontSize: 12 } },
            yAxis: { type: "value", scale: true, axisLabel: { color: THEME.inkMuted, fontSize: 12 }, splitLine: { lineStyle: { color: THEME.hairline } } },
            series: [
              { type: "line", data: bands.map((band) => band.min), showSymbol: false, lineStyle: { opacity: 0 }, stack: "band", areaStyle: { color: "transparent" }, silent: true },
              { type: "line", data: bands.map((band) => (band.min != null && band.max != null ? band.max - band.min : null)), showSymbol: false, lineStyle: { opacity: 0 }, stack: "band", areaStyle: { color: "rgba(200,155,60,0.18)" }, silent: true },
              { type: "line", name: meanName, data: bands.map((band) => band.mean), showSymbol: false, lineStyle: { color: THEME.inkSecondary, type: "dashed" } },
              { type: "line", name: "Prior year", data: bands.map((band) => band.prior), showSymbol: false, lineStyle: { color: THEME.wti } },
              { type: "line", name: "Current year", data: bands.map((band) => band.current), showSymbol: false, lineStyle: { color: THEME.brent, width: 2 } },
            ],
          }}
        />
      </div>
      <div className="min-h-72 bg-surface-1">
        <EChart
          className="h-full min-h-72 w-full"
          option={{
            backgroundColor: "transparent",
            grid: { left: 48, right: 12, top: 16, bottom: 24 },
            tooltip: { trigger: "axis" },
            xAxis: { type: "category", data: recent.map((point) => point.date), axisLabel: { color: THEME.inkMuted, fontSize: 12 } },
            yAxis: { type: "value", axisLabel: { color: THEME.inkMuted, fontSize: 12 }, splitLine: { lineStyle: { color: THEME.hairline } } },
            series: [
              {
                type: "bar",
                name: "Week on week",
                data: recent.map((point) => ({ value: point.change, itemStyle: { color: (point.change ?? 0) >= 0 ? THEME.bear : THEME.bull } })),
              },
            ],
          }}
        />
      </div>
    </div>
  );
}
