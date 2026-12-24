import { readdirSync, readFileSync, statSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const SRC = path.resolve(__dirname, "../../src");

function sourceFiles(dir: string): string[] {
  const files: string[] = [];
  for (const entry of readdirSync(dir)) {
    const full = path.join(dir, entry);
    if (statSync(full).isDirectory()) files.push(...sourceFiles(full));
    else if (entry.endsWith(".ts") || entry.endsWith(".tsx")) files.push(full);
  }
  return files;
}

describe("Dataset and FAQPage JSON-LD", () => {
  const files = sourceFiles(SRC);

  it("emits each type at most once per file", () => {
    const duplicates: string[] = [];
    for (const file of files) {
      const text = readFileSync(file, "utf8");
      const dataset = text.match(/"@type"\s*:\s*"Dataset"/g)?.length ?? 0;
      const faq = text.match(/"@type"\s*:\s*"FAQPage"/g)?.length ?? 0;
      if (dataset > 1 || faq > 1) duplicates.push(`${path.relative(SRC, file)} dataset=${dataset} faq=${faq}`);
    }
    expect(duplicates).toEqual([]);
  });

  it("keeps FAQPage in the shared FAQ component and Dataset on the existing pages", () => {
    const faqFiles = files.filter((file) => /"@type"\s*:\s*"FAQPage"/.test(readFileSync(file, "utf8")));
    const datasetFiles = files.filter((file) => /"@type"\s*:\s*"Dataset"/.test(readFileSync(file, "utf8")));
    expect(faqFiles.map((file) => path.relative(SRC, file))).toEqual(["components/FAQ.tsx"]);
    expect(datasetFiles.length).toBeGreaterThan(0);
    for (const route of ["app/eia-weekly-petroleum-status/page.tsx"]) {
      const text = readFileSync(path.join(SRC, route), "utf8");
      expect(text, route).not.toMatch(/"@type"\s*:\s*"Dataset"/);
      expect(text, route).not.toMatch(/FAQPage|<FAQ/);
    }
    const jodi = readFileSync(path.join(SRC, "app/jodi-oil-global-supply-demand/page.tsx"), "utf8");
    expect(jodi).toMatch(/"@type"\s*:\s*"Dataset"/);
    expect(jodi).toMatch(/<FAQ/);
  });

  it("adds Dataset and FAQ structured data on methodology, positioning and COT pages", () => {
    for (const route of [
      "app/methodology/page.tsx",
      "app/tools/positioning/page.tsx",
      "app/cftc-cot-crude-oil/page.tsx",
      "app/brent-wti-spread/page.tsx",
    ]) {
      const text = readFileSync(path.join(SRC, route), "utf8");
      expect(text, route).toMatch(/"@type"\s*:\s*"Dataset"/);
      expect(text, route).toMatch(/<FAQ/);
    }
  });

  it("adds Dataset structured data on the gas and LNG page", () => {
    const text = readFileSync(path.join(SRC, "app/gas-lng/page.tsx"), "utf8");
    expect(text).toMatch(/"@type"\s*:\s*"Dataset"/);
    expect(text).toMatch(/RNGWHHD/);
    expect(text).toMatch(/AGSI\+/);
    expect(text).toMatch(/<FAQ/);
  });

  it("describes CFTC COT as a twice-weekly Wednesday and Friday release", () => {
    const text = readFileSync(path.join(SRC, "app/cftc-cot-crude-oil/page.tsx"), "utf8");
    expect(text).not.toMatch(/Weekly CFTC Disaggregated Commitments of Traders/);
    expect(text).toMatch(/twice weekly on Wednesday and Friday/);
  });
});
