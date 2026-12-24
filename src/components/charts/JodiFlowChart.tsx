"use client";

import { useEffect, useRef, useState } from "react";
import type { EChartsCoreOption } from "echarts/core";
import EChart from "./EChart";
import ChartExportBar from "./ChartExportBar";
import { THEME } from "@/lib/theme-tokens";
import { formatJodiNumber, JODI_NOT_REPORTED, type JodiTableRow } from "@/lib/jodi-table";

export type { JodiTableRow };

function cell(value: number | null, period: string | null): string {
  if (value == null) return JODI_NOT_REPORTED;
  return period ? `${formatJodiNumber(value)} · ${period}` : formatJodiNumber(value);
}

export default function JodiFlowChart({
  rows,
  asOf,
  source,
}: {
  rows: JodiTableRow[];
  asOf: string;
  source: string;
}) {
  const chartRef = useRef<HTMLDivElement>(null);
  const [mobile, setMobile] = useState(false);
  useEffect(() => {
    const media = window.matchMedia("(max-width: 640px)");
    const sync = () => setMobile(media.matches);
    sync();
    media.addEventListener("change", sync);
    return () => media.removeEventListener("change", sync);
  }, []);

  const categories = rows.map((row) => row.country);
  const columns = [
    { key: "country", label: "Economy" },
    { key: "production", label: "Crude production (mb/d)" },
    { key: "intake", label: "Refinery intake (mb/d)" },
    { key: "stockChange", label: "Crude stock change (mb)" },
  ];
  const tableRows = rows.map((row) => ({
    country: row.country,
    production: cell(row.production, row.productionPeriod),
    intake: cell(row.intake, row.intakePeriod),
    stockChange: cell(row.stockChange, row.stockPeriod),
  }));

  const axisLabel = { color: THEME.inkMuted, fontSize: 12 };
  const categoryAxis = mobile
    ? {
        type: "category" as const,
        data: categories,
        axisLabel: { ...axisLabel, width: 92, overflow: "truncate" as const },
      }
    : {
        type: "category" as const,
        data: categories,
        axisLabel: { ...axisLabel, rotate: 28 },
      };
  const valueAxis = {
    type: "value" as const,
    scale: true,
    axisLabel,
    splitLine: { lineStyle: { color: THEME.hairline } },
  };

  const flows: EChartsCoreOption = {
    backgroundColor: "transparent",
    grid: mobile ? { left: 108, right: 12, top: 36, bottom: 24 } : { left: 48, right: 12, top: 36, bottom: 72 },
    tooltip: { trigger: "axis" as const },
    legend: { textStyle: { color: THEME.inkSecondary, fontSize: 12 }, top: 0 },
    xAxis: mobile ? valueAxis : categoryAxis,
    yAxis: mobile ? categoryAxis : valueAxis,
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
    backgroundColor: "transparent",
    grid: mobile ? { left: 108, right: 12, top: 16, bottom: 24 } : { left: 48, right: 12, top: 16, bottom: 72 },
    tooltip: { trigger: "axis" as const },
    xAxis: mobile ? valueAxis : categoryAxis,
    yAxis: mobile ? categoryAxis : valueAxis,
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
        <span className="text-xs uppercase tracking-wide text-ink-muted">File as of {asOf}</span>
      </figcaption>
      <div ref={chartRef} className="space-y-2">
        <div aria-hidden className={mobile ? "h-[28rem] w-full" : "h-72 w-full"}>
          <EChart option={flows} />
        </div>
        <p className="text-xs uppercase tracking-wide text-ink-muted">Crude stock change, million barrels</p>
        <div aria-hidden className={mobile ? "h-80 w-full" : "h-56 w-full"}>
          <EChart option={stocks} />
        </div>
      </div>
      <div className="mt-4 overflow-x-auto rounded border border-ink-700">
        <table className="table-dark min-w-[640px]">
          <caption className="px-3 py-2 text-left text-xs text-ink-secondary">
            JODI-Oil production, refinery intake, and crude stock change. Each figure shows its own submitted month.
          </caption>
          <thead className="bg-ink-900">
            <tr>
              <th scope="col" className="sticky left-0 z-10 bg-ink-900">
                Economy
              </th>
              <th scope="col" className="text-right">
                Crude production (mb/d)
              </th>
              <th scope="col" className="text-right">
                Refinery intake (mb/d)
              </th>
              <th scope="col" className="text-right">
                Crude stock change (mb)
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.country}>
                <th scope="row" className="sticky left-0 z-10 bg-ink-900/95 font-medium text-steel-200">
                  {row.country}
                </th>
                <td className="num text-right">
                  {formatJodiNumber(row.production)}
                  <span className="mt-0.5 block text-xs text-ink-muted">{row.productionPeriod ?? JODI_NOT_REPORTED}</span>
                </td>
                <td className="num text-right">
                  {formatJodiNumber(row.intake)}
                  <span className="mt-0.5 block text-xs text-ink-muted">{row.intakePeriod ?? JODI_NOT_REPORTED}</span>
                </td>
                <td className="num text-right">
                  {formatJodiNumber(row.stockChange)}
                  <span className="mt-0.5 block text-xs text-ink-muted">{row.stockPeriod ?? JODI_NOT_REPORTED}</span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
        File as of {asOf}. Source:{" "}
        <a href="https://www.jodidata.org/oil/" className="text-brass underline" target="_blank" rel="noopener noreferrer">
          {source}
        </a>
        . N/R means the economy did not report that figure. Missing submissions are not estimated. A reported zero stays
        zero.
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
