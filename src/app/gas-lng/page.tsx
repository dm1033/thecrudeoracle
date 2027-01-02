import type { Metadata } from "next";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import { getPublishedPrices } from "@/lib/published-prices";
import { priceFigureShown } from "@/lib/price-stamp";
import { getGlobalPositioningFeed, regimeLabel } from "@/lib/cot-positioning";
import { monthLabel } from "@/lib/desk-vintage";
import { getNstaUkcsFeed } from "@/lib/nsta-ukcs";
import PageHeader from "@/components/PageHeader";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import SubscribeCTA from "@/components/SubscribeCTA";
import MarketCard from "@/components/MarketCard";
import FAQ from "@/components/FAQ";
import JsonLd from "@/components/JsonLd";
import { HenryHubChart } from "@/components/charts/Charts";
import UnlicensedMarks from "@/components/UnlicensedMarks";
import PresentedBy from "@/components/PresentedBy";
import { EIA_SERIES } from "@/lib/eia";
import { SITE } from "@/lib/site";

export const metadata: Metadata = pageMeta(
  "Henry Hub, LNG & UKCS Gas Monitor",
  "U.S. EIA Henry Hub natural gas spot (RNGWHHD), CFTC Henry Hub COT positioning Z-score, oil thermal barrel parity, and UK NSTA domestic gas basin output.",
  "/gas-lng"
);

const FAQ_REST = [
  {
    q: "Why are UK NBP and Dutch TTF spot futures not displayed on this page?",
    a: "UK NBP and Dutch TTF are proprietary ICE exchange contracts requiring a commercial redistribution licence. We publish U.S. EIA Henry Hub (public domain), CFTC Henry Hub COT positioning, and UK NSTA PPRS domestic offshore gas production (UK Open Government Licence v3.0). This page does not show an NBP or TTF price.",
  },
  {
    q: "What is oil-equivalent thermal barrel parity for Henry Hub?",
    a: "One barrel of crude oil contains approximately 5.8 MMBtu of thermal energy. Multiplying Henry Hub ($/MMBtu) by 5.8 converts U.S. pipeline gas into $/boe thermal equivalence to measure the structural energy discount of North American gas versus Brent and WTI liquids.",
  },
];

export const revalidate = 7200;

