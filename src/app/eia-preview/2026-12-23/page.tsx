import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import PresentedBy from "@/components/PresentedBy";
import SubscribeCTA from "@/components/SubscribeCTA";
import { EIA_PREVIEW_META_DESCRIPTION } from "@/lib/meta-copy";
import { pageMeta } from "@/lib/seo";

export const metadata: Metadata = pageMeta(
  "Pre-EIA one-pager — 23 December 2026",
  EIA_PREVIEW_META_DESCRIPTION,
  "/eia-preview/2026-12-23"
);

/**
 * Dated pre-release reconciliation for the WPSR due 15:30 GMT, 23 Dec 2026
 * (week ending 18 Dec 2026). Prepared 23 Dec 2026, before the release.
 * Every figure is labelled by source and vintage. API is an industry
 * estimate reported second-hand; consensus figures are survey averages;
 * the five-year seasonal is a historical average, not a forecast.
 * Post-EIA update: replace the "awaited" actual column from the official
 * release, keep this preview table intact, and add a surprise-vs-consensus
 * and surprise-vs-seasonal line. Do not edit the preview figures after the
 * release — corrections go through /corrections.
 */

const SOURCES = {
  api: {
    label: "API estimate via OilPrice, published 22 Dec 2026 22:00 GMT",
    href: "https://oilprice.com/Latest-Energy-News/World-News/US-Petroleum-Inventories-See-Big-Gains.html",
  },
  dowJones: {
    label: "Wall Street Journal survey via Dow Jones / Morningstar, 22 Dec 2026 17:44 GMT",
    href: "https://www.morningstar.com/news/dow-jones/202612224336/analysts-see-weekly-decline-in-us-crude-oil-inventories",
  },
  reuters: {
    label: "Reuters poll via Euronext, 22 Dec 2026 08:33 GMT",
    href: "https://live.euronext.com/en/financial-news/oil-prices-little-changed-rising-supply-middle-east-offsets-shipping-risks",
  },
  seasonal: {
    label: "Oil Market Brief inventory preview, published 22 Dec 2026 21:30 GMT (EIA history)",
    href: "https://www.oilmarketbrief.com/oil-inventory-preview-2026-12-18/",
  },
  eia: {
    label: "EIA Weekly Petroleum Status Report, week ending 11 Dec 2026, released 16 Dec 2026",
    href: "https://ir.eia.gov/wpsr/overview.pdf",
  },
  cftc: {
    label: "CFTC Commitments of Traders, positions as of 16 Dec 2026, released 18 Dec 2026",
    href: "https://futuresbench.com/cot/crude-oil/",
  },
} as const;

type Row = {
  series: string;
  api: string;
  consensus: string;
  seasonal: string;
  lastEiaLevel: string;
  actual: string;
};

const ROWS: Row[] = [
  {
    series: "Commercial crude (ex-SPR)",
    api: "+2.484",
    consensus: "−1.0 (WSJ survey avg); −0.3 (Reuters poll)",
    seasonal: "−2.3",
    lastEiaLevel: "422.5 (11 Dec)",
    actual: "+0.828, to 423.3",
  },
  {
    series: "Gasoline",
    api: "+4.056",
    consensus: "+1.6 (WSJ survey avg)",
    seasonal: "+3.1",
    lastEiaLevel: "226.3 (11 Dec)",
    actual: "+0.9, to 227.2",
  },
  {
    series: "Distillate",
    api: "+3.798",
    consensus: "+1.0 (WSJ survey avg)",
    seasonal: "0.0",
    lastEiaLevel: "113.3 (11 Dec)",
    actual: "+1.7, to 115.0",
  },
  {
    series: "Cushing, Oklahoma",
    api: "+1.7",
    consensus: "not surveyed in sources checked",
    seasonal: "+0.9",
    lastEiaLevel: "24.2 (11 Dec)",
    actual: "+1.2, to 25.5",
  },
  {
    series: "Strategic Petroleum Reserve",
    api: "−3.7, to 259.4",
    consensus: "not surveyed in sources checked",
    seasonal: "n/a — policy-driven, no seasonal norm",
    lastEiaLevel: "263.1 (11 Dec)",
    actual: "−3.7, to 259.4",
  },
];

function SourceLink({ source }: { source: { label: string; href: string } }) {
  return (
    <a href={source.href} target="_blank" rel="noopener noreferrer" className="underline hover:text-gold-400">
      {source.label}
    </a>
  );
}

