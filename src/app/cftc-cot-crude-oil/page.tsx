import type { Metadata } from "next";
import FAQ from "@/components/FAQ";
import JsonLd from "@/components/JsonLd";
import ModuleLanding, { ChartPending } from "@/components/modules/ModuleLanding";
import DualCotChart from "@/components/charts/DualCotChart";
import { getGlobalPositioningFeed } from "@/lib/cot-positioning";
import { MODULE_LANDINGS } from "@/lib/module-landings";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/lib/site";

const page = MODULE_LANDINGS.cot;

export const revalidate = 7200;

export const metadata: Metadata = pageMeta(page.title, page.description, page.path);

export default function CftcCotCrudeOilPage() {
  const feed = getGlobalPositioningFeed();
  const wti = feed.contracts.find((contract) => contract.id === "cftc-wti");
  const chart =
    wti && wti.history.length >= 2 ? (
      <DualCotChart contracts={[wti]} />
    ) : (
      <ChartPending title="NYMEX WTI managed money — CFTC COT" />
    );
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Dataset",
          name: "CFTC COT crude oil positioning",
          description:
            "CFTC Disaggregated Commitments of Traders managed-money positioning for NYMEX WTI crude oil, released twice weekly on Wednesday and Friday, with delayed public report dates.",
          url: `${SITE.url}/cftc-cot-crude-oil`,
          dateModified: feed.as_of,
          temporalCoverage: wti?.report_date ?? feed.as_of,
          isAccessibleForFree: true,
          creator: {
            "@type": "Organization",
            name: "U.S. Commodity Futures Trading Commission",
            url: "https://www.cftc.gov/",
          },
          publisher: { "@id": `${SITE.url}/#organization` },
          license: `${SITE.url}/data-sources`,
        }}
      />
      <ModuleLanding page={page} chart={chart} />
      <div className="container-site pb-10">
        <FAQ
          items={[
            {
              q: "What COT figures does this page show?",
              a: "NYMEX WTI managed-money long, short and net positions from the CFTC Disaggregated Commitments of Traders report, with the report date. The figures are delayed weekly public data, not a live futures tape.",
            },
            {
              q: "Is this a trading recommendation?",
              a: "No. The chart describes published positioning. It is not financial advice and not a recommendation to buy, sell or hold any commodity or derivative.",
            },
          ]}
        />
      </div>
    </>
  );
}
