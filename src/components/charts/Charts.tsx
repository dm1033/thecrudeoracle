"use client";

import { useEffect, useRef, useState } from "react";
import type { EChartsCoreOption } from "echarts/core";
import EChart from "./EChart";
import ChartSummaryTable from "./ChartSummaryTable";
import ChartExportBar from "./ChartExportBar";
import { latestPair, summariseSeries } from "@/lib/chart-summary";
import { THEME } from "@/lib/theme-tokens";

export type BrentWtiPoint = { date: string; brent: number; wti: number };
export type HenryHubPoint = { date: string; hh: number };

const base = {
  backgroundColor: "transparent",
  textStyle: { color: THEME.inkSecondary, fontFamily: "ui-monospace, monospace" },
  grid: { left: 48, right: 16, top: 28, bottom: 28 },
  tooltip: { trigger: "axis" as const, backgroundColor: THEME.surface1, borderColor: THEME.hairline, textStyle: { color: THEME.ink } },
};

interface SpotHistoryPayload {
  brent: { date: string; value: number }[];
  wti: { date: string; value: number }[];
  henryHub: { date: string; value: number }[];
}

function ChartFrame({
  title,
  note,
  updated,
  data,
  columns,
  option,
  summaryCaption,
  summaryRows,
}: {
  title: string;
  note: string;
  updated: string;
  data: Record<string, string | number>[];
  columns: { key: string; label: string }[];
  option: EChartsCoreOption;
  summaryCaption: string;
  summaryRows: { label: string; value: string }[];
}) {
  const chartRef = useRef<HTMLDivElement>(null);
  return (
    <figure className="card">
      <figcaption className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <span className="text-sm font-semibold text-white">{title}</span>
        <span className="text-xs uppercase tracking-wide text-steel-500">{note}</span>
      </figcaption>
      <div ref={chartRef} aria-hidden className="h-64 w-full">
        <EChart option={option} />
      </div>
      <ChartSummaryTable caption={summaryCaption} rows={summaryRows} />
      <p className="mt-2 text-xs text-steel-300">
        Last updated <time dateTime={updated}>{updated}</time> · Source: EIA. Full delayed history is in the CSV download.
      </p>
      <ChartExportBar
        title={title}
        sourceLine="U.S. Energy Information Administration (EIA Open Data API)"
        asOf={updated}
        slug={title}
        columns={columns}
        rows={data}
        chartContainerRef={chartRef}
      />
    </figure>
  );
}

function UnavailableChart({ title }: { title: string }) {
  return (
    <figure className="card">
      <figcaption className="text-sm font-semibold text-white">{title}</figcaption>
      <p className="mt-3 text-sm leading-relaxed text-steel-400">
        EIA history is not available for this chart, so no stand-in series is shown.
      </p>
    </figure>
  );
}

function useSpotHistory(enabled: boolean): { payload: SpotHistoryPayload | null; status: "idle" | "loading" | "ready" | "failed" } {
  const [payload, setPayload] = useState<SpotHistoryPayload | null>(null);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "failed">(enabled ? "loading" : "idle");

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setStatus("loading");
    fetch("/api/eia-spot-history")
      .then(async (response) => {
        if (!response.ok) throw new Error("history unavailable");
        return (await response.json()) as SpotHistoryPayload;
      })
      .then((data) => {
        if (cancelled) return;
        setPayload(data);
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("failed");
      });
    return () => {
      cancelled = true;
    };
  }, [enabled]);

  return { payload, status };
}

function brentWtiFromHistory(payload: SpotHistoryPayload): BrentWtiPoint[] {
  const wtiByDate = new Map(payload.wti.map((point) => [point.date, point.value]));
  const points: BrentWtiPoint[] = [];
  for (const row of payload.brent) {
    const wti = wtiByDate.get(row.date);
    if (wti == null) continue;
    points.push({ date: row.date, brent: row.value, wti });
  }
  return points;
}

