import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

describe("news tape banner", () => {
  const chrome = readFileSync(resolve(process.cwd(), "src/components/shell/TerminalChrome.tsx"), "utf8");
  const css = readFileSync(resolve(process.cwd(), "src/app/globals.css"), "utf8");

  it("scrolls the delayed tape as a bright news crawl", () => {
    expect(chrome).toContain('aria-label="Delayed market tape"');
    expect(chrome).toContain('copy="repeat"');
    expect(chrome).toContain("DELAYED");
    expect(css).toContain("@keyframes news-tape-scroll");
    expect(css).toContain("animation: news-tape-scroll 36s linear infinite");
    expect(css).toContain("background: #ffd400");
    expect(css).toContain("background: #e10600");
    expect(css).toContain("prefers-reduced-motion: reduce");
  });
});