export default function PreEiaOnePagerPage() {
  return (
    <>
      <PageHeader
        eyebrow="EIA one-pager · 23 December 2026 · updated 27 December 2026"
        title="After the EIA print: API vs consensus vs seasonal vs actual"
        intro="The EIA Weekly Petroleum Status Report for the week ending 18 December 2026 was released 23 December at 15:30 London time. This page keeps the original pre-release reconciliation intact and adds the official actuals, scored against consensus and seasonal. Preview prepared 23 December 2026; actuals and corrections added 27 December 2026. No live prices. Not trading advice."
      />
      <div className="container-site py-10">
        <PresentedBy location="pre-eia-one-pager-2026-12-23" />

        <section aria-labelledby="bottom-line-h" className="mt-8">
          <h2 id="bottom-line-h" className="h2">The bottom line in 60 seconds</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-steel-300">
            The API estimate points to a surprise crude build (+2.484 million barrels) in a week when analysts
            expected a draw (−1.0 million on the Wall Street Journal survey average; −0.3 million on a Reuters poll)
            and the five-year seasonal pattern is a −2.3 million draw. If EIA confirms API, the print would sit
            about 4.8 million barrels above the seasonal norm. The official EIA figure is the arbiter — API and EIA
            methodology differ, and the direction has flipped before. That uncertainty is the story of this release.
          </p>
        </section>

        <section aria-labelledby="actuals-h" className="mt-8 rounded-lg border border-brass/40 p-5">
          <h2 id="actuals-h" className="h2">What actually printed — added 27 December 2026</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-steel-300">
            EIA reported commercial crude (ex-SPR) up 0.828 million barrels to 423.3 million in the week ending
            18 December 2026 — a +1.59 million surprise versus the corrected Reuters poll (−0.764 million; see
            corrections note below), +1.83 million versus the WSJ survey average (−1.0 million) and +3.13 million
            versus the five-year seasonal change (−2.3 million). Gasoline rose 0.9 million to 227.2 million and
            distillate 1.7 million to 115.0 million, well below the API product builds. Cushing rose 1.2 million to
            25.5 million. Refinery utilisation was 98.2% and crude production 14.194 million barrels per day.
            Source: EIA Weekly Petroleum Status Report, week ending 18 December 2026, released 23 December 2026
            15:30 GMT — <a href="https://ir.eia.gov/wpsr/overview.pdf" target="_blank" rel="noopener noreferrer" className="underline hover:text-gold-400">ir.eia.gov/wpsr/overview.pdf</a>.
          </p>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-steel-300">
            SPR reconciliation: the SPR fell 3.7 million to 259.4 million, so total crude stocks (commercial + SPR)
            fell 2.8 million to 682.8 million despite the commercial build. Headline build ≠ total-stock build —
            partly a transfer between tanks. Stocks moved back above the 422.5 million key level below. Neither
            preview scenario held cleanly: API had the crude direction right but overshot, and products did not
            confirm its bearish build.
          </p>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-steel-300">
            <strong className="text-white">Corrections note, 27 December 2026:</strong> the preview below printed the
            Reuters poll crude expectation as −0.3 million barrels. Reuters&apos; own post-release report put its poll
            at −0.764 million. The preview figures are left unedited, as promised; use −0.764 million for any
            surprise calculation. We should have cross-checked the poll figure against a second source before
            publication.
          </p>
        </section>

        <section aria-labelledby="table-h" className="mt-10">
          <h2 id="table-h" className="h2">Week ending 18 December 2026 — expected vs actual changes, million barrels</h2>
          <div className="mt-4 overflow-x-auto rounded-lg border border-ink-700">
            <table className="table-dark min-w-[760px]">
              <caption className="sr-only">
                API estimate, analyst consensus and five-year seasonal change for the week ending 18 December 2026,
                with the last official EIA stock level
              </caption>
              <thead>
                <tr>
                  <th scope="col">Series</th>
                  <th scope="col">API estimate (industry, reported)</th>
                  <th scope="col">Analyst consensus (survey)</th>
                  <th scope="col">5-year seasonal avg change</th>
                  <th scope="col">Last EIA level</th>
                  <th scope="col">EIA actual</th>
                </tr>
              </thead>
              <tbody>
                {ROWS.map((row) => (
                  <tr key={row.series}>
                    <th scope="row" className="font-medium text-steel-200">{row.series}</th>
                    <td className="num whitespace-nowrap text-white">{row.api}</td>
                    <td>{row.consensus}</td>
                    <td className="num whitespace-nowrap">{row.seasonal}</td>
                    <td className="num whitespace-nowrap">{row.lastEiaLevel}</td>
                    <td className="num whitespace-nowrap text-white">{row.actual}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <ul className="mt-3 max-w-3xl list-disc space-y-1 pl-5 text-xs leading-relaxed text-steel-400">
            <li>API column: <SourceLink source={SOURCES.api} />. An estimate, not an official count.</li>
            <li>Consensus column: <SourceLink source={SOURCES.dowJones} /> (average of eight analysts; range +0.98 to −2.6 for crude) and <SourceLink source={SOURCES.reuters} /> (average of four analysts, crude only).</li>
            <li>Seasonal column: <SourceLink source={SOURCES.seasonal} />. A historical average for this calendar week, not a forecast.</li>
            <li>Last EIA level column: <SourceLink source={SOURCES.eia} />.</li>
          </ul>
        </section>

        <section aria-labelledby="key-level-h" className="mt-10">
          <h2 id="key-level-h" className="h2">One key level: 422.5 million barrels</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-steel-300">
            US commercial crude stocks excluding the SPR stood at 422.5 million barrels in the week ending
            11 December 2026, down 2.1 million on the week and about 1% below the five-year average (EIA, released
            16 December). An API-sized build would lift stocks back above that level and narrow the deficit to the
            five-year average; a consensus-sized draw would keep the deficit story intact. Gasoline was 2% above its
            five-year average and distillate 5% below in the same EIA report — distillate is the tight leg if product
            builds disappoint.
          </p>
        </section>

        <section aria-labelledby="spr-h" className="mt-10">
          <h2 id="spr-h" className="h2">SPR reconciliation: commercial vs total</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-steel-300">
            In the last official report the SPR held 263.1 million barrels (week ending 11 December, down 4.0 million
            on the week), so total US crude stocks were 685.6 million barrels (422.5 commercial + 263.1 SPR). The API
            estimate has a further 3.7 million barrels leaving the SPR in the week ending 18 December, taking it to
            259.4 million — reported as the lowest in Department of Energy records dating to 1982. Read the two series
            together: a commercial build alongside an SPR draw is partly a transfer between tanks, not purely new
            supply. The net total change is the cleaner balance signal, and it is shown every week on our{" "}
            <Link href="/eia-weekly" className="underline hover:text-gold-400">EIA weekly page</Link>.
          </p>
        </section>

        <section aria-labelledby="positioning-h" className="mt-10">
          <h2 id="positioning-h" className="h2">Positioning backdrop: crowded-short end</h2>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-steel-300">
            Managed money was net short 645 WTI futures contracts as of 16 December 2026 (CFTC, released
            18 December), around the 6th percentile of its trailing 52-week range — the crowded-short end, with little
            net length to liquidate. Positioning is a backdrop, not a forecast: it describes who is exposed to a
            surprise, not which way prices move. Source: <SourceLink source={SOURCES.cftc} />. Holiday timing may
            shift the next CFTC release; treat the next date as unconfirmed until CFTC confirms it.
          </p>
        </section>

        <section aria-labelledby="scenarios-h" className="mt-10">
          <h2 id="scenarios-h" className="h2">If X, then Y — scenario framing, not advice</h2>
          <ul className="mt-2 max-w-3xl list-disc space-y-2 pl-5 text-sm leading-relaxed text-steel-300">
            <li>
              If EIA confirms the API build (crude and large product builds), then the US balance contradicts the
              geopolitical premium in recent headlines, and product stocks versus their five-year averages become the
              tight leg to watch.
            </li>
            <li>
              If EIA instead prints a draw near consensus or seasonal, then API was the outlier this week, and
              narrative plus thin, crowded-short positioning dominate into the Christmas close.
            </li>
            <li>
              Either way, compare the actual against both benchmarks — consensus and seasonal — not against zero.
              A small draw can still be a bearish surprise in a week that normally draws 2.3 million.
            </li>
          </ul>
        </section>

        <section aria-labelledby="unknowns-h" className="mt-10">
          <h2 id="unknowns-h" className="h2">What we do not know</h2>
          <ul className="mt-2 max-w-3xl list-disc space-y-2 pl-5 text-sm leading-relaxed text-steel-300">
            <li>How much of the SPR draw reflects transfers versus releases, and whether product builds follow in the next print — not stated in the release checked.</li>
            <li>Whether API&apos;s sample this week matches EIA&apos;s survey. The two methodologies differ and weekly direction has flipped before.</li>
            <li>Attack damage and any actual flow disruption behind recent Middle East shipping headlines — unconfirmed at the time of writing, and not quantified here.</li>
            <li>Holiday-shifted release timing for the next CFTC report — calendars conflict; labelled unconfirmed.</li>
          </ul>
          <p className="mt-3 max-w-3xl text-xs text-steel-400">
            Actuals added 27 December 2026; preview figures left unedited except through the corrections note above. Standing weekly detail:{" "}
            <Link href="/eia-weekly" className="underline hover:text-gold-400">EIA weekly</Link>,{" "}
            <Link href="/cftc-cot-crude-oil" className="underline hover:text-gold-400">CFTC positioning</Link>,{" "}
            <Link href="/methodology" className="underline hover:text-gold-400">methodology</Link>.
          </p>
        </section>

        <div className="mt-10">
          <SubscribeCTA />
        </div>
        <div className="mt-10">
          <DisclaimerBlock />
        </div>
      </div>
    </>
  );
}
