export const MODULE_PATH = {
  spread: "/brent-wti-spread",
  eia: "/eia-weekly-petroleum-status",
  cot: "/cftc-cot-crude-oil",
  jodi: "/jodi-oil-global-supply-demand",
} as const;

export const MODULE_ANCHOR = {
  spread: "delayed Brent-WTI spread chart",
  eia: "EIA Weekly Crude Oil Inventories dashboard",
  cot: "CFTC COT crude oil positioning chart",
  jodi: "JODI-Oil global supply & demand data",
} as const;

export type EditorialPart =
  | { type: "text"; value: string }
  | { type: "link"; href: string; value: string };

export interface ModuleEditorial {
  heading: string;
  paragraphs: EditorialPart[][];
}

export interface ModuleLandingCopy {
  path: string;
  title: string;
  description: string;
  eyebrow: string;
  h1: string;
  editorial: ModuleEditorial;
}

function text(value: string): EditorialPart {
  return { type: "text", value };
}

function link(href: string, value: string): EditorialPart {
  return { type: "link", href, value };
}

export function moduleEditorialWordCount(editorial: ModuleEditorial): number {
  const body = editorial.paragraphs.map((paragraph) => paragraph.map((part) => part.value).join("")).join(" ");
  return `${editorial.heading} ${body}`.trim().split(/\s+/).filter(Boolean).length;
}

const spreadEditorial: ModuleEditorial = {
  heading: "What the spread measures",
  paragraphs: [
    [
      text(
        "The Brent–WTI spread is the same-day gap between the Europe Brent spot price, EIA series RBRTE, and the Cushing, Oklahoma WTI spot price, EIA series RWTC, in dollars per barrel. It measures how the waterborne North Sea benchmark sits against the inland US benchmark that delivers at Cushing. The chart uses those two EIA daily spot prints on shared trade dates."
      ),
    ],
    [
      text(
        "The official source is the U.S. Energy Information Administration "
      ),
      link("https://www.eia.gov/opendata/", "Open Data API"),
      text(
        ", on the petroleum spot-price route. EIA publishes a price for each trading day and releases the new batch once a week alongside the Weekly Petroleum Status Report (typically Wednesdays, or Thursdays after a US federal holiday). Desks watch the spread because it prices the US export valve: the Cushing-to-Gulf pipeline tariff, dock costs and freight, set against the Brent premium. A wide gap pulls barrels toward the coast and can draw Cushing. A narrow gap leaves more crude inland."
      ),
    ],
    [
      text("Read the spread with the other official series on this site. The "),
      link(MODULE_PATH.eia, MODULE_ANCHOR.eia),
      text(
        " shows Cushing and US commercial crude for the week the arbitrage is being tested. That report is released on Wednesdays at 10:30 AM ET, or on Thursday after a US federal holiday. The "
      ),
      link(MODULE_PATH.cot, MODULE_ANCHOR.cot),
      text(", released on CFTC's Wednesday and Friday cycle, shows whether managed money is leaning with that physical signal. The "),
      link(MODULE_PATH.jodi, MODULE_ANCHOR.jodi),
      text(" places the US week inside monthly production, refinery intake, and stock changes."),
    ],
  ],
};

const eiaEditorial: ModuleEditorial = {
  heading: "What weekly crude inventories measure",
  paragraphs: [
    [
      text(
        "US commercial crude inventories are the crude oil held in the United States outside the Strategic Petroleum Reserve. The chart compares this year's path with last year and a five-year seasonal band, so a draw or a build is judged against the calendar as well as against the prior week. Cushing, Oklahoma, is in the same weekly release and is the delivery point that anchors WTI."
      ),
    ],
    [
      text(
        "The official source is the U.S. Energy Information Administration Weekly Petroleum Status Report. EIA releases it on Wednesdays at 10:30 AM ET, or on Thursday after a US federal holiday. The report covers the week ending the previous Friday. Stocks are survey estimates in million barrels from that weekly publication."
      ),
    ],
    [
      text(
        "Desks watch the report because it is the fastest official US crude balance: commercial stocks, Cushing, refinery runs, gasoline and distillate stocks, and net crude trade. A miss versus the five-year average moves flat price and prompt timespreads before the next cargo window. Use the "
      ),
      link(MODULE_PATH.spread, MODULE_ANCHOR.spread),
      text(" when the question is whether the stock change pays for US exports. Use the "),
      link(MODULE_PATH.cot, MODULE_ANCHOR.cot),
      text(", published on CFTC's Wednesday and Friday cycle, when the question is whether managed money can absorb the surprise. Use the "),
      link(MODULE_PATH.jodi, MODULE_ANCHOR.jodi),
      text(" when the US week needs monthly production, refinery intake, and stock-change context."),
    ],
  ],
};

