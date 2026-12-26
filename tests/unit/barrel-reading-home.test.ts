import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("homepage barrel reading", () => {
  const page = readFileSync(resolve(process.cwd(), "src/app/page.tsx"), "utf8");
  const view = readFileSync(resolve(process.cwd(), "src/components/BarrelReading.tsx"), "utf8");

  it("puts the current barrel, the reading and the scored record on the homepage", () => {
    expect(page).toContain("BarrelReading");
    expect(page).toContain("buildBarrelReading");
    expect(page).toContain("getPublishedPrices");
    expect(view).toContain("Current barrel price and the desk reading");
    expect(view).toContain("How often this reading was right");
    expect(view).toContain("not a recommendation to buy, sell or hold");
    expect(view).not.toMatch(/certain|better than anyone/i);
  });
});
