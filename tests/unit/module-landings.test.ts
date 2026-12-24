import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  MODULE_ANCHOR,
  MODULE_LANDINGS,
  MODULE_PATH,
  moduleEditorialWordCount,
  type EditorialPart,
} from "@/lib/module-landings";

const ANCHORS = new Set<string>(Object.values(MODULE_ANCHOR));

function links(parts: EditorialPart[][]) {
  return parts.flat().flatMap((part) => (part.type === "link" ? [part] : []));
}

describe("module landing copy", () => {
  it("keeps each editorial between 150 and 250 words", () => {
    for (const page of Object.values(MODULE_LANDINGS)) {
      const words = moduleEditorialWordCount(page.editorial);
      expect(words, page.path).toBeGreaterThanOrEqual(150);
      expect(words, page.path).toBeLessThanOrEqual(250);
    }
  });

  it("cross-links the four modules with the required anchor phrases", () => {
    const seen = new Set<string>();
    for (const page of Object.values(MODULE_LANDINGS)) {
      const pageLinks = links(page.editorial.paragraphs);
      expect(pageLinks.length, page.path).toBeGreaterThan(0);
      for (const item of pageLinks) {
        if (item.href.startsWith("https://www.eia.gov/")) {
          expect(item.value.length, item.href).toBeGreaterThan(0);
          continue;
        }
        expect(ANCHORS.has(item.value), item.value).toBe(true);
        expect(item.href, page.path).not.toBe(page.path);
        expect(Object.values(MODULE_PATH)).toContain(item.href);
        seen.add(item.value);
      }
    }
    expect(Array.from(seen).sort()).toEqual(Array.from(ANCHORS).sort());
  });

  it("names the EIA Wednesday release and the CFTC Friday release", () => {
    const eia = MODULE_LANDINGS.eia.editorial.paragraphs.flat().map((part) => part.value).join("");
    const cot = MODULE_LANDINGS.cot.editorial.paragraphs.flat().map((part) => part.value).join("");
    const spreadParts = MODULE_LANDINGS.spread.editorial.paragraphs.flat();
    const spread = spreadParts.map((part) => part.value).join("");
    expect(eia).toContain("Wednesdays at 10:30 AM ET");
    expect(eia).toContain("Thursday after a US federal holiday");
    expect(cot).toContain("CFTC releases it on Wednesday and Friday");
    expect(spread).toContain("once a week alongside the Weekly Petroleum Status Report");
    expect(spread).toContain("typically Wednesdays, or Thursdays after a US federal holiday");
    expect(spread).not.toContain("following US business day");
    expect(spreadParts.some((part) => part.type === "link" && part.href === "https://www.eia.gov/opendata/")).toBe(true);
  });

  it("stores the weekly EIA recap as a fill-in template", () => {
    const template = readFileSync(resolve(process.cwd(), "briefings/content/weekly-eia-recap.md"), "utf8");
    expect(template).toContain(
      "# EIA Weekly Crude Oil Recap — [Month DD, YYYY]: [Draw/Build] of [X.X]M Barrels"
    );
    expect(template).toContain("Cushing, OK Hub");
    expect(template).toContain("Refinery Runs");
    expect(template).toContain("Product Balances (gasoline and distillates)");
    expect(template).toContain("Trade Flows (net crude imports)");
    expect(template).toContain("](/brent-wti-spread/)");
    expect(template).toContain("](/cftc-cot-crude-oil/)");
    expect(template).toContain("](/eia-weekly-petroleum-status/)");
    expect(template).toContain("](/jodi-oil-global-supply-demand/)");
    expect(template).not.toMatch(/\b\d{2,}\.\d\s*million barrels\b/);
  });
});
