"use client";

import { useRef, useState } from "react";
import EChart from "./EChart";
import ChartExportBar from "./ChartExportBar";
import type { GlobalCotContract } from "@/lib/cot-positioning";
import { THEME } from "@/lib/theme-tokens";

export default function DualCotChart({ contracts }: { contracts: GlobalCotContract[] }) {
  const [selectedId, setSelectedId] = useState(contracts[0]?.id ?? "");
  const chartRef = useRef<HTMLDivElement>(null);

  const active = contracts.find((c) => c.id === selectedId) ?? contracts[0];
  if (!active || active.history.length < 2) return null;

  const columns = [
    { key: "date", label: "Report Date" },
    { key: "net", label: "Managed Money Net (Contracts)" },
    { key: "long", label: "Managed Money Long" },
    { key: "short", label: "Managed Money Short" },
    { key: "open_interest", label: "Total Open Interest" },
  ];
  const rows = active.history.map((h) => ({
    date: h.date,
    net: h.net,
    long: h.long,
    short: h.short,
    open_interest: h.open_interest ?? "",
  }));

  return (
    <figure className="card">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2 border-b border-border-hairline pb-3">
        <div>
          <span className="text-sm font-semibold text-white">
            {active.instrument} — Managed-Money Net Positioning (26-Week History)
          </span>
          <span className="mt-0.5 block font-mono text-xs text-steel-500">
            {active.exchange} · Report date {active.report_date} · 52w Z-Score:{" "}
            {active.zscore_52w != null ? (active.zscore_52w > 0 ? `+${active.zscore_52w.toFixed(2)}` : active.zscore_52w.toFixed(2)) : "n/a"}
          </span>
        </div>
        <div className="flex flex-wrap gap-1">
          {contracts.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedId(c.id)}
              className={`rounded px-2 py-1 font-mono text-xs uppercase tracking-[0.06em] ${
                c.id === active.id
                  ? "bg-brass text-canvas font-semibold"
                  : "border border-border-hairline bg-surface-2 text-ink-secondary hover:text-ink-primary"
              }`}
            >
              {c.instrument.replace(/^ICE |^NYMEX /g, "").replace(/ Futures$/i, "")}
            </button>
          ))}
        </div>
      </div>

      <div ref={chartRef} aria-hidden className="h-72 w-full">
        <EChart
          option={{
            backgroundColor: "transparent",
            grid: { left: 64, right: 16, top: 28, bottom: 28 },
            tooltip: { trigger: "axis" },
            legend: { data: ["Managed Money Net", "Long", "Short"], textStyle: { color: THEME.inkSecondary, fontSize: 12 }, top: 0 },
            xAxis: { type: "category", data: active.history.map((h) => h.date), axisLabel: { color: THEME.inkMuted, fontSize: 12 } },
            yAxis: { type: "value", scale: true, axisLabel: { color: THEME.inkMuted, fontSize: 12 }, splitLine: { lineStyle: { color: THEME.hairline } } },
            series: [
              {
                type: "bar",
                name: "Managed Money Net",
                data: active.history.map((h) => ({
                  value: h.net,
                  itemStyle: { color: h.net >= 0 ? THEME.brent : THEME.bear },
                })),
              },
              {
                type: "line",
                name: "Long",
                data: active.history.map((h) => h.long),
                showSymbol: false,
                lineStyle: { color: THEME.bull, width: 1.5 },
              },
              {
                type: "line",
                name: "Short",
                data: active.history.map((h) => h.short),
                showSymbol: false,
                lineStyle: { color: THEME.inkSecondary, width: 1.5, type: "dashed" },
              },
            ],
          }}
        />
      </div>

      <ChartExportBar
        title={`${active.instrument} — Managed-Money COT Positioning`}
        sourceLine={active.source_name}
        asOf={active.report_date}
        slug={`cot-${active.id}`}
        columns={columns}
        rows={rows}
        chartContainerRef={chartRef}
      />
    </figure>
  );
}
