import type { Metadata } from "next";
import Link from "next/link";
import Image from "next/image";
import { pageMeta } from "@/lib/seo";
import { researchNotes } from "@/lib/data";
import { getGlobalPositioningFeed } from "@/lib/cot-positioning";
import { positioningModuleCopy } from "@/lib/desk-vintage";
import PageHeader from "@/components/PageHeader";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import SubscribeCTA from "@/components/SubscribeCTA";
import JsonLd from "@/components/JsonLd";
import { SITE } from "@/lib/site";

export const revalidate = 7200;

export const metadata: Metadata = pageMeta(
  "Research Library — Oil & Gas Deep Dives",
  "Open-access institutional energy research by David John Miller CEng: Dual COT crowding forensics, 2026 OPEC spare capacity, UKCS 78% EPL, LNG & tanker ton-miles.",
  "/research-library"
);

export default function ResearchLibraryPage() {
  const published = researchNotes.filter((n) => n.status === "published");
  const positioningCopy = positioningModuleCopy(getGlobalPositioningFeed());
  const free = published.filter(
    (n) => n.category.includes("Forensics") || n.category === "Education"
  );
  const indepth = published.filter(
    (n) => !n.category.includes("Forensics") && n.category !== "Education"
  );
  const articles = published.map((note) => ({
    "@type": "TechArticle",
    headline: note.title,
    datePublished: note.date,
    description: note.summary,
    articleSection: note.category,
    inLanguage: "en-GB",
    isAccessibleForFree: true,
    author: {
      "@type": "Person",
      name: note.author ?? "David John Miller CEng",
      url: `${SITE.url}/about`,
    },
    publisher: { "@id": `${SITE.url}/#organization` },
    url: `${SITE.url}/research-library/${note.id}`,
    mainEntityOfPage: `${SITE.url}/research-library/${note.id}`,
  }));

  return (
    <>
      <JsonLd data={{ "@context": "https://schema.org", "@graph": articles }} />
      <PageHeader
        eyebrow="Institutional Research Archive · Open Access"
        title="Research Library"
        intro="In-depth quantitative and engineering research notes authored by Founder & Chief Analyst David John Miller CEng. Every paper is open-access, verifiable against primary public agency series, and strictly non-recommendation."
      />
      <div className="container-site space-y-10 py-10">
        <section className="card border-brass/40 text-sm leading-relaxed text-steel-300">
          <h2 className="text-base font-semibold text-white">Dated papers, not the live tape</h2>
          <p className="mt-2">
            {positioningCopy.body} That print is on the{" "}
            <Link href="/tools/positioning" className="text-gold-400 underline">
              positioning page
            </Link>
            . The note that cites −1.37σ is the CFTC report of 17 November 2026, kept as a dated paper. This library does not print US crude stocks. The weekly figure, or a blank when the EIA read fails, is on{" "}
            <Link href="/eia-weekly" className="text-gold-400 underline">
              EIA weekly
            </Link>
            .
          </p>
        </section>
        {/* Featured forensics grid */}
        <section aria-labelledby="featured-forensics-h" className="grid gap-6 lg:grid-cols-2">
          <article className="rounded-xl border border-brass/50 bg-surface-1 p-6 sm:p-7 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="eyebrow">Dated paper · CFTC report 17 November 2026</p>
                <span className="font-mono text-xs text-steel-400">
                  By David John Miller CEng · 13 min read
                </span>
              </div>
              <h2 id="featured-forensics-h" className="mt-2 text-lg font-bold text-white sm:text-xl">
                Dual-Exchange COT Forensics: Why NYMEX WTI Hit Stretched-Short (−1.37σ) While ICE Brent Stayed Neutral
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-steel-300">
                Figures in this paper are the CFTC report of 17 November 2026: NYMEX WTI +15,814 net lots and −1.37σ, against ICE Brent +171,603 net lots. They are not the live tape above.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/research-library/brent-wti-cot-crowding-divergence-2026" className="btn-primary">
                Read COT Forensics Paper →
              </Link>
              <Link href="/tools/positioning" className="btn-secondary">
                Live COT Matrix →
              </Link>
            </div>
          </article>

          <article className="rounded-xl border border-ink-700 bg-surface-1 p-6 sm:p-7 flex flex-col justify-between">
            <div>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="eyebrow">Flagship Supply Note · November 2026</p>
                <span className="font-mono text-xs text-steel-400">
                  By David John Miller CEng · 14 min read
                </span>
              </div>
              <h2 className="mt-2 text-lg font-bold text-white sm:text-xl">
                2026 OPEC Spare Capacity Forensics: UAE Exit, Hormuz Shut-Ins &amp; EIA STEO Accounting
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-steel-300">
                Why did U.S. EIA STEO series <code className="font-mono text-brass">COPS_OPEC</code> drop toward 0.00–0.02 mb/d in mid-2026? Reconciling the UAE&apos;s May 2026 OPEC exit (~4.2 mb/d capacity shift), Hormuz transit constraints, and <code className="font-mono text-brass">PADI_OPEC</code> outage accounting.
              </p>
            </div>
            <div className="mt-5 flex flex-wrap gap-3">
              <Link href="/research-library/opec-spare-capacity-forensics-2026" className="btn-primary">
                Read Supply Forensics →
              </Link>
              <Link href="/chartbook" className="btn-secondary">
                Monthly Chartbook →
              </Link>
            </div>
          </article>
        </section>

        {/* Downloadable Reserves Report */}
        <section aria-labelledby="featured-h" className="overflow-hidden rounded-xl border border-gold-600/40 bg-gradient-to-br from-navy-900 to-ink-900 lg:flex">
          <div className="relative aspect-video lg:aspect-auto lg:w-1/2">
            <Image
              src="/images/reserves-infographic.png"
              alt="Preview of the Energy Reserves and Years Remaining report: proven oil, gas and coal reserves and depletion horizons"
              fill
              sizes="(min-width: 1024px) 50vw, 100vw"
              className="object-cover object-left-top"
            />
          </div>
          <div className="p-6 sm:p-8 lg:w-1/2">
            <p className="eyebrow">Downloadable Briefing · PDF + Web Edition</p>
            <h2 id="featured-h" className="mt-2 text-xl font-bold text-white sm:text-2xl">
              Energy Reserves and Years Remaining
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-steel-400">
              How much oil, gas and coal is actually proved — and why reserves-to-production (R/P)
              ratios are a dynamic capex and price-elasticity signal rather than a static countdown clock.
            </p>
            <p className="mt-3 text-xs text-steel-500">
              By David John Miller CEng · Primary sources: Energy Institute Statistical Review & EIA. Not investment advice.
            </p>
            <div className="mt-5 flex flex-col gap-3 sm:flex-row">
              <a
                href="/reports/energy-reserves-and-years-remaining.pdf"
                download
                className="btn-primary"
              >
                Download PDF Report
              </a>
              <Link href="/research-library/energy-reserves-years-remaining" className="btn-secondary">
                Read Web Article →
              </Link>
            </div>
          </div>
        </section>

        <section aria-labelledby="free-h">
          <h2 id="free-h" className="h2">
            Forensics & Market Structure Primers
          </h2>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {free.map((n) => (
              <article key={n.id} className="card card-hover flex flex-col">
                <div className="flex items-center justify-between gap-2">
                  <span className="eyebrow">{n.category}</span>
                  <span className="rounded bg-gain/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-gain">
                    Open Access
                  </span>
                </div>
                <h3 className="mt-2 text-base font-semibold text-white">
                  <Link href={`/research-library/${n.id}`} className="hover:text-gold-400">
                    {n.title}
                  </Link>
                </h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-steel-400">{n.summary}</p>
                <p className="mt-3 text-[11px] text-steel-500">
                  {n.date} · {n.author ?? "David John Miller CEng"} · {n.reading_time} · Sources: {n.sources.join(", ")}
                </p>
                <p className="mt-3 text-xs">
                  <Link href={`/research-library/${n.id}`} className="font-semibold text-gold-400 underline">
                    Read full technical note →
                  </Link>
                </p>
              </article>
            ))}
          </div>
        </section>

        <section aria-labelledby="prem-h">
          <h2 id="prem-h" className="h2">
            Sector & Basin Deep-Dive Papers
          </h2>
          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            {indepth.map((n) => (
              <article key={n.id} className="card card-hover relative flex flex-col">
                <div className="flex items-center justify-between gap-2">
                  <span className="eyebrow">{n.category}</span>
                  <span className="rounded bg-gold-500/15 px-2 py-0.5 text-[10px] font-semibold uppercase text-gold-400">
                    Deep Dive · Open
                  </span>
                </div>
                <h3 className="mt-2 text-base font-semibold text-white">
                  <Link href={`/research-library/${n.id}`} className="hover:text-gold-400">
                    {n.title}
                  </Link>
                </h3>
                <p className="mt-2 flex-1 text-sm leading-relaxed text-steel-400">{n.summary}</p>
                <p className="mt-3 text-[11px] text-steel-500">
                  {n.date} · {n.author ?? "David John Miller CEng"} · {n.reading_time} · Sources: {n.sources.join(", ")}
                </p>
                <p className="mt-3 text-xs">
                  <Link href={`/research-library/${n.id}`} className="font-semibold text-gold-400 underline">
                    Read full deep-dive paper →
                  </Link>
                </p>
              </article>
            ))}
          </div>
        </section>

        <SubscribeCTA
          heading="Receive New Research Papers & Monthly Chartbooks"
          body="Institutional energy forensics by David John Miller CEng — open-access and free of investment promotions."
        />
        <DisclaimerBlock />
      </div>
    </>
  );
}
