import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import FAQ from "@/components/FAQ";
import JsonLd from "@/components/JsonLd";
import { METHODOLOGY_META_DESCRIPTION } from "@/lib/meta-copy";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { STEO_SPARE_CAPACITY_METHODOLOGY_NOTE } from "@/lib/steo";

export const metadata: Metadata = pageMeta(
  "Methodology — how figures are calculated",
  METHODOLOGY_META_DESCRIPTION,
  "/methodology"
);

const METHODOLOGY_FAQ = [
  {
    q: "Are Brent and WTI prices on this site live exchange ticks?",
    a: "No. Brent (EIA RBRTE), WTI (RWTC) and Henry Hub (RNGWHHD) are official EIA daily spot prints, published on EIA's weekly cadence and shown with their trade date. They are delayed public data, not live prices.",
  },
  {
    q: "How is a COT crowding Z-score calculated?",
    a: "Managed-money net position from the CFTC or ICE report is expressed as a Z-score against its own trailing 52-week mean and standard deviation. A reading of −2σ means positioning is two standard deviations below its one-year average. It is not a forecast.",
  },
  {
    q: "What does a Delayed badge mean?",
    a: "Delayed values stay visible and are badged “Delayed — last verified [date]”. They are never hidden, backfilled with an estimate, or presented as current.",
  },
];

const SECTIONS: { title: string; body: string[] }[] = [
  {
    title: "The rule behind every number",
    body: [
      "Every figure on this site comes from a named public source — principally the U.S. Energy Information Administration (EIA), the CFTC and ICE Futures Europe Commitments of Traders reports, JODI-Oil, the UK North Sea Transition Authority (NSTA), the Federal Reserve via FRED, and the GDELT Project. Each card shows its source, the date the data itself describes, when we last verified it, the next official release, and whether it is current or delayed against its stated cadence.",
      "Delayed values stay visible and are badged “Delayed — last verified [date]”. They are never hidden, backfilled with an estimate, or presented as current.",
    ],
  },
  {
    title: "Prices: delayed official prints, not live ticks",
    body: [
      "Brent (EIA series RBRTE), WTI (RWTC) and Henry Hub (RNGWHHD) are official EIA daily spot prints, published on EIA's weekly cadence and shown with their exact trade date. They are not exchange ticks and must not be used as live prices.",
      "Licensed marks that we do not hold a licence for — live ICE futures, TTF, NBP, Platts Dubai and JKM assessments among them — are deliberately not shown and are never fabricated or reverse-engineered from other data.",
    ],
  },
  {
    title: "Homepage barrel reading: a scored direction, not a price target",
    body: [
      "The homepage shows the latest delayed EIA Brent and WTI spot prints, then a rules-based reading for the next weekly Brent move. The reading is dated to the latest EIA commercial-crude stock week. Five votes are counted, and each uses only prints dated on or before that week: US commercial crude against its five-year same-week average, Cushing crude against its five-year same-week average, Brent over the prior 20 prints, WTI over the prior 20 prints, and the week-on-week change in US commercial crude. Stocks below the average, a price rise, and a stock draw each vote higher. The majority decides. A tie is no call.",
      "The same rule is then scored on earlier stock weeks. A week counts only when Brent moved between that week and the next stock week. The homepage shows how many of those weeks the reading matched and how many it missed. The record is whatever that count is. It is not adjusted to force a winning rate. The reading is not a dollar forecast, not a certainty, and not investment advice.",
    ],
  },
  {
    title: "Positioning: 52-week COT Z-scores",
    body: [
      "For each Commitments of Traders contract we take managed-money net position (long minus short) from the CFTC or ICE report and express it as a Z-score against its own trailing 52-week mean and standard deviation. CFTC now publishes twice a week; ICE remains weekly. A reading of −2σ means positioning is two standard deviations below its one-year average — unusually short by recent standards, not a forecast.",
      "WTI and Brent Z-scores are only compared when both legs share the same report date. When the dates differ, the page says so instead of implying a spread.",
    ],
  },
  {
    title: "Stocks: five-year bands and the adjustment factor",
    body: [
      "The EIA Weekly Petroleum Status Report band shows commercial crude stocks against the range and average of the same week over the previous five years, with an ex-COVID toggle that excludes 2020–2021 so pandemic-era builds do not distort the baseline.",
      "The adjustment factor (EIA series WCRNTUS2, “unaccounted-for crude oil”) is the balancing item EIA itself publishes when measured supply and disposition do not reconcile. We show it with a four-week mean because single-week prints are noisy; a large persistent value usually means timing or measurement differences in the underlying survey, not hidden barrels.",
    ],
  },
  {
    title: "OPEC spare capacity: effective, not nameplate",
    body: [STEO_SPARE_CAPACITY_METHODOLOGY_NOTE],
  },
  {
    title: "News coverage: a count, not a risk rating",
    body: [
      "The supply-route card divides the share of worldwide online news matching a fixed keyword list (Strait of Hormuz, Bab el-Mandeb, Red Sea tanker, OPEC quota, Suez Canal, Libya oilfield) over the last 24 hours by the same share over the last seven days, using the GDELT Project DOC 2.0 API. It counts coverage. It does not measure risk, outages or barrels.",
    ],
  },
  {
    title: "Watchlist: factual coverage, re-verified on a cycle",
    body: [
      "Watchlist entries are factual summaries linked to primary filings (LSE RNS, SEC EDGAR, Oslo Børs, NSTA returns). Each entry shows when it was manually verified and its next review date on a six-week cycle; entries past that date are flagged. Nothing on the watchlist is a recommendation to buy, sell or hold any security.",
    ],
  },
  {
    title: "Corrections",
    body: [
      "Errors are corrected visibly, never silently: what was wrong, what it changed to, and when. Agency revisions (for example an EIA restatement) are labelled as the agency's revision, not disguised as our calculation. See the corrections policy for how to report an error.",
    ],
  },
];

