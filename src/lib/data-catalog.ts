import { getGlobalPositioningFeed } from "@/lib/cot-positioning";
import { getGlobalInventoriesFeed } from "@/lib/global-inventories";
import { getNstaUkcsFeed } from "@/lib/nsta-ukcs";
import { getMonitorFeed } from "@/lib/oracle-intelligence";
import { readSteoSnapshot } from "@/lib/steo";
import { SITE } from "@/lib/site";

const EIA_LICENSE = "https://www.eia.gov/about/copyrights_reuse.php";
const OGL = "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/";
const CFTC_SOURCE = "https://publicreporting.cftc.gov/d/72hh-3qpy";
const ICE_SOURCE = "https://www.ice.com/report/122";
const NSTA_SOURCE = "https://www.nstauthority.co.uk/data-and-insights/data/themes/production/";
const JODI_SOURCE = "https://www.jodidata.org/oil/";
const FRED_SOURCE = "https://fred.stlouisfed.org/";

interface CatalogDataset {
  name: string;
  creatorName: string;
  creatorUrl: string;
  isBasedOn: string;
  license?: string;
  variableMeasured: { name: string; unitText: string }[];
  temporalCoverage?: string;
  dateModified?: string;
  description?: string;
}

function monthCoverage(period: string | null | undefined): string | undefined {
  if (!period) return undefined;
  if (/^\d{4}-\d{2}$/.test(period)) return period;
  if (/^\d{4}-\d{2}-\d{2}/.test(period)) return period.slice(0, 10);
  return undefined;
}

