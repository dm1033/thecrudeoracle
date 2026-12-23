import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { RESEARCH_META_DESCRIPTIONS, clipMetaDescription } from "@/lib/meta-copy";
import { pageMeta } from "@/lib/seo";
import { researchNotes } from "@/lib/data";
import { getGlobalPositioningFeed } from "@/lib/cot-positioning";
import { positioningModuleCopy } from "@/lib/desk-vintage";
import { SITE } from "@/lib/site";
import PageHeader from "@/components/PageHeader";
import SavePdfButton from "@/components/SavePdfButton";
import JsonLd from "@/components/JsonLd";
import SubscribeCTA from "@/components/SubscribeCTA";
import DisclaimerBlock from "@/components/DisclaimerBlock";

interface ArticleBody {
  shortTitle: string;
  keyTakeaways: string[];
  sections: { heading: string; paragraphs: string[] }[];
  relatedLinks: { label: string; href: string }[];
}

export const revalidate = 7200;

const ARTICLE_CONTENT: Record<string, ArticleBody> = {
  "brent-wti-cot-crowding-divergence-2026": {
    shortTitle: "Brent vs WTI COT Crowding Forensics",
    keyTakeaways: [
      "Dated paper on the CFTC report of 17 November 2026, not the live tape. NYMEX WTI (CFTC code 067651) was +15,814 Managed-Money net lots (-1.37σ). ICE Brent was +171,603 net lots (-0.67σ).",
      "The +0.70σ transatlantic crowding spread reflects distinct venue microstructure: systematic US CTA momentum shorts concentrated in NYMEX WTI vs. macro inflation/geopolitical risk premia and European refinery hedging anchored in ICE Futures Europe Brent.",
      "Historically, when NYMEX WTI Managed-Money Z-scores drop below -1.25σ while Cushing commercial stocks sit near operational tank-bottom thresholds, physical US Gulf Coast export draws force rapid short-covering rallies.",
    ],
    sections: [
      {
        heading: "1. Why CFTC-Only Positioning Screens Blindside Macro Desks",
        paragraphs: [
          "Most retail and generalist macro dashboards ingest only the U.S. Commodity Futures Trading Commission (CFTC) Disaggregated Commitments of Traders report because it is published via a single Socrata API endpoint on Friday afternoons in Washington. Yet waterborne international crude oil—and European middle distillates—clear primarily on ICE Futures Europe in London.",
          "Synchronising both exchanges reveals a stark late-2026 divergence. In the CFTC report dated 17 November 2026, NYMEX WTI Managed-Money longs stood at 153,611 lots against 137,797 gross shorts, leaving just +15,814 net lots (0.85% of 1,869,789 open interest, a 1.11× long-to-short ratio, and a -1.37σ trailing 52-week Z-score). By contrast, ICE Brent Managed Money held 290,089 longs against 118,486 shorts (+171,603 net lots, 7.05% of 2,433,965 open interest, 2.45× L/S ratio, and -0.67σ neutral).",
        ],
      },
      {
        heading: "2. Microstructure of the +0.70σ Transatlantic Crowding Spread",
        paragraphs: [
          "Why did speculative accounts press gross shorts to 137,797 lots in NYMEX WTI while leaving ICE Brent more than twice as net-long per unit of open interest? Three structural mechanisms explain the split. First, US trend-following CTAs execute systematic North American supply-surplus expressions predominantly in front-month NYMEX WTI where electronic bid-ask spreads are tightest during New York hours.",
          "Second, sovereign, shipping, and European macro desks express Strait of Hormuz and Atlantic Basin supply-tail protection in ICE Brent and ICE Gasoil rather than landlocked Oklahoma delivery contracts. Third, Producer/Merchant short hedging in ICE Brent (-390,763 net lots) absorbs speculative length differently from US Permian swap-dealer books.",
        ],
      },
      {
        heading: "3. Physical Validation: Cushing Stocks & the WCRNTUS2 Adjustment Factor",
        paragraphs: [
          "Paper crowding extremes only resolve into sustained price moves when validated—or falsified—by physical inventory flows. When NYMEX WTI enters a stretched-short regime (Z ≤ -0.75σ, approaching the -1.50σ crowded-short threshold), institutional desks immediately cross-check two U.S. EIA Weekly Petroleum Status Report series: Cushing, Oklahoma commercial crude stocks (W_EPC0_SAX_YCUOK_MBBL) and weekly unaccounted crude oil supply (WCRNTUS2).",
          "If Cushing stocks draw toward the 20–24 million barrel operational minimum while the Brent–WTI spot spread (RBRTE minus RWTC) widens enough to keep Corpus Christi and Houston VLCC export docks running near capacity, domestic US prompt timespreads tighten—forcing systematic NYMEX WTI shorts to cover into thin offer liquidity.",
        ],
      },
      {
        heading: "4. Repeatable Weekly Checklist on The Crude Oracle",
        paragraphs: [
          "Every Friday following the CFTC (15:30 ET) and ICE Futures Europe weekly releases, Module 5 (/tools/positioning) recomputes 52-week percentiles, Z-scores, net percentage of open interest, and crowding regime badges across all seven energy benchmarks without manual parameter overrides. Desks can export the full CSV/PNG matrix and pair it directly with /eia-weekly and /tools/global-inventories.",
        ],
      },
    ],
    relatedLinks: [
      { label: "Dual CFTC & ICE Positioning Engine", href: "/tools/positioning" },
      { label: "EIA Weekly WPSR & SPR Forensics", href: "/eia-weekly" },
      { label: "Brent & WTI Spot Spread", href: "/crude-oil-prices" },
    ],
  },
  "opec-spare-capacity-forensics-2026": {
    shortTitle: "2026 OPEC Spare Capacity Forensics",
    keyTakeaways: [
      "EIA STEO series COPS_OPEC measures only crude volume callable within 30 days and sustainable for 90 days that is NOT blocked by export-route force majeure or sanctions.",
      "Effective 1 May 2026, the United Arab Emirates (~4.2 mb/d crude capacity) exited OPEC/OPEC+, structurally shifting UAE headroom out of OPEC aggregates into Non-OPEC reporting.",
      "Concurrent 2026 Strait of Hormuz transit disruptions caused EIA to reclassify shut-in Persian Gulf export capacity into PADI_OPEC (unplanned production outages) rather than available spare capacity—explaining near-zero COPS_OPEC prints.",
    ],
    sections: [
      {
        heading: "1. The Apparent Anomaly in EIA STEO Series COPS_OPEC",
        paragraphs: [
          "Institutional macro desks querying the U.S. Energy Information Administration Short-Term Energy Outlook (STEO) API in mid-to-late 2026 encountered an extraordinary statistical print: OPEC surplus crude oil production capacity (series ID COPS_OPEC) dropped from historical norms of 3.5–4.5 mb/d toward 0.00–0.02 mb/d before recovering gradually in forward STEO projections.",
          "Without decomposing EIA's accounting rules, an automated screen could mistake a near-zero COPS_OPEC observation for either an API parsing error or permanent reservoir exhaustion in the Middle East. In reality, it reflects two distinct structural and definitional shifts in 2026 energy statistics.",
        ],
      },
      {
        heading: "2. The UAE Exit from OPEC (Effective May 2026)",
        paragraphs: [
          "Following protracted baseline quota negotiations around ADNOC's Upper Zakum and Murban capacity expansions, the United Arab Emirates formally exited OPEC membership in spring 2026. Because EIA STEO retroactively and prospectively aligns country group aggregates with active OPEC membership definitions, UAE crude production and spare capacity moved out of COPR_OPEC and COPS_OPEC into Non-OPEC supply series.",
          "Analysts comparing 2026 OPEC production or spare capacity against 2023–2025 levels must therefore adjust historical baselines by roughly 3.1–3.3 mb/d of UAE crude production and ~0.9–1.1 mb/d of former UAE spare headroom.",
        ],
      },
      {
        heading: "3. EIA's 30/90-Day Rule & Hormuz Transit Reclassification (PADI_OPEC)",
        paragraphs: [
          "EIA defines surplus crude production capacity strictly as capacity that can be brought online within 30 days and sustained for at least 90 days—crucially requiring viable physical evacuation to international markets. Whereas the IEA defines effective spare capacity excluding barrels shut in by war, sanctions, or chokepoint blockades only when field hardware itself is damaged, EIA removes export-blocked Gulf capacity from COPS_OPEC and logs the disrupted volume inside PADI_OPEC (OPEC unplanned production disruptions).",
          "During the 2026 Strait of Hormuz maritime insurance and transit shock, capacity located upstream of Hormuz without bypass pipeline headroom (beyond Saudi Arabia's East-West Petroline to Yanbu and the UAE's Habshan–Fujairah ADCOP pipeline) ceased to qualify under EIA's 30-day deliverable test.",
        ],
      },
      {
        heading: "4. Implications for Physical Spreads & Toolkit Reconciliation",
        paragraphs: [
          "On The Crude Oracle's /opec-supply-risk and /tools/balance-engine screens, we display COPS_OPEC side-by-side with PADI_OPEC and PADI_NONOPEC and separate Historical EIA Estimates from Forward STEO Projections. Cross-checking three-agency definitions (EIA STEO, IEA OMR, and OPEC MOMR) prevents statistical false alarms while preserving visibility into genuine physical chokepoint risk.",
        ],
      },
    ],
    relatedLinks: [
      { label: "OPEC+ & Spare Capacity Monitor", href: "/opec-supply-risk" },
      { label: "Global Balance Engine (Three-Agency Matrix)", href: "/tools/balance-engine" },
      { label: "Supply-Route News Monitor", href: "/tools/supply-news" },
    ],
  },
  "energy-reserves-years-remaining": {
    shortTitle: "Energy Reserves & Years Remaining",
    keyTakeaways: [
      "Global proved oil reserves (~1.73 trillion barrels) and gas reserves (~188–206 tcm) represent economically recoverable inventory at prevailing prices and technology—not total resource in place.",
      "Global reserves-to-production (R/P) ratios have remained near ~45–50 years for crude oil for four decades because reserve additions, EOR, and unconventional shale/pre-salt bookings replenish produced barrels.",
      "Geographic concentration—Middle East conventional sour crude vs. short-cycle North American shale and Atlantic deepwater—matters far more to market pricing than global aggregate R/P.",
    ],
    sections: [
      {
        heading: "1. Proved Reserves (1P) vs. Geological Resource in Place",
        paragraphs: [
          "Under SEC and SPE-PRMS petroleum engineering standards, proved reserves (1P) comprise only quantities that geological and engineering data demonstrate with reasonable certainty (P90) to be recoverable from known reservoirs under existing economic and operating conditions. When oil prices rise or horizontal subsea/completion costs fall, contingent resources (2C) migrate into proved reserves without a single new wildcat discovery.",
          "Treating a 48-year global R/P ratio as a literal depletion clock confuses current working inventory on company and sovereign balance sheets with ultimate crustal endowment.",
        ],
      },
      {
        heading: "2. The Production-to-Reserves Paradox",
        paragraphs: [
          "Heavy oil belts (Venezuela Orinoco and Canadian oil sands) hold massive nominal reserve lives (>80–100+ years) but high upfront capital intensity or surface upgrading constraints, whereas US Permian shale and mature North Sea hubs operate on 8–12 year proved R/P ratios while supplying a disproportionate share of daily global liquids.",
          "Consequently, global supply tightness arises from 3-to-7 year upstream capital expenditure cycles and reservoir decline rates (~5–8%/yr post-peak conventional, ~30–40% year-one shale), not geological exhaustion.",
        ],
      },
      {
        heading: "3. Fiscal & Carbon-Constraint Discounting",
        paragraphs: [
          "Where fiscal regimes impose asymmetric windfall taxes—such as the UKCS 78% marginal rate—economically recoverable tail-end reserves are truncated via premature Cessation of Production (CoP), stranding physical molecules even when global oil demand exceeds 103 mb/d.",
        ],
      },
    ],
    relatedLinks: [
      { label: "Download Full Reserves PDF Report", href: "/reports/energy-reserves-and-years-remaining.pdf" },
      { label: "Oil Truth: Evidence-Led Primer", href: "/oil-truth" },
      { label: "North Sea / UKCS Basin Hub", href: "/north-sea" },
    ],
  },
  "spare-capacity-2026": {
    shortTitle: "Spare Capacity & Tail-Risk Pricing",
    keyTakeaways: [
      "True 90-day sustainable crude spare capacity is concentrated in fewer than four Gulf producers, creating convex prompt backwardation whenever spare buffer dips below ~2.5% of world demand.",
      "Quality mismatches—medium/heavy sour Gulf spare barrels vs. light sweet Atlantic/shale outages or middle-distillate refinery bottlenecks—limit 1-for-1 barrel substitutability.",
      "Bypass pipeline limits (Petroline to Red Sea and ADCOP to Fujairah) cap how much Gulf spare capacity can reach tankers if Hormuz transits tighten.",
    ],
    sections: [
      {
        heading: "1. Nameplate vs. Deliverable Sustainable Capacity",
        paragraphs: [
          "Surface processing plants, water-injection pressure maintenance, gas-oil separation plants (GOSPs), and export terminal berth slots all govern whether shut-in wells can sustain higher rates for 90+ days without reservoir damage.",
          "Historically, whenever global effective spare capacity falls below 2.5 mb/d in a >102 mb/d market, front-month Brent calendar spreads and out-of-the-money call skew re-price sharply to ration refinery demand.",
        ],
      },
      {
        heading: "2. Crude Assay & Refining Complexity Constraints",
        paragraphs: [
          "Incremental Gulf spare barrels are predominantly medium-sour grades (Arab Medium/Heavy, Basrah, Kuwait Export). European and simple Atlantic Basin hydroskimming refineries cannot absorb sour barrels without desulphurisation and coking units—transferring crude tightness into ICE Gasoil and NYH ULSD diesel cracks.",
        ],
      },
    ],
    relatedLinks: [
      { label: "2026 OPEC Spare Capacity Forensics", href: "/research-library/opec-spare-capacity-forensics-2026" },
      { label: "Curve, Spreads & Cracks Monitor", href: "/tools/curve-monitor" },
    ],
  },
  "ukcs-fiscal-risk": {
    shortTitle: "UKCS 78% EPL Fiscal & Valuation Model",
    keyTakeaways: [
      "The 38% Energy Profits Levy atop 30% Ring-Fence CT and 10% Supplementary Charge creates a 78% headline marginal tax rate on UKCS upstream profits through March 2030.",
      "Abolition of the 29% main EPL investment allowance uplift (from Nov 2024) left 100% first-year capital relief (78c tax shield per $1 capex), while electrification capex retains a 66% EPL uplift.",
      "Because decommissioning is relieved at 40% (RFCT+SC) and excluded from the 38% EPL base, mature hubs with heavy abandonment schedules can experience >85–100% effective cash tax rates.",
    ],
    sections: [
      {
        heading: "1. Three-Layer Ring-Fence Statutory Mechanics",
        paragraphs: [
          "UK offshore oil and gas production operates inside a tax ring fence preventing corporate losses outside upstream UKCS activities from offsetting field profits. Operators pay 30% Ring-Fence Corporation Tax (RFCT), 10% Supplementary Charge (SC), and—since May 2022, progressively ratcheted to 38% in November 2024—the Energy Profits Levy (EPL).",
          "Crucially, historic brought-forward RFCT and SC tax losses (held in size by Ithaca Energy, EnQuest, Harbour Energy, and Serica Energy) shelter the 40% permanent layer, reducing cash taxes to the 38% EPL layer until loss pools exhaust.",
        ],
      },
      {
        heading: "2. Decommissioning Asymmetry & Incorporated JVs",
        paragraphs: [
          "Statutorily excluding abandonment expenditure from EPL deductions penalises late-life operators funding plug-and-abandonment (P&A) out of producing cash flow. This tax asymmetry directly catalysed the 2025–2026 wave of UKCS incorporated joint ventures—most notably NEO Next+ Energy and Adura Energy (Shell/Equinor UK)—to pool capex allowances, tax history, and hub operating costs.",
          "Readers can model exact operator EBITDA, capex shields, and decommissioning sensitivity interactively in Module 12 (/tools/ukcs-fiscal).",
        ],
      },
    ],
    relatedLinks: [
      { label: "Interactive UKCS Fiscal Calculator", href: "/tools/ukcs-fiscal" },
      { label: "North Sea / UKCS Live NSTA Hub", href: "/north-sea" },
      { label: "Company Intelligence Dossiers", href: "/company-intelligence" },
    ],
  },
  "lng-wave": {
    shortTitle: "Second LNG Wave: Supply vs Asia Demand",
    keyTakeaways: [
      "Over 150+ mtpa of new global liquefaction capacity is scheduled across 2026–2029, led by US Gulf Coast projects (Corpus Christi Stage 3, Plaquemines, Golden Pass, Port Arthur) and Qatar's North Field East & South.",
      "European underground storage (~100 bcm capacity tracked via GIE AGSI+) acts as the seasonal balancing sink since Russian pipeline loss turned Europe into a baseload LNG buyer.",
      "Below ~$8–$10/MMBtu delivered JKM, price-elastic South and Southeast Asian industrial, fertilizer, and power-sector coal-to-gas switching absorbs surplus cargoes.",
    ],
    sections: [
      {
        heading: "1. Phasing of North American & Qatari Liquefaction Trains",
        paragraphs: [
          "Unlike the 2016–2019 Australian/US first LNG wave, the 2026–2029 build-out bifurcates between brownfield modular midscale trains (achieving faster commissioning) and mega-stick-built greenfield terminals subject to skilled-labour scheduling drift.",
          "For US upstream gas producers (such as EQT) and tolling exporters (Cheniere Energy), every 1 mtpa of US LNG export capacity pulls roughly ~0.13–0.14 Bcf/d of domestic Henry Hub feedgas.",
        ],
      },
      {
        heading: "2. TTF–JKM Cargo Arbitrage & UK NBP Exposure",
        paragraphs: [
          "Because the UK possesses minimal seasonal gas storage relative to winter peak demand, UK NBP winter pricing remains tethered to Continental TTF and the marginal trans-Atlantic US LNG netback cargo.",
        ],
      },
    ],
    relatedLinks: [
      { label: "Public Data Monitor (EU Gas Storage)", href: "/tools/public-data-monitor" },
      { label: "UK Energy Security Analysis", href: "/uk-energy-security" },
      { label: "25-Company Energy Watchlist", href: "/watchlist" },
    ],
  },
  "tanker-cycle": {
    shortTitle: "Tanker Cycle: Fleet Age & Ton-Miles",
    keyTakeaways: [
      "Over 18% of the global VLCC fleet is aged 20+ years, while Tier-1 Asian shipyard berths remain heavily booked by LNG carriers and container vessels into 2028.",
      "Atlantic Basin crude supply growth (Guyana, Brazil, USGC Ingleside, Canada TMX) sailing long-haul to East Asia requires ~2x–2.5x the VLCC ton-mile capacity per barrel of Middle East–Asia stems.",
      "Tighter port-state, insurance, and OFAC/UK/EU sanctions enforcement on dark-fleet tonnage pushes compliant charterers back toward modern Eco/scrubber vessels.",
    ],
    sections: [
      {
        heading: "1. Fleet Demographics & Shipyard Supply Inelasticity",
        paragraphs: [
          "Minimal VLCC contracting during 2021–2023 created a multi-year delivery trough just as the large early-2000s VLCC cohort crosses the 20-year oil-major vetting threshold. Even without demolition, vessels over 20 years suffer steep utilization discounts in mainstream compliant trades.",
        ],
      },
      {
        heading: "2. Dirty vs. Clean Tanker Arbitrage Linkages",
        paragraphs: [
          "Clean product tankers (LR2/MR) continue to benefit from East-of-Suez export refinery scale (Al-Zour, Jizan, Duqm) replacing shuttered European and UK refining capacity—structurally lengthening diesel and jet kerosene trade routes.",
        ],
      },
    ],
    relatedLinks: [
      { label: "Frontline & Scorpio Profiles (/watchlist)", href: "/watchlist" },
      { label: "Supply-Route News Monitor", href: "/tools/supply-news" },
    ],
  },
  "oil-101-demand": {
    shortTitle: "Oil 101: Global Demand Breakdown",
    keyTakeaways: [
      "Passenger cars account for roughly ~25–27% of global ~103+ mb/d liquid fuels demand; commercial trucking, petrochemical feedstocks (naphtha, ethane, LPG), aviation, shipping and industry drive the majority.",
      "Petrochemical feedstocks and jet kerosene are the fastest-growing structural wedges in non-OECD Asia, India, and the Middle East.",
      "JODI-Oil monthly product demand series confirm divergent regional trajectories: mature OECD efficiency plateaus vs. rising per-capita industrial/mobility consumption across India and ASEAN.",
    ],
    sections: [
      {
        heading: "1. Decomposing the Barrel Beyond Motor Gasoline",
        paragraphs: [
          "Crude oil is refined into a joint-product slate: light ends (LPG, naphtha for plastics and fertilizers), middle distillates (road diesel, marine gasoil, jet kerosene), motor gasoline, and heavy fuel oil / bitumen / lubricants. Electrifying light-duty passenger vehicles trims gasoline growth while leaving middle-distillate freight, aviation, and petrochemical feedstock barrels expanding.",
        ],
      },
      {
        heading: "2. Tracking Real-Time Demand Across Official Hubs",
        paragraphs: [
          "Rather than relying on annual narrative forecasts, physical desks track high-frequency US EIA weekly product supplied alongside JODI-Oil monthly product demand across China, India, Japan, Korea, Singapore, and Europe (/tools/global-inventories).",
        ],
      },
    ],
    relatedLinks: [
      { label: "Global 4-Hub & JODI Inventory Tracker", href: "/tools/global-inventories" },
      { label: "Global Balance Engine", href: "/tools/balance-engine" },
    ],
  },
  "inventory-signals": {
    shortTitle: "Reading EIA & Global Inventory Data",
    keyTakeaways: [
      "Always evaluate US commercial crude stocks (WCESTUS1) alongside Strategic Petroleum Reserve releases/refills (WCSSTUS1) and refined product stocks (gasoline + distillate) to measure total petroleum balance.",
      "Inspect the EIA WPSR Unaccounted-for Crude Oil Adjustment factor (WCRNTUS2): persistent positive adjustments signal understated field production or overstated exports.",
      "Exclude 2020–2021 COVID lockdown inventory spikes when benchmarking against 5-year seasonal bands—otherwise swollen pandemic stocks artificially flatter current storage levels.",
    ],
    sections: [
      {
        heading: "1. Commercial vs. Total US Petroleum Stocks",
        paragraphs: [
          "During 2022–2023 SPR drawdowns and subsequent 2024–2026 steady SPR refills, headline commercial crude stock changes alone misstated underlying private supply-demand tightness. On /eia-weekly, our SPR Reconciliation module combines WCESTUS1 + WCSSTUS1 automatically every Wednesday.",
        ],
      },
      {
        heading: "2. Adjustment Factor Forensics & Ex-COVID Seasonal Bands",
        paragraphs: [
          "EIA's weekly supply balance reconciles survey estimates of domestic production, refinery inputs, imports, exports, and stock changes via series WCRNTUS2. Tracking the 4-week rolling adjustment average flags survey timing noise vs. genuine physical barrel miscounts. Pairing US WPSR data with our ex-COVID seasonal band toggle and JODI global closing stocks provides an institutional 360-degree view of observable barrels.",
        ],
      },
    ],
    relatedLinks: [
      { label: "EIA Weekly Stocks, SPR & Adjustment Forensics", href: "/eia-weekly" },
      { label: "Global 4-Hub Inventory Tracker", href: "/tools/global-inventories" },
      { label: "Stock Report Event Study", href: "/tools/event-study" },
    ],
  },
};

