"use client";

import { useRef } from "react";
import EChart from "./EChart";
import ChartExportBar from "./ChartExportBar";
import type { NstaMonthlyPoint } from "@/lib/nsta-ukcs";
import { THEME } from "@/lib/theme-tokens";

export default function NstaProductionChart({
  history,
  asOf,
  sourceName,
}: {
  history: NstaMonthlyPoint[];
  asOf: string;
  sourceName: string;
}) {
  const chartRef = useRef<HTMLDivElement>(null);
  if (!history || history.length < 2) return null;

  const columns = [
    { key: "period", label: "Reporting Month" },
    { key: "liquids_kbd", label: "Total Liquids (kb/d)" },
    { key: "gas_mmscfd", label: "Dry & Associated Gas (MMscf/d)" },
    { key: "total_kboed", label: "Total UKCS Output (kboe/d)" },
    { key: "active_fields", label: "Active Reporting Fields" },
  ];

  const rows = history.map((h) => ({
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
          Latest: {history[history.length - 1]?.total_kboed.toFixed(1)} kboe/d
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
              data: history.map((h) => h.period),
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
                data: history.map((h) => h.liquids_kbd),
                itemStyle: { color: THEME.brent },
              },
              {
                type: "line",
                name: "Total UKCS (kboe/d)",
                data: history.map((h) => h.total_kboed),
                showSymbol: true,
                lineStyle: { color: THEME.brass, width: 2.5 },
                itemStyle: { color: THEME.brass },
              },
              {
                type: "line",
                name: "Gas (MMscf/d, RHS)",
                yAxisIndex: 1,
                data: history.map((h) => h.gas_mmscfd),
                showSymbol: false,
                lineStyle: { color: THEME.bull, width: 1.75, type: "dashed" },
              },
            ],
          }}
        />
      </div>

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
