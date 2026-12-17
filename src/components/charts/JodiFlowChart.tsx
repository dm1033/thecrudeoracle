"use client";

import { useRef } from "react";
import type { EChartsCoreOption } from "echarts/core";
import EChart from "./EChart";
import ChartDataTable from "./ChartDataTable";
import ChartExportBar from "./ChartExportBar";
import { THEME } from "@/lib/theme-tokens";

export interface JodiFlowRow {
  country: string;
  production: number | null;
  intake: number | null;
  stockChange: number | null;
}

export default function JodiFlowChart({
  rows,
  asOf,
  source,
}: {
  rows: JodiFlowRow[];
  asOf: string;
  source: string;
}) {
  const chartRef = useRef<HTMLDivElement>(null);
  const categories = rows.map((row) => row.country);
  const columns = [
    { key: "country", label: "Economy" },
    { key: "production", label: "Crude production (mb/d)" },
    { key: "intake", label: "Refinery intake (mb/d)" },
    { key: "stockChange", label: "Crude stock change (mb)" },
  ];
  const tableRows = rows.map((row) => ({
    country: row.country,
    production: row.production ?? "",
    intake: row.intake ?? "",
    stockChange: row.stockChange ?? "",
  }));

  const axis = {
    backgroundColor: "transparent",
    grid: { left: 48, right: 12, top: 36, bottom: 72 },
    tooltip: { trigger: "axis" as const },
    xAxis: {
      type: "category" as const,
      data: categories,
      axisLabel: { color: THEME.inkMuted, rotate: 40, fontSize: 10 },
    },
    yAxis: {
      type: "value" as const,
      scale: true,
      axisLabel: { color: THEME.inkMuted },
      splitLine: { lineStyle: { color: THEME.hairline } },
    },
  };

  const flows: EChartsCoreOption = {
    ...axis,
    legend: { textStyle: { color: THEME.inkSecondary }, top: 0 },
    series: [
      {
        type: "bar",
        name: "Crude production (mb/d)",
        data: rows.map((row) => row.production),
        itemStyle: { color: THEME.brent },
      },
      {
        type: "bar",
        name: "Refinery intake (mb/d)",
        data: rows.map((row) => row.intake),
        itemStyle: { color: THEME.wti },
      },
    ],
  };

  const stocks: EChartsCoreOption = {
    ...axis,
    series: [
      {
        type: "bar",
        name: "Crude stock change (mb)",
        data: rows.map((row) => row.stockChange),
        itemStyle: { color: THEME.brass },
      },
    ],
  };

  return (
    <figure className="card">
      <figcaption className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-white">
          JODI-Oil production, refinery intake, and crude stock change
        </span>
        <span className="text-[10px] uppercase tracking-wide text-steel-500">Monthly · {asOf}</span>
      </figcaption>
      <div ref={chartRef} className="space-y-2">
        <div aria-hidden className="h-72 w-full">
          <EChart option={flows} />
        </div>
        <p className="text-[10px] uppercase tracking-wide text-steel-500">Crude stock change, million barrels</p>
        <div aria-hidden className="h-56 w-full">
          <EChart option={stocks} />
        </div>
      </div>
      <ChartDataTable
        caption="JODI-Oil production, refinery intake, and crude stock change"
        columns={columns}
        rows={tableRows}
      />
      <p className="mt-2 text-[11px] text-steel-300">
        As of {asOf}. Source: {source}. Monthly national statistics.
      </p>
      <ChartExportBar
        title="JODI-Oil production, refinery intake, and crude stock change"
        sourceLine={source}
        asOf={asOf}
        slug="jodi-oil-supply-demand"
        columns={columns}
        rows={tableRows}
        chartContainerRef={chartRef}
      />
    </figure>
  );
}
