import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { dataCatalogJsonLd } from "@/lib/data-catalog";

describe("data sources catalogue", () => {
  it("links each primary authority and publishes a DataCatalog", () => {
    const page = readFileSync(resolve(process.cwd(), "src/app/data-sources/page.tsx"), "utf8");
    for (const href of [
      "https://www.eia.gov/dnav/pet/pet_pri_spt_s1_d.htm",
      "https://www.eia.gov/opendata/",
      "https://www.eia.gov/petroleum/supply/weekly/",
      "https://www.eia.gov/outlooks/steo/",
      "https://publicreporting.cftc.gov/d/72hh-3qpy",
      "https://www.ice.com/report/122",
      "https://www.nstauthority.co.uk/data-and-insights/data/themes/production/",
      "https://www.jodidata.org/oil/",
      "https://fred.stlouisfed.org/",
      "https://www.nationalarchives.gov.uk/doc/open-government-licence/version/3/",
    ]) {
      expect(page).toContain(href);
    }
    expect(page).not.toContain("theice.com/marketdata/reports/122");
    const catalog = dataCatalogJsonLd();
    expect(catalog["@type"]).toBe("DataCatalog");
    expect(catalog["@id"]).toBe("https://www.thecrudeoracle.com/data-sources#catalog");
    const datasets = catalog.dataset as Array<Record<string, unknown>>;
    expect(datasets.length).toBeGreaterThan(8);
    const gie = datasets.filter((row) => String(row.name).includes("GIE"));
    expect(gie).toHaveLength(2);
    for (const row of gie) {
      expect(String(row.description)).toMatch(/unavailable/i);
      expect(row.temporalCoverage).toBeUndefined();
    }
    const nsta = datasets.find((row) => String(row.name).includes("NSTA"));
    expect(nsta?.temporalCoverage).toBe("2026-09");
    expect(nsta?.isAccessibleForFree).toBe(true);
  });
});
