import type { Metadata } from "next";
import FAQ from "@/components/FAQ";
import JsonLd from "@/components/JsonLd";
import ModuleLanding, { ChartPending } from "@/components/modules/ModuleLanding";
import SpreadHistoryChart from "@/components/charts/SpreadHistoryChart";
import { getCurveFeed, type CurveFeed } from "@/lib/curve";
import { EIA_SPOT_CADENCE } from "@/lib/daily-note";
import { MODULE_LANDINGS } from "@/lib/module-landings";
import { formatPriceDate } from "@/lib/price-stamp";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/lib/site";

const page = MODULE_LANDINGS.spread;

const EIA_SPOT_TABLE = "https://www.eia.gov/dnav/pet/pet_pri_spt_s1_d.htm";
const EIA_OPEN_DATA = "https://www.eia.gov/opendata/";

export const revalidate = 7200;

export const metadata: Metadata = pageMeta(page.title, page.description, page.path);

const SPREAD_FAQ = [
  {
    q: "How is the Brent–WTI spread calculated?",
    a: "The spread is Europe Brent spot (EIA series RBRTE) minus Cushing WTI spot (EIA series RWTC) on shared trade dates, in US dollars per barrel. A date that one series does not print is left out. Nothing is filled forward.",
  },
  {
    q: "Are these live futures prices?",
    a: "No. These are delayed official EIA spot prints, not live ICE or NYMEX ticks. They are informational research only and not financial advice.",
  },
  {
    q: "How often does the spread update?",
    a: "EIA publishes a price for each trading day and releases the new batch once a week alongside the Weekly Petroleum Status Report, typically on Wednesdays, or on Thursdays after a US federal holiday. The date on the print is the trade date, which is often several days behind that weekly release.",
  },
];

function money(value: number): string {
  return `$${value.toFixed(2)}`;
}

function spreadHistoryBounds(feed: CurveFeed | null): { start: string; end: string } | null {
  const dates = (feed?.history ?? []).flatMap((row) => (typeof row.brent_wti === "number" ? [row.date] : []));
  if (!dates.length) return feed?.latestBrentWti ? { start: feed.latestBrentWti.date, end: feed.latestBrentWti.date } : null;
  return { start: dates[0], end: dates[dates.length - 1] };
}

function LatestPrintSummary({ feed }: { feed: CurveFeed | null }) {
  const print = feed?.latestBrentWti ?? null;
  return (
    <section aria-labelledby="latest-print-h" className="card" data-speakable="summary">
      <h2 id="latest-print-h" className="h2">
        Latest Print Summary
      </h2>
      {print ? (
        <p className="mt-3 text-sm leading-relaxed text-steel-300">
          The latest delayed EIA spot spread is{" "}
          <strong className="text-white">
            {print.spread >= 0 ? "+" : ""}
            {money(print.spread)}/bbl
          </strong>{" "}
          on trade date <strong className="text-white">{formatPriceDate(print.date)}</strong>. That figure is Europe
          Brent (<code className="font-mono text-brass">RBRTE</code>) {money(print.brent)} minus Cushing WTI (
          <code className="font-mono text-brass">RWTC</code>) {money(print.wti)} on that shared trade date.
        </p>
      ) : (
        <p className="mt-3 text-sm leading-relaxed text-steel-300">
          The latest delayed EIA Brent–WTI spot spread is not loaded, so no figure is shown. The spread is Europe Brent
          (<code className="font-mono text-brass">RBRTE</code>) minus Cushing WTI (
          <code className="font-mono text-brass">RWTC</code>) on shared trade dates.
        </p>
      )}
      <p className="mt-3 text-sm leading-relaxed text-steel-400">
        {EIA_SPOT_CADENCE} Official tables:{" "}
        <a href={EIA_SPOT_TABLE} className="text-brass underline" target="_blank" rel="noopener noreferrer">
          EIA daily petroleum spot prices
        </a>{" "}
        and{" "}
        <a href={EIA_OPEN_DATA} className="text-brass underline" target="_blank" rel="noopener noreferrer">
          EIA Open Data
        </a>
        .
      </p>
      <p className="mt-3 text-xs leading-relaxed text-steel-500">
        Delayed official public data. Informational research only, not financial advice.
      </p>
    </section>
  );
}

export default async function BrentWtiSpreadPage() {
  const feed = await getCurveFeed();
  const rows = (feed?.history ?? []).flatMap((row) =>
    typeof row.brent_wti === "number" ? [{ date: row.date, brent_wti: row.brent_wti }] : []
  );
  const print = feed?.latestBrentWti ?? null;
  const bounds = spreadHistoryBounds(feed);
  const chart =
    rows.length >= 2 ? (
      <SpreadHistoryChart rows={rows} />
    ) : (
      <ChartPending title="Brent minus WTI — EIA daily spot" />
    );
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Dataset",
          name: "Brent–WTI crude oil spot spread (EIA daily spot)",
          description:
            "Delayed Europe Brent (RBRTE) minus Cushing WTI (RWTC) spot spread in USD per barrel, calculated on shared EIA trade dates. Official public prints released in EIA's weekly batch with the Weekly Petroleum Status Report. Informational research only, not financial advice.",
          url: `${SITE.url}/brent-wti-spread`,
          ...(feed?.fetchedAt ? { dateModified: feed.fetchedAt } : {}),
          ...(bounds ? { temporalCoverage: `${bounds.start}/${bounds.end}` } : {}),
          isAccessibleForFree: true,
          creator: {
            "@type": "Organization",
            name: "U.S. Energy Information Administration",
            url: "https://www.eia.gov/",
          },
          publisher: { "@id": `${SITE.url}/#organization` },
          license: `${SITE.url}/data-sources`,
          isBasedOn: EIA_OPEN_DATA,
          citation: [EIA_SPOT_TABLE, EIA_OPEN_DATA],
          variableMeasured: [
            {
              "@type": "PropertyValue",
              name: "Europe Brent crude oil spot price FOB",
              propertyID: "RBRTE",
              unitText: "USD/bbl",
              measurementTechnique: "EIA Open Data API v2 (petroleum/pri/spt)",
              ...(print ? { value: print.brent } : {}),
            },
            {
              "@type": "PropertyValue",
              name: "Cushing, OK WTI crude oil spot price FOB",
              propertyID: "RWTC",
              unitText: "USD/bbl",
              measurementTechnique: "EIA Open Data API v2 (petroleum/pri/spt)",
              ...(print ? { value: print.wti } : {}),
            },
            {
              "@type": "PropertyValue",
              name: "Brent–WTI crude oil spot spread",
              propertyID: "RBRTE-RWTC",
              unitText: "USD/bbl",
              ...(print ? { value: print.spread } : {}),
            },
          ],
        }}
      />
      <ModuleLanding page={page} lead={<LatestPrintSummary feed={feed} />} chart={chart} />
      <div className="container-site pb-10">
        <FAQ items={SPREAD_FAQ} />
      </div>
    </>
  );
}
