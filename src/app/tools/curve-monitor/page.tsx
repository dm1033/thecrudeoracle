import type { Metadata } from "next";
import { unstable_noStore } from "next/cache";
import Link from "next/link";
import { pageMeta } from "@/lib/seo";
import PageHeader from "@/components/PageHeader";
import DataMeta from "@/components/DataMeta";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import SpreadHistoryChart from "@/components/charts/SpreadHistoryChart";
import CrackAnalyzer from "@/components/tools/CrackAnalyzer";
import { formatLongDate } from "@/lib/daily-note";
import { EIA_SPOT_STALE_AFTER_HOURS } from "@/lib/price-stamp";
import { formatLondonTimestamp, nextEiaSpotUpdate } from "@/lib/release-calendar";
import { getCurvePageData, type CurvePoint } from "@/lib/curve";
import { getLicensedFuturesFeed } from "@/lib/futures-provider";
import JsonLd from "@/components/JsonLd";
import { webApplicationLd } from "@/lib/tool-jsonld";

export const revalidate = 7200;

export const metadata: Metadata = pageMeta(
  "Oil curve, Brent-WTI spreads and cracks",
  "Brent and WTI spot differentials, NY Harbor gasoline, diesel and 3-2-1 refining cracks, forward curve structure and physical-to-paper basis linkage.",
  "/tools/curve-monitor"
);

const SPOT_URL = "https://www.eia.gov/dnav/pet/pet_pri_spt_s1_d.htm";
const FUTURES_URL = "https://www.eia.gov/dnav/pet/pet_pri_fut_s1_d.htm";
const FUTURES_STALE_AFTER_HOURS = 24 * 12;

const PHYSICAL_LINKAGES = [
  {
    marker: "Dated Brent vs. Forward Cash BFOE (CFDs & DFLs)",
    mechanism:
      "Contracts for Difference (CFDs) and Dated-to-Frontline (DFL) swaps bridge weekly physical North Sea cargoes (Brent, Forties, Oseberg, Ekofisk, Troll — plus WTI Midland delivered CIF Rotterdam) to the ICE Brent M1 futures strip.",
    signal:
      "Prompt CFD backwardation signals physical cargo tightness in Northwest Europe before M1–M6 futures spreads move; CFD contango indicates floating or onshore tank overhang.",
  },
  {
    marker: "Brent–Dubai Exchange of Futures for Swaps (EFS)",
    mechanism:
      "Prices the premium of light-sweet Atlantic Basin ICE Brent futures over medium-sour Middle East Dubai swaps — setting the East-West arbitrage gate for Asian refiners.",
    signal:
      "A wide Brent–Dubai EFS (> $3–$4/bbl) incentivises Asian refiners toward Middle East sour term barrels; a narrow or negative EFS pulls Atlantic Basin and West African sweet cargoes East.",
  },
  {
    marker: "WTI Midland / Houston (MEH) vs. WTI Cushing & Brent",
    mechanism:
      "Measures pipeline netbacks from the Permian Basin and Cushing storage hub to U.S. Gulf Coast export docks (Corpus Christi, Houston) against waterborne Brent less Dirty Tanker (TD25 / Aframax–VLCC) freight.",
    signal:
      "When Brent minus WTI Cushing exceeds pipeline tariff plus dock/freight costs (~$4.00–$5.50/bbl under normal freight), U.S. crude export docks run near capacity and draw Cushing tanks.",
  },
] as const;

function amount(value: number, digits = 2): string {
  return value.toLocaleString("en-GB", { minimumFractionDigits: digits, maximumFractionDigits: digits });
}

function signed(value: number, digits = 2): string {
  const text = amount(Math.abs(value), digits);
  return value > 0 ? `+${text}` : value < 0 ? `−${text}` : text;
}

function Dated({ point, digits = 2 }: { point: CurvePoint | null; digits?: number }) {
  if (!point) return <span className="text-steel-500">n/a</span>;
  return (
    <>
      <span className="num">{amount(point.value, digits)}</span>
      <span className="mt-0.5 block text-[10px] text-steel-500">{formatLongDate(point.date)}</span>
    </>
  );
}

function Heading({ title, accent }: { title: string; accent: string }) {
  return (
    <div className="flex items-center gap-2">
      <span aria-hidden className={`h-3 w-1 rounded-full ${accent}`} />
      <h2 className="h2">{title}</h2>
    </div>
  );
}