const cotEditorial: ModuleEditorial = {
  heading: "What crude oil positioning measures",
  paragraphs: [
    [
      text(
        "Managed-money positioning in NYMEX WTI is the speculative futures book in the CFTC Commitments of Traders report. The chart shows that category's net contracts, together with the long and short legs, from the same weekly file the positioning module already loads. A positive net means more managed-money longs than shorts. The series describes open interest in the futures book."
      ),
    ],
    [
      text(
        "The official source is the U.S. Commodity Futures Trading Commission Disaggregated Commitments of Traders report for NYMEX crude oil. From mid-December 2026 CFTC releases it on Wednesday and Friday. Each print is as of the CFTC report date shown: the Wednesday report is the previous Monday, and the Friday report is the previous Wednesday."
      ),
    ],
    [
      text(
        "Desks watch the net because a crowded long or a crowded short changes how the next fundamental print trades. Length that is already extended can liquidate on a stock build. A stretched short can cover on a supply outage. Read Friday's book against the "
      ),
      link(MODULE_PATH.eia, MODULE_ANCHOR.eia),
      text(
        ", released on Wednesdays at 10:30 AM ET, or on Thursday after a US federal holiday. Read it against the "
      ),
      link(MODULE_PATH.spread, MODULE_ANCHOR.spread),
      text(
        ", which shows whether the physical arbitrage agrees with the futures lean. Monthly production, refinery intake, and stock changes sit in the "
      ),
      link(MODULE_PATH.jodi, MODULE_ANCHOR.jodi),
      text("."),
    ],
  ],
};

const jodiEditorial: ModuleEditorial = {
  heading: "What the JODI-Oil balance measures",
  paragraphs: [
    [
      text(
        "JODI-Oil is the monthly oil database of the Joint Organisations Data Initiative. For each reporting economy it records crude production, refinery intake, and the change in closing crude stocks. The bars on this page are those three measures from the same JODI feed that fills the eleven-economy balance table. Production and intake are in million barrels per day. The stock change is the month-on-month move in closing crude stocks, in million barrels."
      ),
    ],
    [
      text(
        "The official source is the JODI-Oil World Database, published at jodidata.org by the IEF, the IEA, OPEC, APEC, Eurostat, and the UN Statistics Division. National administrations submit monthly, for a month that has already closed. The cadence is monthly, so the file sits beside the weekly EIA report and does not replace it."
      ),
    ],
    [
      text(
        "Desks use the monthly file to see whether a US stock move is local or shared. Production shows where barrels are coming from, refinery intake shows where they are being run, and the stock change shows where they are landing. Set that picture next to the "
      ),
      link(MODULE_PATH.eia, MODULE_ANCHOR.eia),
      text(
        " for the US week, released on Wednesdays at 10:30 AM ET, or on Thursday after a US federal holiday. Set it next to the "
      ),
      link(MODULE_PATH.spread, MODULE_ANCHOR.spread),
      text(" for export economics, and next to the "),
      link(MODULE_PATH.cot, MODULE_ANCHOR.cot),
      text(", released on CFTC's Wednesday and Friday cycle, for the futures book that has to carry the balance."),
    ],
  ],
};

export const MODULE_LANDINGS = {
  spread: {
    path: MODULE_PATH.spread,
    title: "Brent-WTI Spread: EIA Daily Spot | The Crude Oracle",
    description:
      "Track the delayed EIA Brent-WTI spot spread with historical charts, arbitrage context, and daily spot pricing. Free, open-access data for energy desks.",
    eyebrow: "EIA daily spot",
    h1: "Brent–WTI spread",
    editorial: spreadEditorial,
  },
  eia: {
    path: MODULE_PATH.eia,
    title: "EIA Weekly Crude Inventories: WPSR Data | The Crude Oracle",
    description:
      "Monitor weekly US crude oil inventories, Cushing stocks, and refinery utilization from the EIA Petroleum Status Report. Delayed public charts.",
    eyebrow: "EIA Weekly Petroleum Status Report",
    h1: "EIA weekly crude inventories",
    editorial: eiaEditorial,
  },
  cot: {
    path: MODULE_PATH.cot,
    title: "CFTC COT Crude Oil Positioning Chart | The Crude Oracle",
    description:
      "Analyze weekly CFTC Commitments of Traders data for WTI crude oil. Track managed money net long/short positioning with free, open-access charts.",
    eyebrow: "CFTC Disaggregated COT",
    h1: "CFTC COT crude oil positioning",
    editorial: cotEditorial,
  },
  jodi: {
    path: MODULE_PATH.jodi,
    title: "JODI-Oil Global Supply & Demand Data | The Crude Oracle",
    description:
      "Explore global crude oil production, refinery intake, and stock changes from JODI-Oil. Free, institutional-grade energy macro data and charts.",
    eyebrow: "JODI-Oil World Database",
    h1: "JODI-Oil supply and demand",
    editorial: jodiEditorial,
  },
} as const satisfies Record<string, ModuleLandingCopy>;
