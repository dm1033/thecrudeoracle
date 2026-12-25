/**
 * @vitest-environment jsdom
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import SectionJumpBar from "@/components/SectionJumpBar";
import UkcsFiscalCalculator from "@/components/tools/UkcsFiscalCalculator";
import { parseUkcsFiscalSearchParams } from "@/lib/ukcs-fiscal-query";
import { briefingHeadlineDate } from "@/lib/briefing-date";

afterEach(() => {
  cleanup();
});

describe("25 Dec 2026 product and UX wiring", () => {
  it("points the header Desk link at /dashboard and keeps Preferred Sources off the top bar", () => {
    const chrome = readFileSync(resolve(process.cwd(), "src/components/shell/TerminalChrome.tsx"), "utf8");
    expect(chrome).toContain('{ label: "Desk", href: "/dashboard" }');
    expect(chrome).not.toContain('{ label: "Desk", href: "/" }');
    expect(chrome).not.toContain("PREFER ON GOOGLE");
    expect(chrome).toContain("TICKER_DELAYED_BADGE");
  });

  it("renders an accessible sticky jump bar wired to section ids", () => {
    render(
      <SectionJumpBar
        items={[
          { id: "mp-h", label: "Prices" },
          { id: "charts-h", label: "Charts" },
        ]}
      />,
    );
    const nav = screen.getByRole("navigation", { name: "On this page" });
    expect(nav.className).toContain("section-jump");
    expect(screen.getByRole("link", { name: "Prices" }).getAttribute("href")).toBe("#mp-h");
    expect(screen.getByRole("link", { name: "Charts" }).getAttribute("href")).toBe("#charts-h");
  });

  it("wires jump bars on the four long desk pages", () => {
    for (const file of [
      "src/app/dashboard/page.tsx",
      "src/app/eia-weekly/page.tsx",
      "src/app/north-sea/page.tsx",
      "src/app/chartbook/page.tsx",
    ]) {
      const content = readFileSync(resolve(process.cwd(), file), "utf8");
      expect(content, file).toContain("SectionJumpBar");
      expect(content, file).toContain("section-anchor");
    }
  });

  it("shows the NSTA gross-operated notice when the calculator is pre-filled from an operator link", () => {
    const initial = parseUkcsFiscalSearchParams({
      operator: "NEO NEXT+ ENERGY",
      kboed: "195.49",
      liquids: "0.376",
      src: "nsta",
    });
    render(<UkcsFiscalCalculator initial={initial} />);
    expect(screen.getByRole("status").textContent).toMatch(/delayed NSTA PPRS gross operated output/i);
    expect(screen.getByRole("status").textContent).toMatch(/net working interest/i);
    expect(screen.getByRole("status").textContent).toMatch(/not financial or tax advice/i);
    expect(screen.getByRole("button", { name: "Copy scenario link" })).toBeTruthy();
    expect((screen.getByLabelText("Net Production (kboe/d)") as HTMLInputElement).value).toBe("195.49");
  });

  it("keeps the default calculator preset when no operator query is present", () => {
    render(<UkcsFiscalCalculator />);
    expect(screen.queryByRole("status")).toBeNull();
    expect((screen.getByLabelText("Net Production (kboe/d)") as HTMLInputElement).value).toBe("55");
  });

  it("does not repeat the EIA weekly-batch sentence in the daily note intro", () => {
    const view = readFileSync(resolve(process.cwd(), "src/components/DailyNoteView.tsx"), "utf8");
    expect(view).toContain(
      'intro="Brent, WTI and Henry Hub from the EIA daily spot, with the change from the previous print, from about a week earlier and from about a month earlier."',
    );
    expect(view).not.toContain("intro={`Brent, WTI and Henry Hub");
  });

  it("formats the daily briefing ISO timestamp as a human-readable date", () => {
    expect(briefingHeadlineDate("2026-12-22T00:00:00Z")).toBe("22 Dec 2026");
    const page = readFileSync(resolve(process.cwd(), "src/app/daily-briefing/page.tsx"), "utf8");
    expect(page).toContain("Data as of ${headlineDate}");
    expect(page).not.toContain("Data as of ${liveDate}");
  });
});