export function BrentWtiChart({
  points,
  latest,
}: {
  points?: BrentWtiPoint[];
  latest?: BrentWtiPoint | null;
}) {
  const shouldFetch = !points || points.length < 2;
  const fetched = useSpotHistory(shouldFetch);
  const series = points && points.length >= 2 ? points : fetched.payload ? brentWtiFromHistory(fetched.payload) : [];

  if (series.length < 2) {
    if (shouldFetch && fetched.status === "loading") {
      return (
        <figure className="card">
          <figcaption className="text-sm font-semibold text-white">Brent vs WTI — EIA daily spot</figcaption>
          {latest ? (
            <p className="mt-2 font-mono text-sm text-white">
              Latest delayed print {latest.date}: Brent ${latest.brent.toFixed(2)}/bbl · WTI ${latest.wti.toFixed(2)}/bbl
            </p>
          ) : null}
          <p className="mt-3 text-sm leading-relaxed text-steel-400">Loading delayed EIA spot history.</p>
        </figure>
      );
    }
    return <UnavailableChart title="Brent vs WTI — EIA daily spot" />;
  }

  const updated = series[series.length - 1].date;
  const last = latestPair(series);
  return (
    <ChartFrame
      title="Brent vs WTI — EIA daily spot"
      note="USD/bbl · Source: EIA"
      updated={updated}
      data={series}
      columns={[
        { key: "date", label: "Trade date" },
        { key: "brent", label: "Brent (USD/bbl)" },
        { key: "wti", label: "WTI (USD/bbl)" },
      ]}
      summaryCaption="Brent and WTI EIA daily spot summary"
      summaryRows={[
        ...summariseSeries(
          series.map((point) => ({ date: point.date, value: point.brent })),
          2,
          "USD/bbl Brent",
        ),
        {
          label: "WTI latest print",
          value: last ? `${last.date} · ${last.wti.toFixed(2)} USD/bbl` : "n/a",
        },
      ]}
      option={{
        ...base,
        legend: { textStyle: { color: THEME.inkSecondary, fontSize: 12 }, top: 0 },
        xAxis: { type: "category", data: series.map((point) => point.date), axisLabel: { color: THEME.inkMuted, fontSize: 12 } },
        yAxis: { type: "value", scale: true, axisLabel: { color: THEME.inkMuted, fontSize: 12 }, splitLine: { lineStyle: { color: THEME.hairline } } },
        series: [
          { type: "line", name: "Brent", data: series.map((point) => point.brent), showSymbol: false, lineStyle: { color: THEME.brent, width: 1.5 } },
          { type: "line", name: "WTI", data: series.map((point) => point.wti), showSymbol: false, lineStyle: { color: THEME.wti, width: 1.5 } },
        ],
      }}
    />
  );
}

export function HenryHubChart({
  points,
  latest,
}: {
  points?: HenryHubPoint[];
  latest?: HenryHubPoint | null;
}) {
  const shouldFetch = !points || points.length < 2;
  const fetched = useSpotHistory(shouldFetch);
  const series =
    points && points.length >= 2
      ? points
      : fetched.payload
        ? fetched.payload.henryHub.map((point) => ({ date: point.date, hh: point.value }))
        : [];

  if (series.length < 2) {
    if (shouldFetch && fetched.status === "loading") {
      return (
        <figure className="card">
          <figcaption className="text-sm font-semibold text-white">Henry Hub — EIA daily spot</figcaption>
          {latest ? (
            <p className="mt-2 font-mono text-sm text-white">
              Latest delayed print {latest.date}: ${latest.hh.toFixed(2)}/MMBtu
            </p>
          ) : null}
          <p className="mt-3 text-sm leading-relaxed text-steel-400">Loading delayed EIA spot history.</p>
        </figure>
      );
    }
    return <UnavailableChart title="Henry Hub — EIA daily spot" />;
  }

  const updated = series[series.length - 1].date;
  return (
    <ChartFrame
      title="Henry Hub — EIA daily spot"
      note="USD/MMBtu · Source: EIA"
      updated={updated}
      data={series}
      columns={[
        { key: "date", label: "Trade date" },
        { key: "hh", label: "Henry Hub (USD/MMBtu)" },
      ]}
      summaryCaption="Henry Hub EIA daily spot summary"
      summaryRows={summariseSeries(
        series.map((point) => ({ date: point.date, value: point.hh })),
        2,
        "USD/MMBtu",
      )}
      option={{
        ...base,
        xAxis: { type: "category", data: series.map((point) => point.date), axisLabel: { color: THEME.inkMuted, fontSize: 12 } },
        yAxis: { type: "value", scale: true, axisLabel: { color: THEME.inkMuted, fontSize: 12 }, splitLine: { lineStyle: { color: THEME.hairline } } },
        series: [{ type: "line", name: "Henry Hub", data: series.map((point) => point.hh), showSymbol: false, lineStyle: { color: THEME.gas, width: 1.5 } }],
      }}
    />
  );
}
