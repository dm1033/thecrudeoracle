"use client";

import { useEffect, useRef } from "react";
import { BarChart, LineChart } from "echarts/charts";
import { GridComponent, MarkLineComponent, MarkPointComponent, TooltipComponent, LegendComponent } from "echarts/components";
import { CanvasRenderer } from "echarts/renderers";
import * as echarts from "echarts/core";
import { downloadWatermarkedPng } from "@/lib/artifact-export";
import { THEME } from "@/lib/theme-tokens";
import type { Replay } from "@/lib/spot-replay";

echarts.use([BarChart, LineChart, GridComponent, MarkLineComponent, MarkPointComponent, TooltipComponent, LegendComponent, CanvasRenderer]);

function indicators(plot: Replay, date: string | undefined, release?: string) {
  const selected = plot.plotted.find(r => r.date === date);
  const cursor = date ? [{ xAxis: date, lineStyle: { color: THEME.inkSecondary, type: "dotted" } }] : [];
  if (release) cursor.push({ xAxis: release, lineStyle: { color: THEME.inkSecondary, type: "dashed" } });
  const dot = (value?: number | null) => ({
    symbol: "circle", symbolSize: 10, silent: true, label: { show: false },
    itemStyle: { borderWidth: 2, borderColor: THEME.surface1 },
    data: value != null ? [{ coord: [date, value] }] : [],
  });
  const marker = { symbol: "none", label: { show: false }, silent: true, data: cursor };
  return [
    { markLine: marker, markPoint: dot(selected?.left) },
    ...plot.gas ? [] : [{ markPoint: dot(selected?.right) }, { markLine: marker }],
  ];
}

const shortDate = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "2-digit", timeZone: "UTC" });

function options(plot: Replay, release?: string): echarts.EChartsCoreOption {
  const oil = !plot.gas;
  // Leave a visible break for gaps in both datasets longer than a weekend.
  // Missing dates do not become observations in the slider, table or downloads.
  const timeline: (Replay["plotted"][number] | null)[] = [];
  plot.plotted.forEach((row, i) => {
    if (i && Date.parse(row.date) - Date.parse(plot.plotted[i - 1].date) > 3 * 86_400_000) timeline.push(null);
    timeline.push(row);
  });
  const dates = timeline.map(row => row?.date ?? "");
  const xAxis = {
    type: "category", data: dates, axisTick: { show: false }, boundaryGap: true,
    axisLine: { lineStyle: { color: THEME.borderStrong } },
    axisLabel: { color: THEME.inkSecondary, hideOverlap: true, formatter: (date: string) => date ? shortDate.format(new Date(date)) : "" },
  };
  const yAxis = {
    type: "value", scale: true, splitNumber: 4,
    axisLabel: { color: THEME.inkSecondary, hideOverlap: true, formatter: (value: number) => String(+value.toFixed(2)) },
    splitLine: { lineStyle: { color: THEME.hairline } },
  };
  const line = (key: "left" | "right", name: string, color: string) => ({
    type: "line", name, color, symbol: "circle", symbolSize: 5, showSymbol: dates.length < 20,
    lineStyle: { width: 2, type: key === "right" ? "dashed" : "solid" },
    data: timeline.map(r => r?.[key] ?? null), connectNulls: false,
  });
  const series = [
    line("left", oil ? "Brent" : "Henry Hub", oil ? THEME.brent : THEME.gas),
    ...oil ? [
      line("right", "WTI", THEME.wti),
      { type: "bar", name: "Spread ($/bbl)", color: THEME.inkSecondary, barMaxWidth: 18,
        xAxisIndex: 1, yAxisIndex: 1, data: timeline.map(r => r?.spread ?? null) },
    ] : [],
  ];
  const markers = indicators(plot, undefined, release);
  return {
    animation: false, backgroundColor: THEME.surface1,
    legend: { textStyle: { color: THEME.inkSecondary, fontSize: 11 }, top: 8, itemWidth: 16, itemHeight: 8, selectedMode: false },
    tooltip: { trigger: "axis", confine: true, backgroundColor: THEME.canvas, borderColor: THEME.borderStrong,
      textStyle: { color: THEME.ink, fontSize: 12 } },
    axisPointer: { link: [{ xAxisIndex: "all" }] },
    grid: [
      { top: 48, left: 50, right: 16, bottom: oil ? "34%" : 38 },
      ...oil ? [{ left: 50, right: 16, top: "73%", bottom: 35 }] : [],
    ],
    xAxis: [{ ...xAxis, show: !oil }, ...oil ? [{ ...xAxis, gridIndex: 1 }] : []],
    yAxis: [
      { ...yAxis, type: plot.log ? "log" : "value" },
      ...oil ? [{ ...yAxis, scale: false, splitNumber: 2, gridIndex: 1 }] : [],
    ],
    series: series.map((s, i) => ({ ...s, ...markers[i] })),
  };
}

export default function ReplayPlot({ plot, date, release }: { plot: Replay; date?: string; release?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const live = useRef<echarts.ECharts | null>(null);
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    const chart = echarts.init(element, undefined, { renderer: "canvas" });
    live.current = chart;
    chart.setOption(options(plot, release));
    const observer = new ResizeObserver(() => chart.resize());
    observer.observe(element);
    return () => { observer.disconnect(); chart.dispose(); live.current = null; };
  }, [plot, release]);

  useEffect(() => {
    live.current?.setOption({ series: indicators(plot, date, release) });
  }, [plot, date, release]);

  return <div aria-hidden ref={ref} className="h-[300px] min-w-0 sm:h-[354px]" />;
}

// Render at a known width so the footer and axis labels are legible even for mobile exports.
export async function exportPlot(plot: Replay, date?: string, release?: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 1280;
  canvas.height = 580;
  const print = echarts.init(canvas, undefined, { devicePixelRatio: 1 });
  try {
    print.setOption(options(plot, release));
    print.setOption({ series: indicators(plot, date, release) });
    const caption = [plot.title, plot.source, plot.plotted[0].date + " to " + plot.end,
      date && "Selected " + date, release && "STEO published " + release].filter(Boolean).join(" · ");
    await downloadWatermarkedPng(canvas, "eia-" + (plot.gas ? "gas-" : "oil-") + plot.end + ".png", caption);
  } finally {
    print.dispose();
  }
}
