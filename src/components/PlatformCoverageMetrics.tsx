import Link from "next/link";
import { getPlatformCoverageSummary } from "@/lib/platform-coverage";

export default function PlatformCoverageMetrics() {
  const summary = getPlatformCoverageSummary();

  return (
    <section aria-labelledby="coverage-telemetry-h" className="space-y-4">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <p className="eyebrow">Audited Platform Scope · Zero Fabricated Traffic Estimates</p>
          <h2 id="coverage-telemetry-h" className="h2 mt-1">
            Live Data Footprint &amp; Syndication Surface
          </h2>
        </div>
        <span className="font-mono text-xs text-steel-400">
          Computed from live repository datasets · 100% open-access reach
        </span>
      </div>
      <p className="max-w-3xl text-sm text-steel-400">
        We never invent visitor estimates. Instead, sponsors evaluate our exact, live-computed multi-agency data coverage, machine endpoints (Cursor IDE MCP &amp; RSS), and institutional tool surfaces below.
      </p>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {summary.items.map((item) => (
          <Link
            key={item.id}
            href={item.href}
            className="card card-hover flex flex-col justify-between border-ink-700"
          >
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-[0.08em] text-steel-500">
                  {item.label}
                </span>
                {item.asOf ? (
                  <span className="font-mono text-[10px] text-brass">{item.asOf}</span>
                ) : null}
              </div>
              <div className="num mt-1.5 font-mono text-2xl font-bold text-white">{item.value}</div>
              <p className="mt-1.5 text-xs leading-relaxed text-steel-400">{item.detail}</p>
            </div>
            <div className="mt-3 border-t border-ink-800 pt-2 font-mono text-[10px] text-gold-400">
              {item.source} →
            </div>
          </Link>
        ))}
      </div>
    </section>
  );
}