export default async function GasLngPage() {
  const [feed, cotFeed, nsta] = await Promise.all([
    getPublishedPrices(),
    Promise.resolve(getGlobalPositioningFeed()),
    Promise.resolve(getNstaUkcsFeed()),
  ]);

  const hhRow = feed.prices.find((p) => p.ticker === "HH") ?? null;
  const hhShown = hhRow && priceFigureShown(hhRow) ? hhRow : null;
  const gas = hhShown ? [hhShown] : [];
  const hhSpot = hhShown?.price ?? null;
  const wtiSpot = feed.prices.find((p) => p.ticker === "WTI")?.price ?? null;
  const hhThermalBoe = hhSpot != null && hhSpot > 0 ? hhSpot * 5.8 : null;
  const hhCot = cotFeed.contracts.find((c) => c.id === "cftc-ng");
  const month = monthLabel(nsta.summary.period || nsta.as_of);
  const sns = nsta.basins.find((basin) => basin.basin_code === "SNS");
  const faq = [
    FAQ_REST[0],
    {
      q: "How much natural gas does the UK Continental Shelf produce domestically?",
      a: `Per NSTA PPRS on this page, UKCS gas output averaged ${nsta.summary.gas_mmscfd.toLocaleString("en-GB", { maximumFractionDigits: 2 })} MMscf/d across ${nsta.summary.active_fields} active fields in ${month}.${
        sns
          ? ` Southern North Sea in that file: ${sns.field_count} fields, ${sns.oil_kbd.toFixed(2)} kb/d oil and ${sns.gas_mmscfd.toFixed(2)} MMscf/d gas.`
          : ""
      }`,
    },
    FAQ_REST[1],
  ];
  const hhHistory = feed.henryHubHistory;
  const hhStart = hhHistory[0]?.date ?? null;
  const hhEnd = hhHistory.at(-1)?.date ?? hhShown?.last_updated.slice(0, 10) ?? null;
  const hhTemporal = hhStart && hhEnd ? `${hhStart}/${hhEnd}` : hhEnd;

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Dataset",
          name: "Henry Hub natural gas spot, CFTC positioning and UKCS gas output",
          description:
            "Delayed U.S. EIA Henry Hub daily natural gas spot (RNGWHHD) with the trade date, CFTC Henry Hub managed-money positioning, and UK NSTA PPRS domestic gas output. EU gas storage (GIE AGSI+) is currently unavailable; no storage figure is invented. UK NBP and Dutch TTF futures are not shown. Informational research only, not financial advice.",
          url: `${SITE.url}/gas-lng`,
          ...(hhShown?.last_updated || hhEnd ? { dateModified: hhShown?.last_updated ?? hhEnd } : {}),
          ...(hhTemporal ? { temporalCoverage: hhTemporal } : {}),
          isAccessibleForFree: true,
          creator: {
            "@type": "Organization",
            name: "U.S. Energy Information Administration",
            url: "https://www.eia.gov/",
          },
          publisher: { "@id": `${SITE.url}/#organization` },
          license: `${SITE.url}/data-sources`,
          isBasedOn: "https://www.eia.gov/opendata/",
          citation: [EIA_SERIES.HENRY_HUB_SPOT.sourcePageUrl, "https://www.eia.gov/opendata/"],
          variableMeasured: [
            {
              "@type": "PropertyValue",
              name: "Henry Hub natural gas spot price",
              propertyID: "RNGWHHD",
              unitText: "USD/MMBtu",
              measurementTechnique: "EIA Open Data API v2 (natural-gas/pri/fut)",
              ...(hhShown ? { value: hhShown.price } : {}),
            },
          ],
        }}
      />
      <PageHeader
        eyebrow="U.S. EIA · CFTC COT · UK NSTA PPRS"
        title="Natural Gas, LNG Feedgas & UKCS Gas Monitor"
        intro="Official U.S. EIA Henry Hub spot (RNGWHHD), CFTC managed-money gas positioning, $/boe thermal parity against crude, and UK Continental Shelf domestic offshore gas production."
      />
      <div className="container-site space-y-10 py-10">
        <p
          data-speakable="summary"
          className="rounded border border-border-hairline bg-surface-1 px-4 py-3 text-xs leading-relaxed text-steel-300"
        >
          The Crude Oracle tracks public U.S. EIA Henry Hub daily natural gas spot prices (series RNGWHHD), CFTC Henry Hub managed-money positioning, and UK Continental Shelf PPRS domestic gas output ({nsta.summary.gas_mmscfd.toLocaleString("en-GB")} mmscf/d across {nsta.summary.active_fields} active fields), without republishing licensed European marks.
        </p>

        {/* 4-Card Gas, Thermal Parity, COT & UKCS Strip */}
        <section aria-labelledby="gas-h">
          <h2 id="gas-h" className="h2">
            Public Gas Benchmarks, Thermal Parity &amp; Speculative Positioning
          </h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {gas.map((p) => (
              <MarketCard key={p.ticker} price={p} />
            ))}
            <div className="card">
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-steel-500">
                Henry Hub Thermal Parity (5.8×)
              </p>
              <p className="num mt-1 text-2xl font-bold text-white">
                {hhThermalBoe != null ? `$${hhThermalBoe.toFixed(2)}/boe` : "—"}
              </p>
              <p className="mt-1 font-mono text-xs text-steel-400">
                {hhThermalBoe != null && wtiSpot != null && wtiSpot > 0
                  ? `${((hhThermalBoe / wtiSpot) * 100).toFixed(0)}% of WTI energy value`
                  : "5.8 MMBtu per boe"}
              </p>
            </div>
            <div className="card">
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-steel-500">
                CFTC Henry Hub MM Net ({hhCot?.report_date ?? cotFeed.as_of})
              </p>
              <p className="num mt-1 text-2xl font-bold text-white">
                {hhCot ? hhCot.managed_money_net.toLocaleString("en-GB") : "—"}
              </p>
              <p className="mt-1 font-mono text-xs text-brass">
                {hhCot
                  ? `Z=${hhCot.zscore_52w?.toFixed(2) ?? "0.00"}σ · ${regimeLabel(hhCot.crowding_regime)}`
                  : "CFTC Disaggregated COT"}
              </p>
            </div>
            <div className="card">
              <p className="font-mono text-[10px] uppercase tracking-[0.08em] text-steel-500">
                UKCS Domestic Gas ({nsta.as_of})
              </p>
              <p className="num mt-1 text-2xl font-bold text-white">
                {nsta.summary.gas_mmscfd.toLocaleString("en-GB", { maximumFractionDigits: 0 })}{" "}
                <span className="text-sm font-normal text-steel-400">MMscf/d</span>
              </p>
              <p className="mt-1 font-mono text-xs text-steel-400">
                <Link href="/north-sea" className="text-gold-400 underline">
                  NSTA PPRS Basin Breakdown →
                </Link>
              </p>
            </div>
          </div>
        </section>

        <section className="grid gap-6 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <HenryHubChart points={feed.henryHubHistory.map((point) => ({ date: point.date, hh: point.value }))} />
          </div>
          <div className="card lg:col-span-5">
            <h3 className="h3">UKCS Domestic Gas Output by Basin ({nsta.as_of})</h3>
            <p className="mt-1 text-xs text-steel-400">
              Official NSTA PPRS returns for {month}.
              {sns
                ? ` Southern North Sea in this file: ${sns.field_count} fields, ${sns.oil_kbd.toFixed(2)} kb/d oil and ${sns.gas_mmscfd.toFixed(2)} MMscf/d gas.`
                : ""}
            </p>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-border-hairline font-mono text-[10px] uppercase text-steel-500">
                    <th className="py-2 pr-2">Basin</th>
                    <th className="py-2 px-2 text-right">Fields</th>
                    <th className="py-2 px-2 text-right">Oil (kb/d)</th>
                    <th className="py-2 pl-2 text-right">Gas (MMscf/d)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border-hairline font-mono">
                  {nsta.basins.map((b) => (
                    <tr key={b.basin_code}>
                      <td className="py-2 pr-2 font-sans font-medium text-white">{b.basin}</td>
                      <td className="py-2 px-2 text-right text-steel-400">{b.field_count}</td>
                      <td className="py-2 px-2 text-right text-steel-300">{b.oil_kbd.toFixed(1)}</td>
                      <td className="py-2 pl-2 text-right font-semibold text-brass">{b.gas_mmscfd.toFixed(1)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex flex-wrap gap-3 text-xs">
              <Link href="/research-library/lng-wave" className="font-mono text-gold-400 underline">
                Second LNG Wave Research Paper →
              </Link>
              <Link href="/tools/ukcs-fiscal" className="font-mono text-gold-400 underline">
                Model 78% EPL Gas Economics →
              </Link>
            </div>
          </div>
        </section>

        <UnlicensedMarks />
        <FAQ items={faq} />
        <SubscribeCTA
          location="gas_lng"
          heading="Track Henry Hub, EU Gas Storage & UKCS Gas Supply"
          body="Receive daily Henry Hub prints and monthly UKCS domestic gas updates in the Morning Brief. GIE AGSI+ European storage is currently unavailable."
        />
        <PresentedBy location="gas_lng" />
        <DisclaimerBlock />
      </div>
    </>
  );
}
