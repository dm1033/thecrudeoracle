/**
 * @vitest-environment jsdom
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import GooglePreferredSource from "@/components/GooglePreferredSource";
import robots from "@/app/robots";
import { pageMeta } from "@/lib/seo";
import { SITE } from "@/lib/site";

afterEach(() => {
  cleanup();
});

describe("Google Preferred Sources integration", () => {
  it("defines the official Google Preferred Sources URL and publisher script on SITE", () => {
    expect(SITE.googlePreferredSourceUrl).toBe("https://www.google.com/preferences/source?q=thecrudeoracle.com");
    expect(SITE.googlePreferredSourceScript).toBe("https://news.google.com/swg/js/v1/publisher.js");
  });

  it("renders both the official Google embed container and the direct source preferences deeplink", () => {
    const { container } = render(<GooglePreferredSource location="test_card" />);
    expect(screen.getByRole("heading", { name: /add the crude oracle as a preferred source on google/i })).toBeTruthy();
    const links = screen.getAllByRole("link");
    expect(links.some((link) => link.getAttribute("href") === SITE.googlePreferredSourceUrl)).toBe(true);
    const widget = container.querySelector("[google-add-preferred-source-btn]");
    expect(widget).not.toBeNull();
    expect(widget?.getAttribute("data-theme")).toBe("dark");
    expect(widget?.getAttribute("data-lang")).toBe("en");
  });

  it("renders the compact badge variant with the deeplink and official embed container", () => {
    const { container } = render(<GooglePreferredSource location="test_footer" compact />);
    const link = screen.getByRole("link", { name: /add as a preferred source on google/i });
    expect(link.getAttribute("href")).toBe(SITE.googlePreferredSourceUrl);
    expect(container.querySelector("[google-add-preferred-source-btn]")).not.toBeNull();
  });

  it("loads the Google publisher.js script in the root layout and links Preferred Sources in the footer, not the top bar", () => {
    const layout = readFileSync(resolve(process.cwd(), "src/app/layout.tsx"), "utf8");
    const footer = readFileSync(resolve(process.cwd(), "src/components/Footer.tsx"), "utf8");
    const chrome = readFileSync(resolve(process.cwd(), "src/components/shell/TerminalChrome.tsx"), "utf8");
    expect(layout).toContain("SITE.googlePreferredSourceScript");
    expect(footer).toContain("GooglePreferredSource");
    expect(footer).toContain("SITE.googlePreferredSourceUrl");
    expect(chrome).not.toContain("PREFER ON GOOGLE");
    expect(chrome).not.toContain("SITE.googlePreferredSourceUrl");
  });

  it("places GooglePreferredSource across the primary oil price and briefing pages", () => {
    const pages = [
      "src/app/page.tsx",
      "src/app/crude-oil-prices/page.tsx",
      "src/components/DailyNoteView.tsx",
      "src/app/eia-weekly/page.tsx",
      "src/app/dashboard/page.tsx",
      "src/app/daily-briefing/page.tsx",
      "src/app/about/page.tsx",
      "src/app/subscribe/page.tsx",
    ];
    for (const file of pages) {
      const content = readFileSync(resolve(process.cwd(), file), "utf8");
      expect(content, file).toContain("GooglePreferredSource");
    }
  });
});

describe("Oil price search & AI answer-engine optimization", () => {
  it("supports keywords in pageMeta and preserves oil price keywords on primary pages", () => {
    const meta = pageMeta("Crude Oil Prices — Brent and WTI", "Daily Brent and WTI prices.", "/crude-oil-prices", {
      keywords: ["oil price", "crude oil price", "Brent crude oil price", "WTI crude oil price"],
    });
    expect(meta.keywords).toEqual(["oil price", "crude oil price", "Brent crude oil price", "WTI crude oil price"]);
  });

  it("configures full snippet and large image previews for Google Search & AI Overviews in root layout", () => {
    const layout = readFileSync(resolve(process.cwd(), "src/app/layout.tsx"), "utf8");
    expect(layout).toContain('"max-snippet": -1');
    expect(layout).toContain('"max-image-preview": "large"');
    expect(layout).toContain('"/llms.txt"');
    expect(layout).toContain('"Crude oil price"');
  });

  it("explicitly allows all major AI search crawlers in robots.txt", () => {
    const rules = robots().rules;
    const list = Array.isArray(rules) ? rules : [rules];
    const agents = list.flatMap((rule) => (Array.isArray(rule.userAgent) ? rule.userAgent : [rule.userAgent]));
    for (const bot of [
      "GPTBot",
      "OAI-SearchBot",
      "ChatGPT-User",
      "ClaudeBot",
      "Claude-SearchBot",
      "PerplexityBot",
      "Perplexity-User",
      "Google-Extended",
      "GoogleOther",
      "Applebot-Extended",
      "CCBot",
    ]) {
      expect(agents).toContain(bot);
    }
  });

  it("documents oil price endpoints, EIA series IDs, and Google Preferred Sources in public/llms.txt", () => {
    const llms = readFileSync(resolve(process.cwd(), "public/llms.txt"), "utf8");
    expect(llms).toContain("https://www.google.com/preferences/source?q=thecrudeoracle.com");
    expect(llms).toContain("RBRTE");
    expect(llms).toContain("RWTC");
    expect(llms).toContain("https://www.thecrudeoracle.com/crude-oil-prices");
    expect(llms).toContain("https://www.thecrudeoracle.com/brent-wti-spread");
    expect(llms).toContain("https://www.thecrudeoracle.com/cftc-cot-crude-oil");
    expect(llms).toContain("https://www.thecrudeoracle.com/methodology");
  });
});
