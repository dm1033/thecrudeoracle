import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import PageHeader from "@/components/PageHeader";

export const metadata: Metadata = pageMeta(
  "Public Energy Data Sources & Licences",
  "Primary public statistical agencies, series codes, open-government licences and release schedules powering The Crude Oracle.",
  "/data-sources"
);

const ROWS: { dataset: string; source: string; terms: string; frequency: string }[] = [
  {
    dataset: "Europe Brent & WTI Cushing Spot (EIA RBRTE, RWTC) + NYH Cracks",
    source: "U.S. Energy Information Administration Open Data API v2 (petroleum/pri/spt). Credit: Source: U.S. EIA.",
    terms: "U.S. government work — Public domain. https://www.eia.gov/opendata/",
    frequency: "Daily trade-date observations published weekly alongside the Wednesday 10:30 ET WPSR; cached 2h.",
  },
  {
    dataset: "Henry Hub Natural Gas Spot (EIA RNGWHHD)",
    source: "U.S. EIA Open Data API v2 (natural-gas/pri/fut).",
    terms: "U.S. government work — Public domain.",
    frequency: "Daily $/MMBtu observations published on EIA's weekly spot schedule; cached 2h.",
  },
  {
    dataset: "10-Series EIA Weekly Petroleum Status Report (WCESTUS1, WCSSTUS1, WCRNTUS2, etc.)",
    source: "U.S. EIA Open Data API v2 (stoc/wstk, sum/sndw, pnp/wiup, move/wkly) powering /eia-weekly.",
    terms: "U.S. government work — Public domain.",
    frequency: "Weekly Wednesdays post-10:30 ET (Thursdays post-11:00 ET after US federal holidays).",
  },
  {
    dataset: "EIA Short-Term Energy Outlook (COPC_OPEC, PADI_OPEC, PAPR_WORLD, PATC_WORLD)",
    source: "U.S. EIA Short-Term Energy Outlook workbook (STEO_m.xlsx) and Open Data API v2 (steo), powering /opec-supply-risk and /tools/balance-engine.",
    terms: "U.S. government work — Public domain.",
    frequency: "Monthly on EIA's published STEO release date. The scheduled public-data job rewrites public/data/steo.json when a new workbook is published.",
  },
  {
    dataset: "CFTC Disaggregated Commitments of Traders (NYMEX WTI 067651, RBOB, ULSD, Henry Hub)",
    source: "U.S. Commodity Futures Trading Commission Socrata API (publicreporting.cftc.gov) powering /tools/positioning.",
    terms: "U.S. government work — Public domain.",
    frequency: "Twice weekly, Wednesday and Friday after 15:30 ET. Each print is as of the CFTC report date.",
  },
  {
    dataset: "ICE Futures Europe Commitments of Traders (ICE Brent, ICE Gasoil, ICE Dubai 1st Line)",
    source: "ICE Futures Europe public regulatory COT CSV filings (theice.com/marketdata/reports/122).",
    terms: "Public regulatory positioning disclosures; zero intraday or live ICE futures prices republished.",
    frequency: "Weekly. Each ICE print is as of the report date ICE published, usually Tuesday.",
  },
  {
    dataset: "UK Continental Shelf Field & Operator Production (NSTA PPRS, current monthly vintage)",
    source: "North Sea Transition Authority (NSTA) Open Data ArcGIS REST PPRS returns powering /north-sea & /tools/ukcs-fiscal.",
    terms: "UK Open Government Licence v3.0 (OGL v3.0).",
    frequency: "Monthly (~2-month statutory field reporting lag).",
  },
  {
    dataset: "JODI-Oil Global Closing Stocks, Refinery Intake & Demand (11 Major Economies)",
    source: "Joint Organisations Data Initiative (JODI-Oil World Database primary & secondary CSVs) powering /tools/global-inventories.",
    terms: "Open public statistical database with JODI attribution (jodidata.org).",
    frequency: "Monthly following national statistical submissions.",
  },
  {
    dataset: "Macro Dollar & Real Yields (FRED DTWEXBGS, DFII10), EU Gas Storage (GIE AGSI+), ENTSOG Nominations, GIE ALSI Send-out & News Velocity (GDELT)",
    source: "Federal Reserve Board via FRED, Gas Infrastructure Europe AGSI+ and ALSI, the ENTSOG Transparency Platform, and The GDELT Project DOC 2.0.",
    terms: "Public statistical & open-research series credited per card on /tools/public-data-monitor. GIE AGSI+ and ALSI need a free key from https://agsi.gie.eu/account; until AGSI_API_KEY is set, those cards stay blank.",
    frequency: "Scheduled 4x daily automated workflow refresh. GIE storage and LNG send-out stay unavailable without the free GIE key.",
  },
  {
    dataset: "25-Company Watchlist & 12 Company Intelligence Dossiers",
    source: "London Stock Exchange RNS, SEC EDGAR (10-K/10-Q/20-F), Oslo Børs NewsWeb, and NSTA PPRS returns.",
    terms: "Original factual synthesis by The Crude Oracle. Strictly non-recommendation.",
    frequency: "Reviewed and stamped with explicit verification dates.",
  },
  {
    dataset: "Unlicensed Proprietary Assessments (Platts Dubai, Platts JKM, ICE Live Futures, UK NBP, Dutch TTF)",
    source: "Withheld unless commercial display credentials (e.g., Barchart / Databento) are explicitly approved.",
    terms: "Proprietary exchange / PRA intellectual property — never scraped or fabricated.",
    frequency: "Not displayed without redistribution license.",
  },
];

export default function DataSourcesPage() {
  return (
    <>
      <PageHeader
        eyebrow="Provenance & Open Licensing"
        title="Official Public Data Sources & Licences"
        intro="Exact series codes, regulatory authorities, open-government licences, and release cadences backing every chart, table, and calculator on The Crude Oracle."
      />
      <div className="container-site space-y-8 py-10">
        <p
          data-speakable="summary"
          className="rounded border border-border-hairline bg-surface-1 px-4 py-3 text-xs leading-relaxed text-steel-300"
        >
          Every series on The Crude Oracle originates from verifiable public-domain and open-government agencies: U.S. EIA spot and WPSR inventories, CFTC and ICE weekly Commitments of Traders, UK NSTA PPRS field production, and JODI-Oil closing stocks across eleven major global economies.
        </p>

        <div className="overflow-x-auto rounded-lg border border-ink-700">
          <table className="table-dark min-w-[760px]">
            <caption className="sr-only">Datasets, sources, licence terms and update frequency</caption>
            <thead>
              <tr>
                <th scope="col">Dataset &amp; Series Codes</th>
                <th scope="col">Primary Authority</th>
                <th scope="col">Licence / Terms</th>
                <th scope="col">Release Cadence</th>
              </tr>
            </thead>
            <tbody>
              {ROWS.map((row) => (
                <tr key={row.dataset}>
                  <th scope="row" className="font-medium text-steel-200">
                    {row.dataset}
                  </th>
                  <td>{row.source}</td>
                  <td>{row.terms}</td>
                  <td>{row.frequency}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="prose-dark max-w-3xl">
          <p>
            Every chart on the platform includes one-click CSV and watermarked PNG export cleared for accredited media and institutional reproduction under our{" "}
            <Link href="/media-kit">Media Kit &amp; Chart License</Link>. See also the{" "}
            <Link href="/data-disclaimer">data disclaimer</Link> and{" "}
            <Link href="/financial-disclaimer">financial disclaimer</Link>.
          </p>
        </div>
      </div>
    </>
  );
}
