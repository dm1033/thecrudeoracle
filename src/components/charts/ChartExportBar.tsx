"use client";

import { useState, type RefObject } from "react";
import { track } from "@vercel/analytics";
import { downloadText, downloadWatermarkedPng } from "@/lib/artifact-export";

export interface ExportColumn {
  key: string;
  label: string;
}

function escapeCsvCell(value: string | number | null | undefined): string {
  if (value == null) return "";
  const text = String(value);
  return /[",\r\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

export function buildAttributedCsv({
  title,
  sourceLine,
  asOf,
  columns,
  rows,
}: {
  title: string;
  sourceLine: string;
  asOf: string;
  columns: ExportColumn[];
  rows: Record<string, string | number | null | undefined>[];
}): string {
  const header = [
    `# Title: ${title}`,
    `# Source: ${sourceLine} · via The Crude Oracle (https://www.thecrudeoracle.com)`,
    `# As-Of: ${asOf}`,
    `# License: Free media & institutional reproduction with attribution to TheCrudeOracle.com and primary agency`,
    columns.map((col) => escapeCsvCell(col.label)).join(","),
  ];
  for (const row of rows) {
    header.push(columns.map((col) => escapeCsvCell(row[col.key])).join(","));
  }
  return `${header.join("\r\n")}\r\n`;
}

export default function ChartExportBar({
  title,
  sourceLine,
  asOf,
  slug,
  columns,
  rows,
  chartContainerRef,
}: {
  title: string;
  sourceLine: string;
  asOf: string;
  slug: string;
  columns: ExportColumn[];
  rows: Record<string, string | number | null | undefined>[];
  chartContainerRef?: RefObject<HTMLElement | null>;
}) {
  const [copied, setCopied] = useState(false);

  const safeSlug = slug.toLowerCase().replace(/[^a-z0-9-]+/g, "-").replace(/^-|-$/g, "") || "crude-oracle-chart";
  const citation = `${title} (as of ${asOf}). Source: ${sourceLine}, compiled by The Crude Oracle (https://www.thecrudeoracle.com).`;

  function handleCsv() {
    track("chart_export_csv", { slug: safeSlug });
    const csv = buildAttributedCsv({ title, sourceLine, asOf, columns, rows });
    downloadText(`${safeSlug}-${asOf.slice(0, 10) || "data"}.csv`, csv, "text/csv;charset=utf-8");
  }

  async function handlePng() {
    track("chart_export_png", { slug: safeSlug });
    const canvas = chartContainerRef?.current?.querySelector("canvas");
    if (!canvas) return;
    await downloadWatermarkedPng(
      canvas,
      `${safeSlug}-${asOf.slice(0, 10) || "chart"}.png`,
      `${title} · Source: ${sourceLine} · As of ${asOf}`
    );
  }

  async function handleCopyCitation() {
    track("chart_copy_citation", { slug: safeSlug });
    if (typeof navigator !== "undefined" && navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(citation);
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
      } catch {
        // Ignore clipboard errors in restricted contexts
      }
    }
  }

  return (
    <div className="no-print mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border-hairline pt-2.5">
      <span className="font-mono text-[10px] uppercase tracking-[0.06em] text-ink-muted">
        Media &amp; desk license: free to reproduce with attribution
      </span>
      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={handleCsv}
          className="rounded border border-border-strong bg-surface-2 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.06em] text-ink-primary hover:border-brass hover:text-brass"
        >
          Download CSV
        </button>
        {chartContainerRef && (
          <button
            type="button"
            onClick={() => void handlePng()}
            className="rounded border border-border-strong bg-surface-2 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.06em] text-ink-primary hover:border-brass hover:text-brass"
          >
            Save Hi-Res PNG
          </button>
        )}
        <button
          type="button"
          onClick={() => void handleCopyCitation()}
          className="rounded border border-border-strong bg-surface-2 px-2 py-1 font-mono text-[10px] uppercase tracking-[0.06em] text-brass hover:border-brass hover:text-ink-primary"
        >
          {copied ? "Citation Copied ✓" : "Copy Attribution"}
        </button>
      </div>
    </div>
  );
}
