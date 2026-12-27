import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";

const page = readFileSync(
  join(process.cwd(), "src/app/eia-preview/2026-12-23/page.tsx"),
  "utf8"
);

describe("pre-EIA one-pager 2026-12-23", () => {
  it("labels every preview figure by source type and vintage", () => {
    expect(page).toContain("+2.484");
    expect(page).toContain("API estimate");
    expect(page).toContain("Wall Street Journal survey");
    expect(page).toContain("Reuters poll");
    expect(page).toContain("five-year seasonal");
    expect(page).toContain("422.5");
    expect(page).not.toContain("awaited — due 15:30 GMT today");
    expect(page).toContain("+0.828, to 423.3");
    expect(page).toContain("Corrections note, 27 December 2026");
    expect(page).toContain("−0.764");
  });

  it("carries no live prices and no advice language", () => {
    expect(page).not.toMatch(/\$\d/);
    expect(page.toLowerCase()).not.toContain("buy");
    expect(page.toLowerCase()).not.toContain("sell");
    expect(page).toContain("Not trading advice");
  });

  it("links primary/credible sources with timestamps", () => {
    expect(page).toContain("https://ir.eia.gov/wpsr/overview.pdf");
    expect(page).toContain("22 Dec 2026 17:44 GMT");
    expect(page).toContain("positions as of 16 Dec 2026");
  });
});
