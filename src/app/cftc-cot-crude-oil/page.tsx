import type { Metadata } from "next";
import FAQ from "@/components/FAQ";
import JsonLd from "@/components/JsonLd";
import ModuleLanding, { ChartPending } from "@/components/modules/ModuleLanding";
import DualCotChart from "@/components/charts/DualCotChart";
import { getGlobalPositioningFeed } from "@/lib/cot-positioning";
import { MODULE_LANDINGS } from "@/lib/module-landings";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/lib/site";
import { formatLongDate } from "@/lib/daily-note";

const CFTC_COT_URL = "https://www.cftc.gov/MarketReports/CommitmentsofTraders/index.htm";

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
  const historyDates = (wti?.history ?? []).map((point) => point.date).filter(Boolean).sort();
  const coverageStart = historyDates[0];
  const coverageEnd = historyDates[historyDates.length - 1] ?? wti?.report_date ?? feed.as_of;
  const temporalCoverage =
    coverageStart && coverageEnd && coverageStart !== coverageEnd
      ? `${coverageStart}/${coverageEnd}`
      : coverageEnd;
  const reportDate = wti?.report_date ?? feed.as_of;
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
          temporalCoverage,
          isAccessibleForFree: true,
          creator: {
            "@type": "Organization",
            name: "U.S. Commodity Futures Trading Commission",
            url: "https://www.cftc.gov/",
          },
          publisher: { "@id": `${SITE.url}/#organization` },
          license: `${SITE.url}/data-sources`,
          variableMeasured: [
            {
              "@type": "PropertyValue",
              name: "Managed-money long",
              unitText: "contracts",
              ...(wti ? { value: wti.managed_money_long } : {}),
            },
            {
              "@type": "PropertyValue",
              name: "Managed-money short",
              unitText: "contracts",
              ...(wti ? { value: wti.managed_money_short } : {}),
            },
            {
              "@type": "PropertyValue",
              name: "Managed-money net",
              unitText: "contracts",
              ...(wti ? { value: wti.managed_money_net } : {}),
            },
          ],
        }}
      />
      <ModuleLanding
        page={page}
        chart={chart}
        lead={
          <p className="text-sm leading-relaxed text-steel-300">
            Official source:{" "}
            <a
              href={CFTC_COT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold text-gold-400 underline hover:text-gold-300"
            >
              CFTC Commitments of Traders
            </a>
            {reportDate ? `. Report date ${formatLongDate(reportDate)}.` : "."} Delayed public data. Not financial
            advice.
          </p>
        }
      />
      <div className="container-site pb-10">
        <FAQ
          items={[
            {
              q: "What COT figures does this page show?",
              a: "NYMEX WTI managed-money long, short and net positions from the CFTC Disaggregated Commitments of Traders report, with the report date. The figures are delayed weekly public data, not a live futures tape.",
            },
            {
              q: "What is managed-money net positioning?",
              a: "Managed-money net is the managed-money long contracts minus the managed-money short contracts in the CFTC Disaggregated COT report. A positive net means more reported longs than shorts. It describes the published futures book. It is not a forecast or a trading signal.",
            },
            {
              q: "When does CFTC release the report?",
              a: "From mid-December 2026 CFTC publishes twice a week: Wednesday for the previous Monday, and Friday for the previous Wednesday, at 3:30 p.m. US Eastern, or later when CFTC's published schedule records a holiday delay. Each print is as of the CFTC report date shown.",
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
