import type { Metadata } from "next";
import Link from "next/link";
import JsonLd from "@/components/JsonLd";
import { dataCatalogJsonLd } from "@/lib/data-catalog";
import { pageMeta } from "@/lib/seo";
import PageHeader from "@/components/PageHeader";

export const metadata: Metadata = pageMeta(
  "Public Energy Data Sources & Licences",
  "Primary public statistical agencies, series codes, open-government licences and release schedules powering The Crude Oracle.",
  "/data-sources"
);

const EIA_SPOT = "https://www.eia.gov/dnav/pet/pet_pri_spt_s1_d.htm";
const EIA_OPEN = "https://www.eia.gov/opendata/";
const EIA_WPSR = "https://www.eia.gov/petroleum/supply/weekly/";
const EIA_STEO = "https://www.eia.gov/outlooks/steo/";
const CFTC = "https://publicreporting.cftc.gov/d/72hh-3qpy";
const ICE = "https://www.ice.com/report/122";
const NSTA = "https://www.nstauthority.co.uk/data-and-insights/data/themes/production/";
const JODI = "https://www.jodidata.org/oil/";
const FRED = "https://fred.stlouisfed.org/";
const OGL = "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/";

const ROWS: {
  dataset: string;
  source: string;
  href?: string;
  terms: string;
  termsHref?: string;
  frequency: string;
}[] = [
  {
    dataset: "Europe Brent & WTI Cushing Spot (EIA RBRTE, RWTC) + NYH Cracks",
    source: "U.S. Energy Information Administration petroleum spot prices. Credit: Source: U.S. EIA.",
    href: EIA_SPOT,
    terms: "U.S. government work — Public domain. EIA Open Data.",
    termsHref: EIA_OPEN,
    frequency: "Daily trade-date observations published weekly alongside the Wednesday 10:30 ET WPSR; cached 2h.",
  },
  {
    dataset: "Henry Hub Natural Gas Spot (EIA RNGWHHD)",
    source: "U.S. EIA Open Data API v2 (natural-gas/pri/fut).",
    href: EIA_OPEN,
    terms: "U.S. government work — Public domain.",
    termsHref: EIA_OPEN,
    frequency: "Daily $/MMBtu observations published on EIA's weekly spot schedule; cached 2h.",
  },
  {
    dataset: "10-Series EIA Weekly Petroleum Status Report (WCESTUS1, WCSSTUS1, WCRNTUS2, etc.)",
    source: "U.S. EIA Weekly Petroleum Status Report, powering /eia-weekly.",
    href: EIA_WPSR,
    terms: "U.S. government work — Public domain.",
    termsHref: EIA_OPEN,
    frequency: "Weekly Wednesdays post-10:30 ET (Thursdays post-11:00 ET after US federal holidays).",
  },
  {
    dataset: "EIA Short-Term Energy Outlook (COPC_OPEC, PADI_OPEC, PAPR_WORLD, PATC_WORLD)",
    source: "U.S. EIA Short-Term Energy Outlook workbook (STEO_m.xlsx) and Open Data API v2 (steo), powering /opec-supply-risk and /tools/balance-engine.",
    href: EIA_STEO,
    terms: "U.S. government work — Public domain.",
    termsHref: EIA_OPEN,
    frequency: "Monthly on EIA's published STEO release date. The scheduled public-data job rewrites public/data/steo.json when a new workbook is published.",
  },
  {
    dataset: "CFTC Disaggregated Commitments of Traders (NYMEX WTI 067651, RBOB, ULSD, Henry Hub)",
    source: "U.S. Commodity Futures Trading Commission public reporting, powering /tools/positioning.",
    href: CFTC,
    terms: "U.S. government work — Public domain.",
    frequency: "Twice weekly, Wednesday and Friday after 15:30 ET. Each print is as of the CFTC report date.",
  },
  {
    dataset: "ICE Futures Europe Commitments of Traders (ICE Brent, ICE Gasoil, ICE Dubai 1st Line)",
    source: "ICE Futures Europe public regulatory COT filings.",
    href: ICE,
    terms: "Public regulatory positioning disclosures; zero intraday or live ICE futures prices republished.",
    frequency: "Weekly. Each ICE print is as of the report date ICE published, usually Tuesday.",
  },
  {
    dataset: "UK Continental Shelf Field & Operator Production (NSTA PPRS, current monthly vintage)",
    source: "North Sea Transition Authority (NSTA) Open Data PPRS returns powering /north-sea & /tools/ukcs-fiscal.",
    href: NSTA,
    terms: "UK Open Government Licence v3.0 (OGL v3.0).",
    termsHref: OGL,
    frequency: "Monthly (~2-month statutory field reporting lag).",
  },
  {
    dataset: "JODI-Oil Global Closing Stocks, Refinery Intake & Demand (11 Major Economies)",
    source: "Joint Organisations Data Initiative (JODI-Oil World Database) powering /tools/global-inventories.",
    href: JODI,
    terms: "Open public statistical database with JODI attribution.",
    termsHref: JODI,
    frequency: "Monthly following national statistical submissions.",
  },
  {
    dataset: "Macro Dollar & Real Yields (FRED DTWEXBGS, DFII10), EU Gas Storage (GIE AGSI+), ENTSOG Nominations, GIE ALSI Send-out & News Velocity (GDELT)",
    source: "Federal Reserve Board via FRED. Gas Infrastructure Europe AGSI+ and ALSI are currently unavailable and have no coverage on this site. ENTSOG Transparency Platform and The GDELT Project DOC 2.0 remain listed where those feeds load.",
    href: FRED,
    terms: "Public statistical & open-research series credited per card on /tools/public-data-monitor. EU gas storage (GIE AGSI+) and EU LNG send-out (GIE ALSI) are currently unavailable.",
    termsHref: FRED,
    frequency: "Scheduled 4x daily automated workflow refresh. GIE storage and LNG send-out are currently unavailable.",
  },
  {
    dataset: "25-Company Watchlist & 12 Company Intelligence Dossiers",
    source: "London Stock Exchange RNS, SEC EDGAR (10-K/10-Q/20-F), Oslo Børs NewsWeb, and NSTA PPRS returns.",
    href: "https://www.nstauthority.co.uk/data-and-insights/data/themes/production/",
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

function AuthorityLink({ href, children }: { href: string; children: string }) {
  return (
    <a href={href} className="underline decoration-ink-600 underline-offset-2 hover:text-gold-400" target="_blank" rel="noopener noreferrer">
      {children}
    </a>
  );
}

export default function DataSourcesPage() {
  return (
    <>
      <JsonLd data={dataCatalogJsonLd()} />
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
          The Crude Oracle publishes delayed official figures from named primary agencies: U.S. EIA spot prices and the Weekly Petroleum Status Report, the EIA Short-Term Energy Outlook, CFTC and ICE Futures Europe Commitments of Traders, UK NSTA PPRS field production, JODI-Oil stocks and demand, and Federal Reserve series via FRED. Each figure keeps its agency series code, licence and release cadence. GIE AGSI+ gas storage and GIE ALSI LNG send-out are currently unavailable and have no coverage. Nothing on this page is financial advice.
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
                  <td>
                    {row.href ? <AuthorityLink href={row.href}>{row.source}</AuthorityLink> : row.source}
                  </td>
                  <td>
                    {row.termsHref ? <AuthorityLink href={row.termsHref}>{row.terms}</AuthorityLink> : row.terms}
                  </td>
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