function datasets(): CatalogDataset[] {
  const monitor = getMonitorFeed();
  const nsta = getNstaUkcsFeed();
  const steo = readSteoSnapshot();
  const positioning = getGlobalPositioningFeed();
  const prices = monitor.prices.status === "ok" ? monitor.prices : null;
  const inventories = monitor.inventories.status === "ok" ? monitor.inventories : null;
  const macro = monitor.macro.status === "ok" ? monitor.macro : null;
  const jodi = getGlobalInventoriesFeed();
  const jodiAsOf = jodi.as_of;
  const jodiFetched = jodi.fetched_utc;

  return [
    {
      name: "EIA Europe Brent and WTI Cushing daily spot",
      creatorName: "U.S. Energy Information Administration",
      creatorUrl: "https://www.eia.gov/",
      isBasedOn: "https://www.eia.gov/dnav/pet/pet_pri_spt_s1_d.htm",
      license: EIA_LICENSE,
      variableMeasured: [
        { name: "Europe Brent spot (RBRTE)", unitText: "USD/bbl" },
        { name: "WTI Cushing spot (RWTC)", unitText: "USD/bbl" },
      ],
      temporalCoverage: monthCoverage(prices?.asOf),
      dateModified: prices?.fetchedUtc ?? undefined,
    },
    {
      name: "EIA Henry Hub natural gas spot",
      creatorName: "U.S. Energy Information Administration",
      creatorUrl: "https://www.eia.gov/",
      isBasedOn: "https://www.eia.gov/opendata/",
      license: EIA_LICENSE,
      variableMeasured: [{ name: "Henry Hub spot (RNGWHHD)", unitText: "USD/MMBtu" }],
      temporalCoverage: monthCoverage(prices?.asOf),
      dateModified: prices?.fetchedUtc ?? undefined,
    },
    {
      name: "EIA Weekly Petroleum Status Report",
      creatorName: "U.S. Energy Information Administration",
      creatorUrl: "https://www.eia.gov/",
      isBasedOn: "https://www.eia.gov/petroleum/supply/weekly/",
      license: EIA_LICENSE,
      variableMeasured: [
        { name: "US commercial crude stocks (WCESTUS1)", unitText: "thousand barrels" },
        { name: "Cushing crude stocks (W_EPC0_SAX_YCUOK_MBBL)", unitText: "thousand barrels" },
      ],
      temporalCoverage: monthCoverage(inventories?.asOf),
      dateModified: inventories?.fetchedUtc ?? undefined,
    },
    {
      name: "EIA Short-Term Energy Outlook",
      creatorName: "U.S. Energy Information Administration",
      creatorUrl: "https://www.eia.gov/",
      isBasedOn: "https://www.eia.gov/outlooks/steo/",
      license: EIA_LICENSE,
      variableMeasured: [
        { name: "World petroleum consumption", unitText: "million barrels per day" },
        { name: "OPEC spare capacity", unitText: "million barrels per day" },
      ],
      temporalCoverage: monthCoverage(steo?.lastHistoricalMonth ?? steo?.releaseDate),
      dateModified: steo?.fetchedAt,
    },
    {
      name: "CFTC Disaggregated Commitments of Traders",
      creatorName: "U.S. Commodity Futures Trading Commission",
      creatorUrl: "https://www.cftc.gov/",
      isBasedOn: CFTC_SOURCE,
      variableMeasured: [{ name: "Managed-money net position", unitText: "contracts" }],
      temporalCoverage: monthCoverage(positioning.as_of),
      dateModified: positioning.fetched_utc,
    },
    {
      name: "ICE Futures Europe Commitments of Traders",
      creatorName: "ICE Futures Europe",
      creatorUrl: "https://www.ice.com/",
      isBasedOn: ICE_SOURCE,
      variableMeasured: [{ name: "Managed-money net position", unitText: "contracts" }],
      temporalCoverage: monthCoverage(positioning.as_of),
      dateModified: positioning.fetched_utc,
    },
    {
      name: "NSTA UKCS field production (PPRS)",
      creatorName: "North Sea Transition Authority",
      creatorUrl: "https://www.nstauthority.co.uk/",
      isBasedOn: NSTA_SOURCE,
      license: OGL,
      variableMeasured: [
        { name: "UKCS oil and gas production", unitText: "thousand barrels of oil equivalent per day" },
      ],
      temporalCoverage: monthCoverage(nsta.as_of),
      dateModified: nsta.fetched_utc,
    },
    {
      name: "JODI-Oil world database",
      creatorName: "Joint Organisations Data Initiative",
      creatorUrl: "https://www.jodidata.org/",
      isBasedOn: JODI_SOURCE,
      variableMeasured: [
        { name: "Crude closing stocks", unitText: "million barrels" },
        { name: "Refinery intake", unitText: "million barrels per day" },
      ],
      temporalCoverage: monthCoverage(jodiAsOf),
      dateModified: jodiFetched,
    },
    {
      name: "Federal Reserve macro series via FRED",
      creatorName: "Federal Reserve Bank of St. Louis",
      creatorUrl: FRED_SOURCE,
      isBasedOn: FRED_SOURCE,
      variableMeasured: [
        { name: "Nominal broad U.S. dollar index (DTWEXBGS)", unitText: "index" },
        { name: "10-year Treasury real yield (DFII10)", unitText: "percent" },
      ],
      temporalCoverage: monthCoverage(macro?.asOf),
      dateModified: macro?.fetchedUtc ?? undefined,
    },
    {
      name: "GIE AGSI+ European gas storage",
      creatorName: "Gas Infrastructure Europe",
      creatorUrl: "https://agsi.gie.eu/",
      isBasedOn: "https://agsi.gie.eu/",
      variableMeasured: [{ name: "EU gas storage", unitText: "TWh" }],
      description: "Currently unavailable. This catalogue records no coverage for AGSI+.",
    },
    {
      name: "GIE ALSI European LNG send-out",
      creatorName: "Gas Infrastructure Europe",
      creatorUrl: "https://alsi.gie.eu/",
      isBasedOn: "https://alsi.gie.eu/",
      variableMeasured: [{ name: "EU LNG send-out", unitText: "GWh/d" }],
      description: "Currently unavailable. This catalogue records no coverage for ALSI.",
    },
  ];
}

/** DataCatalog for /data-sources. Dates come from loaded feeds, never typed by hand. */
export function dataCatalogJsonLd(): Record<string, unknown> {
  const catalogId = `${SITE.url}/data-sources#catalog`;
  return {
    "@context": "https://schema.org",
    "@type": "DataCatalog",
    "@id": catalogId,
    name: "The Crude Oracle official public data sources",
    url: `${SITE.url}/data-sources`,
    description:
      "Primary statistical agencies, series codes, licences and release cadences for the delayed public figures on The Crude Oracle.",
    isAccessibleForFree: true,
    dataset: datasets().map((row) => {
      const item: Record<string, unknown> = {
        "@type": "Dataset",
        name: row.name,
        creator: { "@type": "Organization", name: row.creatorName, url: row.creatorUrl },
        isBasedOn: row.isBasedOn,
        isAccessibleForFree: true,
        variableMeasured: row.variableMeasured.map((measure) => ({
          "@type": "PropertyValue",
          name: measure.name,
          unitText: measure.unitText,
        })),
      };
      if (row.license) item.license = row.license;
      if (row.temporalCoverage) item.temporalCoverage = row.temporalCoverage;
      if (row.dateModified) item.dateModified = row.dateModified;
      if (row.description) item.description = row.description;
      return item;
    }),
  };
}