function crackSpots(feed: { spots: { id: string; latest: CurvePoint }[] } | null) {
  const spot = (id: string) => feed?.spots.find((row) => row.id === id)?.latest ?? null;
  const brent = spot("RBRTE");
  const wti = spot("RWTC");
  const gasoline = spot("EER_EPMRU_PF4_Y35NY_DPG");
  const diesel = spot("EER_EPD2DXL0_PF4_Y35NY_DPG");
  return {
    brent: brent?.value ?? null,
    wti: wti?.value ?? null,
    gasolineGal: gasoline?.value ?? null,
    dieselGal: diesel?.value ?? null,
    brentDate: brent?.date ?? null,
    wtiDate: wti?.date ?? null,
    gasolineDate: gasoline?.date ?? null,
    dieselDate: diesel?.date ?? null,
  };
}

export default async function CurveMonitorPage() {
  const [{ feed, live }, licensedFutures] = await Promise.all([getCurvePageData(), getLicensedFuturesFeed()]);
  if (!live) unstable_noStore();
  const futures = feed?.futures ?? null;
  const calculator = crackSpots(feed);

  return (
    <>
      <JsonLd
        data={webApplicationLd({
          name: "Oil curve, Brent-WTI spreads and cracks",
          path: "/tools/curve-monitor",
          description:
            "Brent and WTI spot differentials, NY Harbor gasoline, diesel and 3-2-1 refining cracks, forward curve structure and physical-to-paper basis linkage.",
        })}
      />
      <PageHeader
        eyebrow="Trader Toolkit · Module 3"
        title="Spreads, Refining Cracks & Curve Monitor"
        intro="Benchmark spot differentials, New York Harbor gasoline/ULSD/3-2-1 refining cracks, forward curve structure and physical-to-paper arbitrage linkages — with exact trade dates and public-display licensing guardrails."
      />
      <div className="container-site space-y-10 py-10">
        {licensedFutures.strips.length > 0 ? (
          <section aria-label="Licensed EOD forward curve strips" className="space-y-4">
            <Heading title="Forward Curve & Timespreads (M1–M12)" accent="bg-gold-500" />
            <div className="overflow-x-auto rounded-lg border border-ink-700">
              <table className="table-dark min-w-[760px]">
                <caption className="sr-only">End-of-day / delayed futures strips and timespreads</caption>
                <thead className="bg-ink-900">
                  <tr>
                    <th scope="col">Contract Strip</th>
                    <th scope="col" className="text-right">M1</th>
                    <th scope="col" className="text-right">M2</th>
                    <th scope="col" className="text-right">M6</th>
                    <th scope="col" className="text-right">M1 − M2</th>
                    <th scope="col" className="text-right">M1 − M6</th>
                    <th scope="col" className="text-center">Structure</th>
                  </tr>
                </thead>
                <tbody>
                  {licensedFutures.strips.map((strip) => {
                    const digits = strip.unit.includes("gal") ? 3 : 2;
                    const t = (m: number) => strip.tenors.find((item) => item.monthIndex === m)?.settle ?? null;
                    return (
                      <tr key={strip.id}>
                        <th scope="row" className="font-medium text-steel-200">
                          {strip.name}
                          <span className="mt-0.5 block font-mono text-[10px] font-normal text-steel-500">
                            {strip.exchange} · {strip.unit}
                          </span>
                        </th>
                        <td className="num text-right text-white">{t(1) != null ? amount(t(1)!, digits) : "n/a"}</td>
                        <td className="num text-right">{t(2) != null ? amount(t(2)!, digits) : "n/a"}</td>
                        <td className="num text-right">{t(6) != null ? amount(t(6)!, digits) : "n/a"}</td>
                        <td className="num text-right font-semibold text-white">
                          {strip.m1MinusM2 != null ? signed(strip.m1MinusM2, digits) : "n/a"}
                        </td>
                        <td className="num text-right font-semibold text-white">
                          {strip.m1MinusM6 != null ? signed(strip.m1MinusM6, digits) : "n/a"}
                        </td>
                        <td className="text-center font-mono text-xs uppercase text-gold-400">{strip.structure}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}

        {feed ? (
          <>
            {feed.spreads.length ? (
              <section aria-label="Spreads" className="space-y-4">
                <Heading title="Spot spreads and refining cracks" accent="bg-gold-500" />
                <div className="overflow-x-auto rounded-lg border border-ink-700">
                  <table className="table-dark min-w-[720px]">
                    <caption className="sr-only">Spreads worked from EIA daily spot prices, in US dollars a barrel</caption>
                    <thead className="bg-ink-900">
                      <tr>
                        <th scope="col">Spread (USD/bbl)</th>
                        <th scope="col" className="text-right">Latest</th>
                        <th scope="col" className="text-right">Change on day before</th>
                        <th scope="col" className="text-right">About a month earlier</th>
                      </tr>
                    </thead>
                    <tbody>
                      {feed.spreads.map((row) => (
                        <tr key={row.key}>
                          <th scope="row" className="max-w-[340px] font-medium text-steel-200">
                            {row.label}
                            <span className="mt-0.5 block text-[10px] font-normal text-steel-500">{row.method}</span>
                          </th>
                          <td className="whitespace-nowrap text-right font-semibold text-white">
                            <Dated point={row.latest} />
                          </td>
                          <td className="whitespace-nowrap text-right">
                            {row.change == null ? <span className="text-steel-500">n/a</span> : <span className="num">{signed(row.change)}</span>}
                          </td>
                          <td className="whitespace-nowrap text-right">
                            <Dated point={row.monthAgo} />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {!live ? (
                  <p className="text-xs text-steel-500">
                    Live EIA spot read unavailable. Calculator inputs use the latest stored dated EIA prints.
                  </p>
                ) : null}
                <CrackAnalyzer spots={calculator} />
                <SpreadHistoryChart rows={feed.history} />
              </section>
            ) : (
              <section aria-label="Crack calculator" className="space-y-4">
                {!live ? (
                  <p className="text-xs text-steel-500">
                    Live EIA spot read unavailable. Calculator inputs use the latest stored dated EIA prints.
                  </p>
                ) : null}
                <CrackAnalyzer spots={calculator} />
              </section>
            )}

            {feed.spots.length ? (
              <section aria-label="Spot prices" className="space-y-4">
                <Heading title="Underlying EIA daily spot prints" accent="bg-gain" />
                <div className="overflow-x-auto rounded-lg border border-ink-700">
                  <table className="table-dark min-w-[720px]">
                    <caption className="sr-only">EIA daily spot prices</caption>
                    <thead className="bg-ink-900">
                      <tr>
                        <th scope="col">Series</th>
                        <th scope="col" className="text-right">Latest</th>
                        <th scope="col" className="text-right">Change on day before</th>
                        <th scope="col" className="text-right">About a month earlier</th>
                      </tr>
                    </thead>
                    <tbody>
                      {feed.spots.map((row) => {
                        const digits = row.unit.toUpperCase().includes("GAL") ? 3 : 2;
                        return (
                          <tr key={row.id}>
                            <th scope="row" className="max-w-[340px] font-medium text-steel-200">
                              {row.description}
                              <span className="mt-0.5 block text-[10px] font-normal text-steel-500">
                                <span className="font-mono">{row.id}</span> · {row.unit}
                              </span>
                            </th>
                            <td className="whitespace-nowrap text-right font-semibold text-white">
                              <Dated point={row.latest} digits={digits} />
                            </td>
                            <td className="whitespace-nowrap text-right">
                              {row.change == null ? (
                                <span className="text-steel-500">n/a</span>
                              ) : (
                                <span className="num">{signed(row.change, digits)}</span>
                              )}
                            </td>
                            <td className="whitespace-nowrap text-right">
                              <Dated point={row.monthAgo} digits={digits} />
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <div>
                  <p className="text-xs text-steel-500">
                    Fetched {formatLondonTimestamp(feed.fetchedAt)}. Next EIA spot update:{" "}
                    {nextEiaSpotUpdate(new Date()).label}.
                  </p>
                  <DataMeta
                    source="EIA spot prices"
                    sourceUrl={SPOT_URL}
                    lastUpdated={`${feed.spots.map((row) => row.latest.date).sort().at(-1)}T00:00:00Z`}
                    dataType="delayed"
                    staleAfterHours={EIA_SPOT_STALE_AFTER_HOURS}
                  />
                </div>
              </section>
            ) : null}

            <section aria-label="WTI futures curve" className="space-y-4">
              <Heading title="Public NYMEX WTI futures (EIA RCLC1–RCLC4)" accent="bg-risk" />
              {futures ? (
                <>
                  <div className="overflow-x-auto rounded-lg border border-ink-700">
                    <table className="table-dark min-w-[640px]">
                      <caption className="sr-only">NYMEX WTI futures contracts as published by EIA for {formatLongDate(futures.date)}</caption>
                      <thead className="bg-ink-900">
                        <tr>
                          <th scope="col">Series</th>
                          <th scope="col" className="text-right">Settlement, {formatLongDate(futures.date)}</th>
                          <th scope="col" className="text-right">Change on day before</th>
                        </tr>
                      </thead>
                      <tbody>
                        {futures.contracts.map((row) => (
                          <tr key={row.id}>
                            <th scope="row" className="font-medium text-steel-200">
                              {row.description}
                              <span className="mt-0.5 block font-mono text-[10px] font-normal text-steel-500">
                                <span className="font-mono">{row.id}</span> · {row.unit}
                              </span>
                            </th>
                            <td className="num text-right font-semibold text-white">{amount(row.value)}</td>
                            <td className="text-right">
                              {row.change == null ? <span className="text-steel-500">n/a</span> : <span className="num">{signed(row.change)}</span>}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                  {futures.nearMinusFar != null && futures.farContract != null ? (
                    <p className="text-sm text-steel-300">
                      Contract 1 minus contract {futures.farContract}:{" "}
                      <span className="num font-semibold text-white">{signed(futures.nearMinusFar)}</span> USD/bbl.{" "}
                      {futures.nearMinusFar > 0
                        ? "The near contract is priced above the later one (backwardation)."
                        : futures.nearMinusFar < 0
                          ? "The near contract is priced below the later one (contango)."
                          : "The near and later contracts are level."}
                    </p>
                  ) : null}
                  <DataMeta
                    source="EIA NYMEX futures prices"
                    sourceUrl={FUTURES_URL}
                    lastUpdated={`${futures.date}T00:00:00Z`}
                    dataType="delayed"
                    staleAfterHours={FUTURES_STALE_AFTER_HOURS}
                  />
                </>
              ) : (
                <div className="max-w-3xl rounded-lg border border-ink-700 bg-ink-900 p-5 text-sm leading-relaxed text-steel-400">
                  <p className="font-semibold text-white">Exchange forward strips (M1–M12): awaiting public-display license</p>
                  <p className="mt-2">
                    {feed.futuresLastDate
                      ? `EIA's public NYMEX futures series was last updated for ${formatLongDate(feed.futuresLastDate)}.`
                      : "EIA's public NYMEX futures series could not be read."}{" "}
                    Unlicensed exchange forward strips are not shown. This page uses EIA&apos;s public NYMEX futures series only.
                  </p>
                </div>
              )}
            </section>
          </>
        ) : (
          <section className="max-w-3xl rounded-lg border border-ink-700 bg-ink-900 p-5 text-sm leading-relaxed text-steel-300">
            <p className="text-lg font-semibold text-white">Interactive Crack &amp; Spread Calculator Ready</p>
            <p className="mt-2 text-steel-400">
              EIA spot figures temporarily unavailable. You can test custom
              Brent, WTI, RBOB gasoline and ULSD diesel inputs directly in the interactive refining margin calculator
              below.
            </p>
            <div className="mt-4">
              <CrackAnalyzer spots={calculator} />
            </div>
          </section>
        )}

        <section aria-labelledby="linkage-h">
          <Heading title="Physical-to-Paper Basis & Arbitrage Linkages" accent="bg-gold-500" />
          <p className="mt-2 max-w-3xl text-sm text-steel-400">
            How institutional physical and relative-value desks translate spot differentials, forward timespreads and
            refining cracks into waterborne cargo economics. Proprietary PRA assessments (Platts Dated Brent, Dubai,
            Argus MEH/AGS) require commercial licences and are explained structurally rather than republished.
          </p>
          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            {PHYSICAL_LINKAGES.map((item) => (
              <article key={item.marker} className="card">
                <h3 className="text-sm font-semibold text-white">{item.marker}</h3>
                <p className="mt-2 text-xs leading-relaxed text-steel-400">
                  <strong className="text-steel-200">Mechanism: </strong>
                  {item.mechanism}
                </p>
                <p className="mt-2 text-xs leading-relaxed text-steel-400">
                  <strong className="text-gold-400">Desk Signal: </strong>
                  {item.signal}
                </p>
              </article>
            ))}
          </div>
        </section>

        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-ink-700 bg-ink-900 p-4 text-sm">
          <span className="text-steel-400">Pair curve and crack structure with Dual CFTC + ICE COT crowding Z-scores.</span>
          <div className="flex flex-wrap gap-4">
            <Link href="/tools/positioning" className="font-semibold text-gold-400 hover:text-gold-300">
              Dual COT Positioning →
            </Link>
            <Link href="/tools/balance-engine" className="font-semibold text-gold-400 hover:text-gold-300">
              Balance Engine →
            </Link>
            <Link href="/tools" className="font-semibold text-gold-400 hover:text-gold-300">
              All tools →
            </Link>
          </div>
        </div>

        <p className="text-sm font-medium text-steel-200">Not financial advice.</p>
        <DisclaimerBlock />
      </div>
    </>
  );
}
