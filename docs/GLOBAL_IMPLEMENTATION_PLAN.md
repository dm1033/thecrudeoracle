# Global Implementation Plan: The Crude Oracle Institutional & B2B Sponsorship Transformation

> [!IMPORTANT]
> This plan translates every finding from the [Crude Oil Site Analysis Strategy](https://share.gemini.google/DXxULkQaYJdL) forensic audit into an end-to-end engineering, data-pipeline, editorial, distribution, and B2B sponsorship architecture—preserving The Crude Oracle's strict source-attribution and FCA-safe non-recommendation governance while eliminating every adoption blocker for financial media, investment banks, investment funds, and hedge funds.

---

## 1. Forensic Audit Diagnosis & Root-Cause Matrix

| Audit Blocker | Live / Repo Root Cause | Global Plan Resolution |
| :--- | :--- | :--- |
| **1. 5–8 Day Spot Price Latency & Copy Contradiction** | `RBRTE`, `RWTC`, and `RNGWHHD` on EIA API v2 publish in a weekly Wednesday WPSR batch; inconsistent cadence copy across pages; no licensed EOD futures curve adapter. | Build pluggable CME/ICE EOD & delayed futures curve spine ([`futures-provider.ts`](../src/lib/futures-provider.ts)) for Databento / Barchart OnDemand (M1–M12 strips, M1–M2 & M1–M6 spreads), unify Wednesday EIA cadence disclosures across [`/media-kit`](../src/app/media-kit/page.tsx), and add physical-to-paper linkage primers (Dated Brent CFDs, Brent–Dubai EFS, Midland/Houston arbs). |
| **2. Unpopulated Watchlists, Frozen July Demos & `(sample)` Strings** | `SMPL-*` placeholders in [`investment-watchlist.json`](../data/investment-watchlist.json) produced 12 `"0 published"` shells; literal `(sample)` text in [`daily-briefing.json`](../data/daily-briefing.json); 4 links on [`/research-library`](../src/app/research-library/page.tsx) routed to `/subscribe`; Modules 2, 4, 6 mixed archived July demos with live tools. | Populate **25 verified listed energy operators** (10 UKCS/European + 15 global majors, LNG, midstream, OFS, refiners, tankers) with NSTA field mappings and primary LSE RNS / SEC EDGAR filings; purge all `(sample)` text; upgrade `/daily-briefing` to an automated live desk synthesis; create full `/research-library/[id]` report pages with `David John Miller CEng` bylines; group Modules 2, 4, 6 into a clearly labeled **Methodology Sandbox**. |
| **3. Stale Manual OPEC Cards vs. Automated STEO 0.01 mb/d Anomaly** | Automated EIA STEO `COPS_OPEC` reads `0.00–0.02 mb/d` following UAE's May 2026 OPEC exit and Hormuz shut-in accounting without explanation; forecast months mixed with observed history. | Expand [`steo.ts`](../src/lib/steo.ts) with `PADI_OPEC` & `PADI_NONOPEC` unplanned outages, strictly separate observed/estimated months from STEO projections, and publish a forensic **UAE May 2026 OPEC Exit & Hormuz Shut-In Accounting Explainer** across `/opec-supply-risk`, `/tools/balance-engine`, and `/research-library/opec-spare-capacity-forensics-2026`. |
| **4. Shallow Public-Data Depth (4 WPSR Series, WTI-Only COT, No Global Hubs or NSTA)** | `/eia-weekly` omitted SPR reconciliation, refinery runs, trade flows, and the EIA adjustment factor; `/tools/positioning` omitted ICE Brent/Gasoil COT; no JODI/FOIZ/PAJ global hub synthesis or NSTA UKCS PPRS data. | Expand `/eia-weekly` to 10 WPSR series + **Commercial vs. SPR Net Reconciliation** + **COVID 2020–2021 Exclusion Toggle** + **4-Week Rolling Adjustment Factor Forensics**; ingest live **ICE Futures Europe COT** (Brent, Gasoil, Dubai) + **CFTC Disaggregated COT** (WTI, RBOB, ULSD, Henry Hub) with **52-Week Crowding Z-Scores**; launch **4-Hub Global Visible Inventory & JODI Tracker** (`/tools/global-inventories`) and **NSTA UKCS PPRS Field Production + UKCS Fiscal Calculator** (`/tools/ukcs-fiscal`). |
| **5. Rendering Fragility, Ticker Glitch & Unbranded Newsletter URL** | `cot.netChange` (`-9900`) lacked locale formatting/separators in [`layout.tsx`](../src/app/layout.tsx); newsletter CTAs pointed to raw `thes-newsletter-dc1bd0.beehiiv.com`; `$100/month` rate card anchored newsletter at ~\$5/send and listed 9 unbuilt slots. | Format ticker deltas cleanly (`-9,900`) with screen-reader/crawler separators; ensure deterministic server-rendered HTML across all routes; switch to branded `briefing.thecrudeoracle.com` + 2-question institutional role/sector onboarding; overhaul `/advertise` and `/media-kit` to custom-quoted multi-touch **Enterprise B2B Founding Partner Packages**. |

---

## 2. Target System & Data Architecture

```mermaid
flowchart TD
    subgraph Official_Feeds["Automated Official Public & Licensed Feeds"]
        EIA["U.S. EIA API v2\nSpot + 10-Series WPSR + STEO"]
        COT["Dual COT Engine\nCFTC Socrata + ICE Europe CSVs"]
        NSTA["UK NSTA ArcGIS REST\nPPRS Monthly Field Production"]
        JODI["Global Visible Hubs\nJODI 2026 CSV + GIE AGSI+ + FOIZ/PAJ"]
        MACRO["FRED + GDELT DOC 2.0\nDollar, 10Y Real Yield, Chokepoint News"]
        FUT["Pluggable EOD Futures Spine\nDatabento / Barchart M1-M12"]
    end

    subgraph Core_Platform["The Crude Oracle Next.js Server-Rendered Terminal"]
        TAPE["Sticky Multi-Zone Desk Tape\n+ CMD K / CMD J Terminal"]
        BRIEF["Automated Daily Note (/daily)\n& 11-Part Desk Briefing (/daily-briefing)"]
        TOOLS["Live Institutional Toolkit\nBalance · Curve/Cracks · Dual COT · Global Hubs · UKCS Fiscal"]
        COMP["25-Company Intelligence Hub\nNSTA Field-to-Ticker + LSE RNS / SEC Filings"]
        CHARTBOOK["Monthly Global & UKCS Oil Chartbook\n(/chartbook Printable PDF + Role Capture)"]
    end

    subgraph Distribution_Monetization["Institutional Distribution & B2B Sponsorship"]
        EXPORT["Permissionless Media License\nHi-Res Watermarked PNG · CSV · Citation"]
        SEARCH["Google Preferred Sources\n+ AI Answer-Engine Schema & llms.txt"]
        SPONSOR["Enterprise B2B Sponsorship Engine\nETRM · Data APIs · Exchanges · Basin Summits"]
    end

    EIA --> TAPE
    EIA --> BRIEF
    EIA --> TOOLS
    COT --> TOOLS
    NSTA --> COMP
    NSTA --> TOOLS
    JODI --> TOOLS
    MACRO --> TOOLS
    FUT --> TOOLS
    BRIEF --> CHARTBOOK
    TOOLS --> CHARTBOOK
    TOOLS --> EXPORT
    CHARTBOOK --> SPONSOR
    EXPORT --> SEARCH
```

---

## 3. Detailed Engineering Workstreams (Executed in Repository)

### Workstream A: Immediate Triage, Placeholder Purge & Navigation Hygiene
1. **Header Tape Fix ([`src/app/layout.tsx`](../src/app/layout.tsx), [`TerminalChrome.tsx`](../src/components/shell/TerminalChrome.tsx))**:
   - Format integer COT changes with `toLocaleString("en-GB")` (`-9,900` instead of `-9900`) and add explicit spacing so crawlers never merge `-9900` with `DELAYED EIA SPOT`.
2. **Eliminate `(sample)` Strings & Upgrade `/daily-briefing` ([`data/daily-briefing.json`](../data/daily-briefing.json), [`src/app/daily-briefing/page.tsx`](../src/app/daily-briefing/page.tsx), [`scripts/check-visitor-placeholders.mjs`](../scripts/check-visitor-placeholders.mjs))**:
   - Remove all `(sample)` / `(sample figure)` text from archived July briefings and add `data/daily-briefing.json`, `data/investment-watchlist.json`, `data/company-intelligence.json`, and `data/research-library.json` to `scripts/check-visitor-placeholders.mjs`.
   - Rebuild `/daily-briefing` to generate a live, server-rendered **11-Part Multi-Agency Desk Briefing** from current EIA spot, WPSR stocks/SPR/adjustment, STEO world balance, Dual CFTC+ICE COT, NSTA UKCS production, FRED macro, and GDELT news coverage, relegating the July 2026 static notes to a collapsed historical archive accordion.
3. **Research Library Full Articles & Bylines ([`data/research-library.json`](../data/research-library.json), [`src/app/research-library/page.tsx`](../src/app/research-library/page.tsx), [`src/app/research-library/[id]/page.tsx`](../src/app/research-library/[id]/page.tsx))**:
   - Attribute all research notes to **David John Miller CEng**.
   - Publish a new November 2026 forensic brief: *"2026 OPEC Spare Capacity Forensics: UAE Exit, Hormuz Shut-Ins & EIA STEO Accounting"*.
   - Build dedicated server-rendered `/research-library/[id]` article routes for all 8 reports and point every card CTA directly to `/research-library/${note.id}`.
4. **Toolkit Live vs. Methodology Sandbox Separation ([`src/app/tools/page.tsx`](../src/app/tools/page.tsx))**:
   - Separate active automated modules (including new Module 9 **4-Hub Global Visible Inventory & JODI Tracker** and Module 12 **UKCS Fiscal & Basin Calculator**) from **Methodology Sandbox** modules (Modules 2, 4, and 6).
5. **Verified 25-Company Intelligence Hub ([`data/investment-watchlist.json`](../data/investment-watchlist.json), [`data/company-intelligence.json`](../data/company-intelligence.json))**:
   - Populate 25 verified listed energy companies across all 12 segments (10 UKCS/European operators mapped to NSTA PPRS fields + 15 global majors, Permian E&Ps, LNG liquefiers, midstream, OFS, offshore drillers, refiners, and crude tankers), strictly adhering to non-recommendation factual reporting with primary LSE RNS and SEC EDGAR links.

### Workstream B: Global Public-Data Engine & Pluggable Futures Spine
1. **Pluggable Licensed Futures Curve Adapter ([`src/lib/futures-provider.ts`](../src/lib/futures-provider.ts) & [`/tools/curve-monitor`](../src/app/tools/curve-monitor/page.tsx))**:
   - Support EOD/delayed M1–M12 strips for NYMEX WTI (`CL`), ICE Brent (`BRN`), RBOB (`RB`), ULSD (`HO`), ICE Gasoil (`QS`), and Henry Hub (`NG`) via `BARCHART_API_KEY` or `DATABENTO_API_KEY` (gated by `FUTURES_PUBLIC_DISPLAY_APPROVED=true` for exchange compliance).
   - Compute M1–M2 prompt spread, M1–M6 timespread, and curve structure regime alongside live EIA spot cracks and a **Physical-to-Paper Linkage Reference** (Dated Brent CFDs, Brent–Dubai EFS, WTI Midland/MEH vs. Cushing).
2. **10-Series EIA WPSR + SPR Reconciliation + Adjustment Forensics + COVID Exclusion ([`src/lib/eia.ts`](../src/lib/eia.ts), [`src/lib/eia-weekly.ts`](../src/lib/eia-weekly.ts), [`src/lib/eia-seasonal.ts`](../src/lib/eia-seasonal.ts), [`SeasonalChart.tsx`](../src/components/viz/SeasonalChart.tsx))**:
   - Expand weekly pulls to include Strategic Petroleum Reserve (`WCSSTUS1`), U.S. Crude Production (`WCRFPUS2`), Refinery Crude Inputs (`WGIRIUS2`), Refinery Operable Utilization (`WPULEUS3`), Crude Imports (`WCRIMUS2`), Crude Exports (`WCREXUS2`), and Weekly Unaccounted-for Crude / Adjustment Factor (`WCRNTUS2`).
   - Reconcile **Commercial Crude (`WCESTUS1`) + SPR (`WCSSTUS1`) = Net Total U.S. Crude Stock Change**.
   - Compute **Weekly & 4-Week Rolling EIA Adjustment Factor** in `kb/d` and `mb/d`.
   - Add an interactive **Exclude 2020–2021 COVID Years** toggle on the 5-year seasonal stock band chart.
3. **Dual CFTC + ICE Futures Europe COT Crowding Engine ([`scripts/fetch_global_public_data.py`](../scripts/fetch_global_public_data.py), [`src/lib/cot-positioning.ts`](../src/lib/cot-positioning.ts), [`/tools/positioning`](../src/app/tools/positioning/page.tsx))**:
   - Ingest 52 weeks of live CFTC Disaggregated COT (`WTI`, `RBOB`, `ULSD`, `Henry Hub`) and ICE Futures Europe COT (`ICE Brent Crude`, `ICE Gasoil`, `ICE Dubai 1st Line`).
   - Compute 52-week Managed-Money Net Percentiles, **Crowding Z-Scores**, Open-Interest shares, and Long/Short ratios from real fetched history—retiring the stale July manual table.
4. **4-Hub Global Visible Inventory & JODI World Tracker ([`src/lib/global-inventories.ts`](../src/lib/global-inventories.ts), [`/tools/global-inventories`](../src/app/tools/global-inventories/page.tsx))**:
   - Ingest live 2026 **JODI-Oil World Database** monthly closing stocks, indigenous crude production, refinery intake, and demand across 11 key economies (`US`, `CN`, `IN`, `JP`, `SA`, `AE`, `SG`, `KR`, `GB`, `DE`, `NL`), unified alongside U.S. EIA WPSR, European GIE AGSI+ storage, and Fujairah FOIZ / PAJ Japan hub monitors.
5. **NSTA UKCS PPRS Field Production & Interactive UKCS Fiscal Calculator ([`src/lib/nsta-ukcs.ts`](../src/lib/nsta-ukcs.ts), [`/north-sea`](../src/app/north-sea/page.tsx), [`/tools/ukcs-fiscal`](../src/app/tools/ukcs-fiscal/page.tsx))**:
   - Ingest keyless UK Open Government Licence **NSTA PPRS** monthly field-level oil, condensate, and gas production (`PERIODYRMN = 202608` and 12-month history), operator rankings, and regional hub splits (`WoS`, `CNS`, `NNS`, `SNS`).
   - Launch the interactive **UKCS Fiscal & Cash-Flow Calculator** modeling Ring Fence CT (30%), Supplementary Charge (10%), Energy Profits Levy (38% headline / 78% total marginal rate), capital allowance scenarios, and post-tax FCF/boe sensitivity.
6. **STEO Outages, Three-Agency Balance Matrix & 60-Day Macro Correlations ([`src/lib/steo.ts`](../src/lib/steo.ts), [`/tools/balance-engine`](../src/app/tools/balance-engine/page.tsx), [`scripts/build_oracle_intelligence.py`](../scripts/build_oracle_intelligence.py))**:
   - Add `PADI_OPEC` and `PADI_NONOPEC` outage series, separate historical estimates from STEO forecasts, add the **IEA vs. OPEC MOMR vs. EIA STEO Methodology & Divergence Matrix**, and add **60-day rolling macro correlations** (`DTWEXBGS`, `DFII10` vs. WTI, Brent, spread, and 3-2-1 crack).

### Workstream C: Media Chart Licensing, Monthly Chartbook & Institutional B2B Sponsorship Reset
1. **Universal Chart Export Toolbar & Accredited Media License ([`ChartExportBar.tsx`](../src/components/charts/ChartExportBar.tsx))**:
   - Add `Download CSV`, `Save Hi-Res PNG` (watermarked `THE CRUDE ORACLE · THECRUDEORACLE.COM`), and `Copy Citation` controls to charts across the platform, backed by an explicit permissionless **Media & Analyst Chart Reproduction Policy**.
2. **Monthly Global & UKCS Oil Chartbook ([`/chartbook`](../src/app/chartbook/page.tsx))**:
   - Publish Issue #1 of the print-optimized **Monthly Global & UKCS Oil Chartbook** combining US WPSR/SPR, STEO world balance, Dual CFTC+ICE COT, JODI global stocks, and NSTA UKCS field production, paired with corporate role/sector capture.
3. **B2B Sponsorship & Media Kit Reset ([`data/sponsor-slots.json`](../data/sponsor-slots.json), [`src/lib/rate-card.ts`](../src/lib/rate-card.ts), [`/advertise`](../src/app/advertise/page.tsx), [`/media-kit`](../src/app/media-kit/page.tsx))**:
   - Retire all `$100/month` prices and all 9 unbuilt `"once they exist"` placeholder slots.
   - Replace with **6 live institutional B2B placements** and **3 multi-touch Founding Partner Packages** (including a **Phase 1 Market-Data API Barter Partnership** for CME/ICE futures vendors), structured around enterprise ETRM/CTRM, Satellite/Maritime Data APIs, Exchanges/Clearing, and Basin Advisory sponsors using high-CTR research/white-paper lead magnets.

---

## 4. Phased 36-Month Commercial & Distribution Execution Roadmap

| Phase & Window | Product & Distribution Milestones | Target Scale | Sponsorship Architecture & Modeled Run-Rate |
| :--- | :--- | :--- | :--- |
| **Phase 0: Days 1–60**<br>*Platform Reset & Futures Barter* | Complete 14-day triage; deploy 4-Hub JODI/EIA inventory, Dual CFTC+ICE COT, NSTA UKCS PPRS & Fiscal Calculator, Chart Export Toolbar, and `/chartbook`; map DNS CNAME `briefing.thecrudeoracle.com`; execute CME/ICE EOD futures barter with Databento or Barchart. | 1,500 verified corporate subscribers · 10,000 monthly visits | Custom Founding Partner inquiry model (max 25% launch discount with explicit expiry) + Phase 1 Data-for-Sponsorship Barter. |
| **Phase 1: Months 3–6**<br>*Credibility & `#OOTT` Traction* | Automated Wednesday 10:33 ET WPSR `#OOTT` chart threads on X/Bluesky; Friday Dual COT crowding threads; Monthly Global & UKCS Oil Chartbook PDF editions; rapid 500-word anomaly briefs. | 5,000 verified subscribers (~48% open rate) · 25,000 monthly visits | \$85 list CPM anchor (\$425 primary + \$255 secondary across 20 weekday sends at 50% fill = \$6,800/mo) + \$2,500/mo EIA/Web anchor + \$4,500/qtr Chartbook co-brand = **\$10,800/mo (\$129,600/yr)**. |
| **Phase 2: Months 6–18**<br>*Institutional Desk Adoption* | Expand verified company coverage to 30 global/UKCS names; automated IEA-vs-OPEC-vs-EIA revision tracker; publish verified institutional role breakdown (% banks, hedge funds, physical traders, operators) on `/media-kit` & B2B marketplaces (Paved, SponsorGap). | 18,000 verified subscribers (~45% open rate) · 120,000 monthly visits | \$100 institutional commodity list CPM (\$1,800 primary, \$1,080 secondary, \$450 classified at 70% fill = \$46,620/mo) + \$8,000/mo category/EIA takeovers + \$15,000/qtr Chartbook = **\$59,620/mo (\$715,440/yr)**. |
| **Phase 3: Months 18–36**<br>*Category-Leading Open Oil Terminal* | Syndicate macro & UKCS research into Interactive Brokers Research Marketplace, OpenBB connectors, and permissioned institutional terminals (Bloomberg independent research contributor track); launch quarterly sponsored virtual analyst roundtables. | 45,000 verified subscribers (~42% open rate) · 450,000 desktop-heavy monthly visits | \$115 list CPM (\$5,175 primary send across full inventory at 75% fill = \$143,606/mo) + \$25,000/mo enterprise module co-brands + \$45,000/qtr flagship report/roundtable packages = **\$183,606/mo (\$2.20M/yr)**. |

---

## 5. Verification & Quality Gates (Completed & Passed)

1. **Automated Data Ingestion (`scripts/fetch_global_public_data.py` & `scripts/build_oracle_intelligence.py`)**: Executed live (exit code `0`) generating [`public/data/global_positioning.json`](../public/data/global_positioning.json) (52w CFTC + ICE COT across 7 contracts), [`public/data/global_inventories.json`](../public/data/global_inventories.json) (JODI-Oil 11 economies), [`public/data/nsta_ukcs.json`](../public/data/nsta_ukcs.json) (NSTA PPRS August 2026 across 170 fields), and 60-day FRED macro correlations in [`public/data/oracle_intelligence.json`](../public/data/oracle_intelligence.json).
2. **Placeholder & Sample Purge (`node scripts/check-visitor-placeholders.mjs`)**: Audited all 12 visitor-facing JSON datasets — zero `placeholder`, `(sample)`, or `SMPL-*` strings found.
3. **Typecheck & Test Suite (`npm run lint` & `npm run test:run`)**: Passed `tsc --noEmit` with zero errors and **47/47 test suites (332 passing tests)** covering Dual COT stats, SPR reconciliation, 4-week adjustment forensics, ex-COVID seasonal bands, UKCS 78% EPL fiscal math, 25-company watchlist integrity, route title lengths (`<= 60` chars), sitemap sync, and B2B sponsorship schemas.
4. **Full Production Build (`EIA_API_KEY="" npm run build`)**: Compiled and prerendered **70/70 static & SSG pages** cleanly.
