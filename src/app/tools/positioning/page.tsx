import type { Metadata } from "next";
import Link from "next/link";
import FAQ from "@/components/FAQ";
import JsonLd from "@/components/JsonLd";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/lib/site";
import PageHeader from "@/components/PageHeader";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import SubscribeCTA from "@/components/SubscribeCTA";
import PresentedBy from "@/components/PresentedBy";
import ChartExportBar from "@/components/charts/ChartExportBar";
import DualCotChart from "@/components/charts/DualCotChart";
import { CftcManagedMoneySnapshot } from "@/components/MarketSnapshot";
import { formatLongDate } from "@/lib/daily-note";
import {
  crowdingSpreadAllowed,
  getGlobalPositioningFeed,
  iceContractIsStale,
  nymexCotDate,
  regimeLabel,
  type CrowdingRegime,
  type GlobalCotContract,
} from "@/lib/cot-positioning";

export const revalidate = 7200;

export const metadata: Metadata = pageMeta(
  "Brent & WTI COT Crowding Z-Scores",
  "Dual CFTC & ICE Futures Europe COT positioning across ICE Brent, NYMEX WTI, Gasoil, ULSD, RBOB and Henry Hub with 52-week percentiles and crowding Z-scores.",
  "/tools/positioning"
);

const REGIME_BADGE: Record<CrowdingRegime, string> = {
  crowded_long: "bg-loss/20 text-loss",
  stretched_long: "bg-risk/20 text-risk",
  neutral: "bg-steel-500/15 text-steel-300",
  stretched_short: "bg-gold-500/20 text-gold-400",
  crowded_short: "bg-gain/20 text-gain",
};

function signedInt(val: number | null): string {
  if (val == null) return "n/a";
  const prefix = val > 0 ? "+" : "";
  return `${prefix}${val.toLocaleString("en-GB")}`;
}

function signedDec(val: number | null, digits = 2): string {
  if (val == null) return "n/a";
  const prefix = val > 0 ? "+" : "";
  return `${prefix}${val.toFixed(digits)}`;
}

function CrowdingDiagnosticCard({
  contract,
  stale,
}: {
  contract: GlobalCotContract;
  stale: boolean;
}) {
  const z = contract.zscore_52w ?? 0;
  const setupNote =
    z >= 1.5
      ? "Managed-money net length is ≥ 1.5 standard deviations above its 52-week mean — vulnerable to sharp long liquidation if prompt timespreads or physical differentials soften."
      : z <= -1.5
        ? "Managed-money net positioning is ≤ −1.5 standard deviations below its 52-week mean — asymmetric short-covering / CTA squeeze risk on any supply outage or stock draw."
        : z >= 0.75
          ? "Speculative length sits in the upper quartile of its trailing 52-week band without reaching a 1.5σ extreme."
          : z <= -0.75
            ? "Speculative positioning leans toward the lower end of its trailing 52-week distribution, leaving room for length rebuilding."
            : "Managed-money net positioning sits inside ±0.75σ of its 52-week mean — neither side of the boat is statistically crowded.";

  return (
    <article className="card flex flex-col">
      <header className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h3 className="text-base font-semibold text-white">{contract.instrument}</h3>
          <p className="font-mono text-xs text-steel-500">
            {contract.exchange} · As of {formatLongDate(contract.report_date)}
            {stale ? " · Stale ICE cycle" : ""}
          </p>
        </div>
        <span className={`rounded px-2 py-0.5 text-xs font-bold uppercase tracking-wide ${REGIME_BADGE[contract.crowding_regime]}`}>
          {regimeLabel(contract.crowding_regime)}
        </span>
      </header>

      <dl className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 text-xs">
        <div>
          <dt className="text-steel-500">MM Net</dt>
          <dd className="num mt-0.5 font-semibold text-white">{signedInt(contract.managed_money_net)}</dd>
        </div>
        <div>
          <dt className="text-steel-500">Δ w/w</dt>
          <dd className="num mt-0.5 text-steel-200">{signedInt(contract.net_change)}</dd>
        </div>
        <div>
          <dt className="text-steel-500">52w percentile</dt>
          <dd className="num mt-0.5 text-steel-200">{contract.percentile_52w.toFixed(1)}%</dd>
        </div>
        <div>
          <dt className="text-steel-500">52w Z-Score</dt>
          <dd className="num mt-0.5 font-semibold text-gold-400">{signedDec(contract.zscore_52w)}</dd>
        </div>
        <div>
          <dt className="text-steel-500">Long : Short</dt>
          <dd className="num mt-0.5 text-steel-200">
            {contract.long_short_ratio != null ? `${contract.long_short_ratio.toFixed(2)}×` : "n/a"}
          </dd>
        </div>
        <div>
          <dt className="text-steel-500">Regime</dt>
          <dd className="mt-0.5 text-steel-200">{regimeLabel(contract.crowding_regime)}</dd>
        </div>
      </dl>

      <p className="mt-3 flex-1 border-l-2 border-gold-600/60 pl-3 text-xs leading-relaxed text-steel-300">
        {setupNote}
      </p>

      <footer className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-ink-700 pt-2 text-xs text-steel-500">
        <span>
          52w Range: <span className="num">{contract.range_52w_low.toLocaleString("en-GB")}</span> to{" "}
          <span className="num">{contract.range_52w_high.toLocaleString("en-GB")}</span> ({contract.percentile_52w.toFixed(1)}%ile)
        </span>
        <a
          href={contract.source_url}
          target="_blank"
          rel="noopener noreferrer"
          className="text-gold-400 underline hover:text-gold-300"
        >
          {contract.exchange.includes("ICE") ? "ICE COT" : "CFTC COT"}
        </a>
      </footer>
    </article>
  );
}

