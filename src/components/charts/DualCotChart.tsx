"use client";

import { useEffect, useRef, useState } from "react";
import EChart from "./EChart";
import ChartExportBar from "./ChartExportBar";
import ChartSummaryTable from "./ChartSummaryTable";
import { summariseSeries } from "@/lib/chart-summary";
import type { GlobalCotContract, GlobalPositioningFeed } from "@/lib/cot-positioning";
import { THEME } from "@/lib/theme-tokens";

export interface CotChartSeed {
  id: string;
  instrument: string;
  exchange: string;
  report_date: string;
  managed_money_net: number;
  zscore_52w: number | null;
}

export default function DualCotChart({
  contracts,
  seed,
}: {
  contracts?: GlobalCotContract[];
  seed?: CotChartSeed[];
}) {
  const [loaded, setLoaded] = useState<GlobalCotContract[]>(contracts ?? []);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "failed">(
    contracts && contracts.some((contract) => contract.history.length >= 2) ? "ready" : "loading",
  );
  const [selectedId, setSelectedId] = useState(contracts?.[0]?.id ?? seed?.[0]?.id ?? "");
  const chartRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (contracts && contracts.some((contract) => contract.history.length >= 2)) {
      setLoaded(contracts);
      setStatus("ready");
      setSelectedId((current) => current || contracts[0]?.id || "");
      return;
    }
    let cancelled = false;
    setStatus("loading");
    fetch("/data/global_positioning.json")
      .then(async (response) => {
        if (!response.ok) throw new Error("positioning unavailable");
        return (await response.json()) as GlobalPositioningFeed;
      })
      .then((feed) => {
        if (cancelled) return;
        const next = feed.contracts.filter((contract) => {
          const expected = seed?.find((item) => item.id === contract.id);
          const rows = contract.history;
          return (!seed || (expected && expected.report_date === contract.report_date &&
            expected.managed_money_net === contract.managed_money_net)) &&
            typeof contract.instrument === "string" && Array.isArray(rows) && rows.length >= 2 &&
            rows.at(-1)?.date === contract.report_date && rows.at(-1)?.net === contract.managed_money_net &&
            (contract.zscore_52w == null || Number.isFinite(contract.zscore_52w)) &&
            rows.every((row) => typeof row?.date === "string" &&
              [row.net, row.long, row.short].every(Number.isFinite));
        });
        if (!next.length) {
          setStatus("failed");
          return;
        }
        setLoaded(next);
        setSelectedId((current) => current || next[0]?.id || "");
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("failed");
      });
    return () => {
      cancelled = true;
    };
  }, [contracts, seed]);

  const buttons = loaded.length
    ? loaded.map((contract) => ({ id: contract.id, instrument: contract.instrument }))
    : (seed ?? []).map((item) => ({ id: item.id, instrument: item.instrument }));
  const active = loaded.find((contract) => contract.id === selectedId) ?? loaded[0];
  const seedActive = seed?.find((item) => item.id === selectedId) ?? seed?.[0];

  if (status === "loading") {
    return (
      <figure className="card">
        <figcaption className="text-sm font-semibold text-white">Managed-money net positioning</figcaption>
        {seedActive ? (
          <p className="mt-2 font-mono text-sm text-white">
            {seedActive.instrument}: {seedActive.managed_money_net.toLocaleString("en-GB")} lots · report {seedActive.report_date}
            {seedActive.zscore_52w != null ? ` · Z ${seedActive.zscore_52w.toFixed(2)}` : ""}
          </p>
        ) : null}
        <p className="mt-3 text-sm text-steel-400">Loading delayed CFTC and ICE COT history.</p>
      </figure>
    );
  }

  if (status === "failed" || !active || active.history.length < 2) {
    return (
      <figure className="card">
        <figcaption className="text-sm font-semibold text-white">Managed-money net positioning</figcaption>
        <p className="mt-3 text-sm text-steel-400">COT history is not loaded. No stand-in series is shown.</p>
      </figure>
    );
  }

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
            {active.instrument} — Managed-Money Net Positioning ({active.history.length} reports)
          </span>
          <span className="mt-0.5 block font-mono text-xs text-steel-500">
            {active.exchange} · Report date {active.report_date} · 52w Z-Score:{" "}
            {active.zscore_52w != null ? (active.zscore_52w > 0 ? `+${active.zscore_52w.toFixed(2)}` : active.zscore_52w.toFixed(2)) : "n/a"}
          </span>
        </div>
        <div className="flex flex-wrap gap-1">
          {buttons.map((c) => (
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

      <ChartSummaryTable
        caption={`${active.instrument} managed-money positioning summary`}
        rows={summariseSeries(
          active.history.map((point) => ({ date: point.date, value: point.net })),
          0,
          "lots",
        )}
      />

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
