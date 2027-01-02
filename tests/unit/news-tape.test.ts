import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

describe("calm market tape", () => {
  const chrome = readFileSync("src/components/shell/TerminalChrome.tsx", "utf8");
  const css = readFileSync("src/styles/edition.css", "utf8");

  it("keeps delayed labelling and gives the reader manual controls", () => {
    expect(chrome).toContain('aria-label="Delayed market tape"');
    expect(chrome).toContain("TICKER_DELAYED_BADGE");
    expect(chrome).toContain("Previous market figures");
    expect(chrome).toContain("Next market figures");
    expect(chrome).not.toContain('copy="repeat"');
    expect(css).toContain("prefers-reduced-motion: reduce");
    expect(css).not.toMatch(/news-tape-scroll|#ffd400|#e10600/);
  });
});
