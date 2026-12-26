"use client";

import { useEffect, useRef, useState } from "react";
import EChart from "./EChart";
import ChartExportBar from "./ChartExportBar";
import ChartSummaryTable from "./ChartSummaryTable";
import { summariseSeries } from "@/lib/chart-summary";
import type { NstaMonthlyPoint, NstaUkcsFeed } from "@/lib/nsta-ukcs";
import { THEME } from "@/lib/theme-tokens";

export default function NstaProductionChart({
  history,
  asOf,
  sourceName,
  latestKboed,
}: {
  history?: NstaMonthlyPoint[];
  asOf: string;
  sourceName: string;
  latestKboed?: number | null;
}) {
  const [series, setSeries] = useState<NstaMonthlyPoint[]>(history ?? []);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "failed">(
    history && history.length >= 2 ? "ready" : "loading",
  );
  const chartRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (history && history.length >= 2) {
      setSeries(history);
      setStatus("ready");
      return;
    }
    let cancelled = false;
    setStatus("loading");
    fetch("/data/nsta_ukcs.json")
      .then(async (response) => {
        if (!response.ok) throw new Error("nsta unavailable");
        return (await response.json()) as NstaUkcsFeed;
      })
      .then((feed) => {
        if (cancelled) return;
        const rows = feed.monthly_history;
        if (!Array.isArray(rows) || rows.length < 2 || feed.as_of !== asOf ||
            rows.at(-1)?.period !== asOf || (latestKboed != null && rows.at(-1)?.total_kboed !== latestKboed) ||
            !rows.every((row) => typeof row?.period === "string" &&
              [row.total_kboed, row.gas_mmscfd, row.liquids_kbd, row.active_fields].every(Number.isFinite))) {
          setStatus("failed");
          return;
        }
        setSeries(feed.monthly_history);
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("failed");
      });
    return () => {
      cancelled = true;
    };
  }, [history, asOf, latestKboed]);

  if (status === "loading") {
    return (
      <figure className="card">
        <figcaption className="text-sm font-semibold text-white">UKCS Monthly Hydrocarbon Production Trajectory (kboe/d)</figcaption>
        {latestKboed != null ? (
          <p className="mt-2 font-mono text-sm text-white">
            Latest: {latestKboed.toFixed(1)} kboe/d · {asOf}
          </p>
        ) : null}
        <p className="mt-3 text-sm text-steel-400">Loading official NSTA PPRS monthly history.</p>
      </figure>
    );
  }

  if (status === "failed" || series.length < 2) {
    return <p className="p-4 text-sm text-steel-400">NSTA history matching this report is unavailable.</p>;
  }

  const columns = [
    { key: "period", label: "Reporting Month" },
    { key: "liquids_kbd", label: "Total Liquids (kb/d)" },
    { key: "gas_mmscfd", label: "Dry & Associated Gas (MMscf/d)" },
    { key: "total_kboed", label: "Total UKCS Output (kboe/d)" },
    { key: "active_fields", label: "Active Reporting Fields" },
  ];

  const rows = series.map((h) => ({
    period: h.period,
    liquids_kbd: h.liquids_kbd.toFixed(2),
    gas_mmscfd: h.gas_mmscfd.toFixed(2),
    total_kboed: h.total_kboed.toFixed(2),
    active_fields: h.active_fields,
  }));

  return (
    <figure className="card">
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2 border-b border-border-hairline pb-3">
        <div>
          <span className="text-sm font-semibold text-white">
            UKCS Monthly Hydrocarbon Production Trajectory (kboe/d)
          </span>
          <span className="mt-0.5 block font-mono text-[10px] text-steel-500">
            Official NSTA PPRS monthly field returns · Through {asOf}
          </span>
        </div>
        <span className="font-mono text-xs text-brass">
          Latest: {series[series.length - 1]?.total_kboed.toFixed(1)} kboe/d
        </span>
      </div>

      <div ref={chartRef} aria-hidden className="h-72 w-full">
        <EChart
          option={{
            backgroundColor: "transparent",
            grid: { left: 56, right: 56, top: 30, bottom: 28 },
            tooltip: { trigger: "axis" },
            legend: {
              data: ["Liquids (kb/d)", "Total UKCS (kboe/d)", "Gas (MMscf/d, RHS)"],
              textStyle: { color: THEME.inkSecondary },
              top: 0,
            },
            xAxis: {
              type: "category",
              data: series.map((h) => h.period),
              axisLabel: { color: THEME.inkMuted },
            },
            yAxis: [
              {
                type: "value",
                name: "kboe/d",
                nameTextStyle: { color: THEME.inkMuted },
                axisLabel: { color: THEME.inkMuted },
                splitLine: { lineStyle: { color: THEME.hairline } },
              },
              {
                type: "value",
                name: "MMscf/d",
                nameTextStyle: { color: THEME.inkMuted },
                axisLabel: { color: THEME.inkMuted },
                splitLine: { show: false },
              },
            ],
            series: [
              {
                type: "bar",
                name: "Liquids (kb/d)",
                data: series.map((h) => h.liquids_kbd),
                itemStyle: { color: THEME.brent },
              },
              {
                type: "line",
                name: "Total UKCS (kboe/d)",
                data: series.map((h) => h.total_kboed),
                showSymbol: true,
                lineStyle: { color: THEME.brass, width: 2.5 },
                itemStyle: { color: THEME.brass },
              },
              {
                type: "line",
                name: "Gas (MMscf/d, RHS)",
                yAxisIndex: 1,
                data: series.map((h) => h.gas_mmscfd),
                showSymbol: false,
                lineStyle: { color: THEME.bull, width: 1.75, type: "dashed" },
              },
            ],
          }}
        />
      </div>

      <ChartSummaryTable
        caption="UKCS monthly hydrocarbon production summary"
        rows={summariseSeries(
          series.map((point) => ({ date: point.period, value: point.total_kboed })),
          1,
          "kboe/d",
        )}
      />

      <ChartExportBar
        title="UKCS Monthly Hydrocarbon Production Trajectory (kboe/d)"
        sourceLine={sourceName}
        asOf={asOf}
        slug="nsta-ukcs-monthly-production"
        columns={columns}
        rows={rows}
        chartContainerRef={chartRef}
      />
    </figure>
  );
}