export function generateStaticParams() {
  return researchNotes
    .filter((n) => n.status === "published")
    .map((n) => ({ id: n.id }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const note = researchNotes.find((n) => n.id === id);
  const body = ARTICLE_CONTENT[id];
  const shortTitle = body?.shortTitle ?? (note ? note.title.slice(0, 38) : "Research Note");
  const description =
    RESEARCH_META_DESCRIPTIONS[id] ??
    clipMetaDescription(note?.summary ?? "Institutional oil and gas technical research note by David John Miller CEng.");
  return pageMeta(shortTitle, description, `/research-library/${id}`);
}

export default async function ResearchNoteArticlePage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const note = researchNotes.find((n) => n.id === id && n.status === "published");
  const body = ARTICLE_CONTENT[id];
  if (!note || !body) notFound();

  const authorName = note.author ?? "David John Miller CEng";
  const positioningCopy = id === "brent-wti-cot-crowding-divergence-2026" ? positioningModuleCopy(getGlobalPositioningFeed()) : null;

  const articleLd = {
    "@context": "https://schema.org",
    "@type": "TechArticle",
    headline: note.title,
    datePublished: note.date,
    description: note.summary,
    articleSection: note.category,
    inLanguage: "en-GB",
    isAccessibleForFree: true,
    author: {
      "@type": "Person",
      name: authorName,
      jobTitle: "Founder & Chief Analyst",
      url: `${SITE.url}/about`,
    },
    publisher: { "@id": `${SITE.url}/#organization` },
    mainEntityOfPage: `${SITE.url}/research-library/${note.id}`,
  };

  return (
    <>
      <JsonLd data={articleLd} />
      <PageHeader
        eyebrow={`Research Library · ${note.category} · ${note.date}`}
        title={note.title}
        intro={note.summary}
      />
      <div className="container-site space-y-8 py-10">
        {/* Author & Print Bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 rounded border border-border-hairline bg-surface-1 px-4 py-3 text-xs text-steel-300">
          <div>
            By <Link href="/about" className="font-semibold text-white underline hover:text-gold-400">{authorName}</Link>{" "}
            <span className="text-steel-500">· Founder & Chief Analyst (CEng) · {note.reading_time} · Published {note.date}</span>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <SavePdfButton />
            <Link href="/research-library" className="font-mono text-gold-400 underline">
              ← All Research Papers
            </Link>
          </div>
        </div>

        {positioningCopy ? (
          <section className="card border-brass/40 text-sm leading-relaxed text-steel-300">
            <h2 className="text-base font-semibold text-white">Frozen to 17 November 2026</h2>
            <p className="mt-2">
              The −1.37σ figure in this note is the CFTC report dated 17 November 2026. It is not the live tape. {positioningCopy.body} US crude stocks are not printed here. When the weekly EIA read fails, that page leaves the stocks figure blank.
            </p>
          </section>
        ) : null}

        {/* Executive Key Takeaways */}
        <section className="card border-brass/40">
          <h2 className="font-mono text-xs font-bold uppercase tracking-[0.08em] text-brass">
            Executive Takeaways
          </h2>
          <ul className="mt-3 list-disc space-y-2 pl-5 text-sm leading-relaxed text-steel-200">
            {body.keyTakeaways.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </section>

        {/* Full Technical Sections */}
        <article className="card prose-dark max-w-none p-6 sm:p-8">
          {body.sections.map((sec) => (
            <section key={sec.heading} className="mb-7 last:mb-0">
              <h2>{sec.heading}</h2>
              {sec.paragraphs.map((p) => (
                <p key={p.slice(0, 40)}>{p}</p>
              ))}
            </section>
          ))}

          <footer className="mt-8 border-t border-ink-700 pt-4 text-xs text-steel-400">
            <p>
              <strong className="text-white">Primary Data & Regulatory Sources:</strong>{" "}
              {note.sources.join(" · ")}
            </p>
            <p className="mt-1">
              <strong className="text-white">Media & Institutional Citation:</strong> Free to cite with attribution to{" "}
              <em>{authorName}, The Crude Oracle ({SITE.url}/research-library/{note.id})</em>. Strictly factual research — not financial or investment advice.
            </p>
          </footer>
        </article>

        {/* Related tools */}
        <section className="card">
          <h2 className="h3">Related Live Data Tools & Monitors</h2>
          <div className="mt-3 flex flex-wrap gap-3">
            {body.relatedLinks.map((lnk) => (
              <Link key={lnk.href} href={lnk.href} className="btn-secondary text-xs">
                {lnk.label} →
              </Link>
            ))}
          </div>
        </section>

        <SubscribeCTA
          heading="Get New Forensics Notes & the Daily Briefing"
          body="Official multi-agency crude, positioning, inventory and UKCS updates delivered free."
        />
        <DisclaimerBlock />
      </div>
    </>
  );
}