export default function MethodologyPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Dataset",
          name: "The Crude Oracle methodology for derived oil-market figures",
          description:
            "How COT Z-scores, ex-COVID stock bands, the EIA adjustment factor and OPEC spare capacity are calculated from named public sources.",
          url: `${SITE.url}/methodology`,
          dateModified: "2026-12-26",
          isAccessibleForFree: true,
          creator: { "@id": `${SITE.url}/#organization` },
          license: `${SITE.url}/data-sources`,
          citation: [
            "https://www.eia.gov/opendata/",
            "https://www.eia.gov/petroleum/supply/weekly/",
            "https://publicreporting.cftc.gov/d/72hh-3qpy",
            "https://www.ice.com/report/122",
          ],
        }}
      />
      <PageHeader
        eyebrow="Trust"
        title="Methodology"
        intro="How every derived figure on The Crude Oracle is calculated, what is deliberately not shown, and how freshness is labelled — so any reader can audit the numbers back to the primary source."
      />
      <div className="container-site py-10">
        <div className="prose-dark max-w-3xl">
          {SECTIONS.map((section) => (
            <section key={section.title}>
              <h2>{section.title}</h2>
              {section.body.map((paragraph) => (
                <p key={paragraph.slice(0, 48)}>{paragraph}</p>
              ))}
            </section>
          ))}
          <p>
            Primary sources and series IDs are listed on the <Link href="/data-sources">data sources</Link> page.
            Errors can be reported under the <Link href="/corrections">corrections policy</Link>. Who is accountable
            for the site is on the <Link href="/about">about page</Link>.
          </p>
        </div>
        <div className="mt-10">
          <FAQ items={METHODOLOGY_FAQ} />
        </div>
        <div className="mt-10">
          <DisclaimerBlock />
        </div>
      </div>
    </>
  );
}