export default function PositioningPage() {
  const feed = getGlobalPositioningFeed();
  const contracts = feed.contracts;

  const wti = contracts.find((c) => c.id === "cftc-wti");
  // Calendar links here from the CFTC release. Start with its WTI series,
  // keeping the publisher's order intact for the source table and exports.
  const chartContracts = wti ? [wti, ...contracts.filter((item) => item !== wti)] : contracts;
  const brent = contracts.find((c) => c.id === "ice-brent");
  const mostShort = [...contracts].sort((a, b) => (a.zscore_52w ?? 0) - (b.zscore_52w ?? 0))[0];
  const largestFlow = [...contracts].sort(
    (a, b) => Math.abs(b.net_change ?? 0) - Math.abs(a.net_change ?? 0)
  )[0];
  const nymexDate = nymexCotDate(feed);
  const spreadOk = crowdingSpreadAllowed(brent?.report_date, wti?.report_date);
  const zSpread =
    spreadOk && brent?.zscore_52w != null && wti?.zscore_52w != null
      ? brent.zscore_52w - wti.zscore_52w
      : null;
  const iceStale = Boolean(brent && iceContractIsStale(brent, nymexDate));

  const csvColumns = [
    { key: "instrument", label: "Instrument" },
    { key: "exchange", label: "Exchange" },
    { key: "report_date", label: "Report Date" },
    { key: "managed_money_long", label: "MM Long" },
    { key: "managed_money_short", label: "MM Short" },
    { key: "managed_money_net", label: "MM Net" },
    { key: "net_change", label: "WoW Net Change" },
    { key: "mm_net_pct_open_interest", label: "MM Net % OI" },
    { key: "long_short_ratio", label: "Long/Short Ratio" },
    { key: "percentile_52w", label: "52w Percentile (%)" },
    { key: "zscore_52w", label: "52w Z-Score" },
    { key: "crowding_regime", label: "Crowding Regime" },
  ];
  const csvRows = contracts.map((c) => ({
    instrument: c.instrument,
    exchange: c.exchange,
    report_date: c.report_date,
    managed_money_long: c.managed_money_long,
    managed_money_short: c.managed_money_short,
    managed_money_net: c.managed_money_net,
    net_change: c.net_change ?? "",
    mm_net_pct_open_interest: c.mm_net_pct_open_interest ?? "",
    long_short_ratio: c.long_short_ratio ?? "",
    percentile_52w: c.percentile_52w,
    zscore_52w: c.zscore_52w ?? "",
    crowding_regime: c.crowding_regime,
  }));

  const positioningFaq = [
    {
      q: "What does a 52-week COT Z-score measure?",
      a: "Managed-money net position from the CFTC or ICE report is expressed against its own trailing 52-week mean and standard deviation. CFTC now publishes twice a week; ICE remains weekly. The score describes crowding. It is not a forecast or a trading signal.",
    },
    {
      q: "Are these live futures positions?",
      a: "No. CFTC and ICE Commitments of Traders reports are delayed public data. Each row is as of the report date the publisher printed. From mid-December 2026 CFTC publishes twice a week: Wednesday for the previous Monday, and Friday for the previous Wednesday. ICE Futures Europe remains a weekly Tuesday report. Holiday delays are labelled when the report dates diverge.",
    },
  ];

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Dataset",
          name: "Dual CFTC and ICE Futures Europe COT positioning",
          description:
            "Weekly managed-money positioning, 52-week percentiles and crowding Z-scores for NYMEX WTI, ICE Brent and related energy contracts.",
          url: `${SITE.url}/tools/positioning`,
          dateModified: feed.as_of,
          temporalCoverage: feed.as_of,
          isAccessibleForFree: true,
          creator: { "@id": `${SITE.url}/#organization` },
          citation: ["U.S. Commodity Futures Trading Commission", "ICE Futures Europe"],
          license: `${SITE.url}/data-sources`,
        }}
      />
      <PageHeader
        eyebrow="Trader Toolkit · Module 5"
        title="Dual CFTC & ICE Positioning & Crowd-Risk Engine"
        intro="Managed-money positioning across ICE Futures Europe (Brent, Gasoil, Dubai 1st Line) and CME NYMEX (WTI, ULSD, RBOB, Henry Hub), each as of the report date shown, with trailing 52-week percentiles and crowding Z-scores."
      />
      <div className="container-site space-y-10 py-10">
        {/* 4-Card Extreme Crowding Telemetry Strip */}
        <section aria-label="Positioning Extremes Telemetry" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {mostShort && (
            <div className="card">
              <div className="font-mono text-xs uppercase tracking-[0.08em] text-steel-500">
                Most Stretched Short
              </div>
              <div className="mt-1 text-sm font-semibold text-white">{mostShort.instrument}</div>
              <div className="num mt-1 font-mono text-2xl font-bold text-gold-400">
                {signedDec(mostShort.zscore_52w)}σ
              </div>
              <div className="mt-1 font-mono text-xs text-steel-400">
                {mostShort.percentile_52w.toFixed(1)}%ile · Net {signedInt(mostShort.managed_money_net)}
              </div>
            </div>
          )}
          {brent && (
            <div className="card">
              <div className="font-mono text-xs uppercase tracking-[0.08em] text-steel-500">
                ICE Brent Managed Money
              </div>
              <div className="mt-1 text-sm font-semibold text-white">ICE Futures Europe</div>
              <div className="num mt-1 font-mono text-2xl font-bold text-white">
                {signedInt(brent.managed_money_net)}
              </div>
              <div className="mt-1 font-mono text-xs text-steel-400">
                {signedDec(brent.zscore_52w)}σ · {brent.percentile_52w.toFixed(1)}%ile ({regimeLabel(brent.crowding_regime)})
                {iceStale ? ` · Stale ICE report ${brent.report_date}` : ` · Report ${brent.report_date}`}
              </div>
            </div>
          )}
          {largestFlow && (
            <div className="card">
              <div className="font-mono text-xs uppercase tracking-[0.08em] text-steel-500">
                Largest Weekly Flow (Δ w/w)
              </div>
              <div className="mt-1 text-sm font-semibold text-white">{largestFlow.instrument}</div>
              <div className="num mt-1 font-mono text-2xl font-bold text-steel-100">
                {signedInt(largestFlow.net_change)}
              </div>
              <div className="mt-1 font-mono text-xs text-steel-400">
                Lots week-on-week · As of {largestFlow.report_date}
              </div>
            </div>
          )}
          <div className="card flex flex-col justify-between border-brass/40">
            <div>
              <div className="font-mono text-xs uppercase tracking-[0.08em] text-brass">
                Brent–WTI Crowding Spread
              </div>
              <div className="num mt-1 font-mono text-2xl font-bold text-white">
                {zSpread != null ? `${signedDec(zSpread)}σ` : "—"}
              </div>
              <p className="mt-1 text-xs leading-relaxed text-steel-400">
                {spreadOk
                  ? `ICE Brent Z minus NYMEX WTI Z (${brent ? signedDec(brent.zscore_52w) : "—"} vs ${wti ? signedDec(wti.zscore_52w) : "—"}).`
                  : `ICE Brent (${brent?.report_date ?? "—"}) and NYMEX WTI (${wti?.report_date ?? "—"}) are not the same COT cycle, so the crowding spread is withheld.`}
              </p>
            </div>
            <Link
              href="/research-library/brent-wti-cot-crowding-divergence-2026"
              className="mt-2 inline-block font-mono text-xs font-semibold text-gold-400 underline hover:text-gold-300"
            >
              Read COT Divergence Forensics →
            </Link>
          </div>
        </section>

        <section aria-labelledby="dual-cot-h">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 id="dual-cot-h" className="h2">
              Global Energy Futures Managed-Money Positioning Matrix
            </h2>
            <span className="font-mono text-xs text-steel-400">
              Latest CFTC/ICE cycle · Fetched {feed.fetched_utc.slice(0, 10)}
            </span>
          </div>
          <p className="mt-1 max-w-3xl text-sm text-steel-500">
            Every row is computed directly from official CFTC Disaggregated COT and ICE Futures Europe weekly CSV
            releases. Zero manual overrides or sample assumptions.
          </p>

          <div className="mt-4 space-y-3 md:hidden">
            {contracts.map((c) => (
              <article key={c.id} className="card">
                <header className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-white">{c.instrument}</h3>
                    <p className="font-mono text-xs text-steel-500">
                      {c.exchange} · {c.report_date}
                      {iceContractIsStale(c, nymexDate) ? " · Stale ICE" : ""}
                    </p>
                  </div>
                  <span className={`rounded px-2 py-0.5 text-xs font-bold uppercase tracking-wide ${REGIME_BADGE[c.crowding_regime]}`}>
                    {regimeLabel(c.crowding_regime)}
                  </span>
                </header>
                <dl className="mt-3 grid grid-cols-2 gap-3 text-xs">
                  <div>
                    <dt className="text-steel-500">MM Net</dt>
                    <dd className="num mt-0.5 font-semibold text-white">{signedInt(c.managed_money_net)}</dd>
                  </div>
                  <div>
                    <dt className="text-steel-500">Δ w/w</dt>
                    <dd className="num mt-0.5 text-steel-200">{signedInt(c.net_change)}</dd>
                  </div>
                  <div>
                    <dt className="text-steel-500">52w percentile</dt>
                    <dd className="num mt-0.5 text-steel-200">{c.percentile_52w.toFixed(1)}%</dd>
                  </div>
                  <div>
                    <dt className="text-steel-500">52w Z-Score</dt>
                    <dd className="num mt-0.5 font-semibold text-gold-400">{signedDec(c.zscore_52w)}</dd>
                  </div>
                </dl>
              </article>
            ))}
          </div>

          <div className="mt-4 hidden overflow-x-auto rounded-lg border border-ink-700 md:block">
            <table className="table-dark min-w-[920px]">
              <caption className="sr-only">
                Managed-money futures positioning, 52-week percentiles and crowding Z-scores across ICE and NYMEX
              </caption>
              <thead className="bg-ink-900">
                <tr>
                  <th scope="col" className="sticky left-0 z-10 bg-ink-900">
                    Contract
                  </th>
                  <th scope="col">As-Of Date</th>
                  <th scope="col" className="text-right">MM Net</th>
                  <th scope="col" className="text-right">Δ w/w</th>
                  <th scope="col" className="text-right">% of OI</th>
                  <th scope="col" className="text-right">L/S Ratio</th>
                  <th scope="col" className="text-right">52w %ile</th>
                  <th scope="col" className="text-right">52w Z-Score</th>
                  <th scope="col" className="text-center">Crowding Regime</th>
                </tr>
              </thead>
              <tbody>
                {contracts.map((c) => (
                  <tr key={c.id} className="transition-colors hover:bg-ink-800/60">
                    <th scope="row" className="sticky left-0 z-10 bg-ink-900/95 font-medium text-steel-200">
                      <a
                        href={c.source_url}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="hover:text-gold-400"
                      >
                        {c.instrument}
                      </a>
                      <span className="mt-0.5 block font-mono text-xs font-normal text-steel-500">
                        {c.exchange}
                      </span>
                    </th>
                    <td className="whitespace-nowrap font-mono text-xs">
                      {c.report_date}
                      {iceContractIsStale(c, nymexDate) ? (
                        <span className="mt-0.5 block text-xs uppercase tracking-wide text-risk">Stale ICE</span>
                      ) : null}
                    </td>
                    <td className="num whitespace-nowrap text-right font-semibold text-white">
                      {signedInt(c.managed_money_net)}
                    </td>
                    <td className="num whitespace-nowrap text-right text-steel-300">
                      {signedInt(c.net_change)}
                    </td>
                    <td className="num whitespace-nowrap text-right">
                      {c.mm_net_pct_open_interest != null ? `${c.mm_net_pct_open_interest.toFixed(2)}%` : "n/a"}
                    </td>
                    <td className="num whitespace-nowrap text-right">
                      {c.long_short_ratio != null ? `${c.long_short_ratio.toFixed(2)}×` : "n/a"}
                    </td>
                    <td className="num whitespace-nowrap text-right">{c.percentile_52w.toFixed(1)}%</td>
                    <td className="num whitespace-nowrap text-right font-semibold text-gold-400">
                      {signedDec(c.zscore_52w)}
                    </td>
                    <td className="text-center">
                      <span
                        className={`inline-block whitespace-nowrap rounded px-1.5 py-0.5 text-xs font-semibold uppercase ${REGIME_BADGE[c.crowding_regime]}`}
                      >
                        {regimeLabel(c.crowding_regime)}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card mt-3">
            <ChartExportBar
              title="Global Energy Futures Managed-Money Positioning (CFTC + ICE)"
              sourceLine="CFTC Disaggregated COT & ICE Futures Europe COT"
              asOf={feed.as_of}
              slug="dual-cftc-ice-cot-positioning"
              columns={csvColumns}
              rows={csvRows}
            />
          </div>
        </section>

        <section id="position-history" className="section-anchor" aria-label="Position history">
          <DualCotChart
            seed={chartContracts.map((contract) => ({
              id: contract.id,
              instrument: contract.instrument,
              exchange: contract.exchange,
              report_date: contract.report_date,
              managed_money_net: contract.managed_money_net,
              zscore_52w: contract.zscore_52w,
            }))}
          />
        </section>

        <section aria-labelledby="diag-h">
          <h2 id="diag-h" className="h2">
            Quantitative Crowding &amp; Squeeze / Liquidation Diagnostics
          </h2>
          <p className="mt-1 max-w-3xl text-sm text-steel-500">
            Statistical crowding diagnostics computed from trailing 52-week Managed-Money distributions. Descriptive
            market-structure telemetry only — never a trading signal or recommendation.
          </p>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {contracts.map((c) => (
              <CrowdingDiagnosticCard key={c.id} contract={c} stale={iceContractIsStale(c, nymexDate)} />
            ))}
          </div>
        </section>

        <CftcManagedMoneySnapshot />

        <div className="card text-xs leading-relaxed text-steel-500">
          <p>
            <strong className="text-steel-300">Methodology &amp; Release Cadence:</strong> {feed.methodology} From
            mid-December 2026 CFTC publishes twice a week at 15:30 ET: the Wednesday report is the previous Monday,
            and the Friday report is the previous Wednesday. ICE Futures Europe still publishes a weekly COT CSV in
            London, usually as of Tuesday. The Brent–WTI crowding spread is shown only when both legs share the same
            report date.
          </p>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ink-700 bg-ink-900 p-4 text-sm">
          <span className="text-steel-400">
            Cross-check paper positioning against curve/crack structure and 4-hub physical inventories.
          </span>
          <div className="flex flex-wrap gap-4">
            <Link href="/tools/curve-monitor" className="font-semibold text-gold-400 hover:text-gold-300">
              Spreads &amp; Cracks →
            </Link>
            <Link href="/tools/global-inventories" className="font-semibold text-gold-400 hover:text-gold-300">
              4-Hub Global Inventories →
            </Link>
            <Link href="/tools" className="font-semibold text-gold-400 hover:text-gold-300">
              All tools →
            </Link>
          </div>
        </div>

        <PresentedBy location="positioning_sponsor" />
        <SubscribeCTA
          heading="Friday COT Crowding & Monday Morning Oil Brief"
          body="Receive weekly CFTC + ICE Managed-Money crowding Z-scores alongside official EIA spot and stock updates — 100% free."
        />
        <FAQ items={positioningFaq} />
        <DisclaimerBlock />
      </div>
    </>
  );
}
