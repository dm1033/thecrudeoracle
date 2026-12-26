"use client";

import { useEffect, useRef, useState } from "react";
import EChart from "@/components/charts/EChart";
import ChartExportBar from "@/components/charts/ChartExportBar";
import ChartSummaryTable from "@/components/charts/ChartSummaryTable";
import { summariseSeries } from "@/lib/chart-summary";
import type { SeasonalBand, SeasonalSeries, SeasonalSuite } from "@/lib/eia-seasonal";
import { THEME } from "@/lib/theme-tokens";

export default function SeasonalChart({
  suite,
  latest,
}: {
  suite?: SeasonalSuite | null;
  latest?: { name: string; value: number; date: string; change: number | null } | null;
}) {
  const [loaded, setLoaded] = useState<SeasonalSuite | null>(suite ?? null);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "failed">(
    suite?.series.length ? "ready" : "loading",
  );
  const [id, setId] = useState(suite?.series[0]?.id ?? "");
  const [excludeCovid, setExcludeCovid] = useState(true);
  const chartRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (suite?.series.length) {
      setLoaded(suite);
      setStatus("ready");
      setId((current) => current || suite.series[0]?.id || "");
      return;
    }
    let cancelled = false;
    setStatus("loading");
    fetch("/api/eia-seasonal")
      .then(async (response) => {
        if (!response.ok) throw new Error("seasonal unavailable");
        return (await response.json()) as SeasonalSuite;
      })
      .then((payload) => {
        if (cancelled) return;
        if (!Array.isArray(payload?.series) || !payload.series.length ||
            !payload.series.every((item) => typeof item?.id === "string" && typeof item.name === "string" &&
              Array.isArray(item.points) && item.points.length &&
              item.points.every((p) => typeof p?.date === "string" && Number.isFinite(p.value)) &&
              Array.isArray(item.bands) && item.bands.length &&
              [...item.bands, ...(item.bandsExCovid ?? [])].every((band) => Number.isInteger(band?.isoWeek) &&
                [band.min, band.max, band.mean, band.current, band.prior].every((n) => n === null || Number.isFinite(n))))) {
          setStatus("failed");
          return;
        }
        setLoaded(payload);
        setId(payload.series[0]?.id ?? "");
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("failed");
      });
    return () => {
      cancelled = true;
    };
  }, [suite]);

  const series = loaded?.series.find((item) => item.id === id) ?? loaded?.series[0] ?? null;
  if (status === "loading") {
    return (
      <div className="p-4 text-sm text-ink-secondary">
        {latest ? (
          <p>
            <span className="text-ink-primary">{latest.name}</span> {latest.value.toFixed(1)} million barrels, week ending{" "}
            {latest.date}.
            {latest.change == null
              ? " No week-on-week change is shown."
              : ` Week on week ${latest.change > 0 ? "+" : ""}${latest.change.toFixed(1)}.`}
          </p>
        ) : null}
        <p className="mt-2">Loading the delayed EIA five-year stock band.</p>
      </div>
    );
  }
  if (status === "failed" || !loaded || !series) {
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
  const latestPoint = series.points[series.points.length - 1] ?? null;

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border-hairline px-3 py-2">
        <div className="flex flex-wrap gap-1">
          {loaded.series.map((item) => (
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
        <ChartSummaryTable
          caption={`${series.name} EIA seasonal stock summary`}
          rows={summariseSeries(
            series.points.map((point) => ({ date: point.date, value: point.value })),
            1,
            "mb",
          )}
        />
        {latestPoint ? (
          <p className="mt-2 text-xs text-steel-400">
            Latest {series.name}: {latestPoint.value.toFixed(1)} mb, week ending {latestPoint.date}. The CSV contains the displayed seasonal bands by ISO week.
          </p>
        ) : null}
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
