import type { Metadata } from "next";
import Link from "next/link";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import FAQ from "@/components/FAQ";
import JsonLd from "@/components/JsonLd";
import JodiFlowChart from "@/components/charts/JodiFlowChart";
import { getGlobalInventoriesFeed } from "@/lib/global-inventories";
import { jodiSummary, jodiTableRows } from "@/lib/jodi-table";
import { MODULE_LANDINGS } from "@/lib/module-landings";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/lib/site";

const page = MODULE_LANDINGS.jodi;

export const revalidate = 7200;

export const metadata: Metadata = pageMeta(page.title, page.description, page.path);

const JODI_FAQ = [
  {
    q: "What does N/R mean on this JODI table?",
    a: "N/R means the economy did not report that figure in the stored JODI-Oil file. Missing submissions are not estimated, interpolated or filled from another month. A reported zero stays zero.",
  },
  {
    q: "Why can one economy show an earlier month than the file as-of date?",
    a: "JODI publishes the latest submitted month for each series. If a country has not submitted the file month, the table keeps that country's own period rather than carrying the file date across every row.",
  },
  {
    q: "Where does this JODI-Oil data come from?",
    a: "The figures come from the JODI-Oil World Database at https://www.jodidata.org/oil/, published by the IEF with the IEA, OPEC, APEC, Eurostat and the UN Statistics Division. They are delayed monthly national statistics, not a live feed, and not financial advice.",
  },
];

export default function JodiOilGlobalSupplyDemandPage() {
  const feed = getGlobalInventoriesFeed();
  const rows = jodiTableRows(feed);
  const summary = jodiSummary(feed);
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Dataset",
          name: "JODI-Oil global supply and demand",
          description: summary,
          url: `${SITE.url}${page.path}`,
          temporalCoverage: feed.as_of,
          dateModified: feed.fetched_utc,
          isAccessibleForFree: true,
          creator: { "@type": "Organization", name: feed.source_name, url: feed.source_url },
          publisher: { "@id": `${SITE.url}/#organization` },
          license: `${SITE.url}/data-sources`,
          citation: feed.source_url,
        }}
      />
      <div className="border-b border-ink-700 bg-ink-900">
        <div className="container-site py-6 sm:py-8">
          <p className="eyebrow">{page.eyebrow}</p>
          <h1 className="mt-2 text-2xl font-bold tracking-tight text-white sm:text-3xl">{page.h1}</h1>
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-ink-secondary">{summary}</p>
          <p className="mt-2 text-sm text-ink-secondary">
            Official source:{" "}
            <a
              href="https://www.jodidata.org/oil/"
              className="text-brass underline"
              target="_blank"
              rel="noopener noreferrer"
            >
              JODI-Oil World Database
            </a>
            . Also see the{" "}
            <Link href="/tools/global-inventories" className="text-brass underline">
              4-hub global inventories tracker
            </Link>
            .
          </p>
        </div>
      </div>
      <div className="container-site space-y-10 py-8">
        <section aria-label={page.h1}>
          <JodiFlowChart rows={rows} asOf={feed.as_of} source={feed.source_name} />
        </section>
        <article className="prose-dark max-w-3xl border-t border-ink-700 pt-8">
          <h2>{page.editorial.heading}</h2>
          {page.editorial.paragraphs.map((paragraph, index) => (
            <p key={index}>
              {paragraph.map((part, partIndex) =>
                part.type === "link" ? (
                  <Link key={partIndex} href={part.href}>
                    {part.value}
                  </Link>
                ) : (
                  <span key={partIndex}>{part.value}</span>
                ),
              )}
            </p>
          ))}
        </article>
        <FAQ items={JODI_FAQ} />
        <DisclaimerBlock />
      </div>
    </>
  );
}
