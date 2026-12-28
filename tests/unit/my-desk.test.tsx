import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import MyDesk, { PinTool } from "@/components/MyDesk";
import ReleaseLinks from "@/components/ReleaseLinks";
import DeskTerminal from "@/components/desk-bot/DeskTerminal";
import { DESK_OPTIONS, readPins } from "@/lib/desk-pins";
import { linkedCommand } from "@/lib/desk-links";
import { resolveDeskCommand, type DeskCommandContext } from "@/lib/desk-bot-artifacts";
import { CHOKEPOINTS } from "@/lib/chokepoints";

const empty: DeskCommandContext = { prices: [], cftc: null, cftcPercentile: null, news: [], steoRows: [] };
const click = (name: string) => fireEvent.click(screen.getByRole("button", { name }));
const links = () => screen.queryAllByRole("link").map((link) => link.getAttribute("href"));

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

describe("My Desk", () => {
  it("keeps six distinct recognised links and rejects malformed or external options", () => {
    const routes = DESK_OPTIONS.map((item) => item.href);
    expect(readPins("x")).toEqual(DESK_OPTIONS.slice(0, 3));
    expect(readPins("[]")).toEqual([]);
    expect(readPins(JSON.stringify(["https://example.com", routes[0], ...routes]))).toEqual(DESK_OPTIONS.slice(0, 6));
  });

  it("adds, reorders and removes pins, preserving them across remounts and restoring defaults", () => {
    const { unmount } = render(<MyDesk />);
    click("Edit pins");
    for (const value of ["/calendar", "/watchlist", "/daily"]) fireEvent.change(screen.getByLabelText("Add a pin"), { target: { value } });
    expect(links()).toHaveLength(6);
    expect((screen.getByLabelText("Add a pin") as HTMLSelectElement).disabled).toBe(true);
    click("Move US oil stocks up");
    click("Remove Morning note");
    const order = links();
    expect(order[0]).toBe("/eia-weekly#seasonal-h");
    expect(order).toHaveLength(5);
    unmount();
    render(<MyDesk />);
    expect(links()).toEqual(order);
    click("Edit pins");
    click("Restore defaults");
    expect(links()).toEqual(DESK_OPTIONS.slice(0, 3).map((item) => item.href));
  });

  it("synchronises the tool buttons and dashboard even when local storage is blocked", () => {
    const denied = () => { throw new Error("blocked"); };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(denied);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(denied);
    render(<><MyDesk /><PinTool href="/tools/event-study" /></>);
    click("Pin EIA event study to My Desk");
    expect(links()).toContain("/tools/event-study");
    expect(screen.getByText(/Storage unavailable/)).toBeTruthy();
    vi.restoreAllMocks();
    click("Edit pins");
    click("Restore defaults");
  });
});

describe("Release evidence and Desk Bot", () => {
  it("links to the relevant charts, resolves the command and keeps rigs source-only", () => {
    const view = render(<ReleaseLinks id="eia-wpsr" href="https://www.eia.gov/" />);
    expect(links()).toEqual(["/eia-weekly#seasonal-h", "/desk-bot?cmd=%2Feia-summary", "https://www.eia.gov/"]);
    view.rerender(<ReleaseLinks id="cftc-cot" href="https://www.cftc.gov/" />);
    expect(links()).toEqual(["/tools/positioning#position-history", "/desk-bot?cmd=%2Fcot-global", "https://www.cftc.gov/"]);
    view.rerender(<ReleaseLinks id="baker-hughes" href="https://rigcount.bakerhughes.com/" />);
    expect(links()).toEqual(["https://rigcount.bakerhughes.com/"]);
  });

  it("allows only recognised deep links and renders server data without an automatic AI request", () => {
    expect(linkedCommand("free text")).toBeNull();
    expect(linkedCommand(["/eia-summary"])).toBeNull();
    expect(linkedCommand("/chokepoint nowhere")).toBeNull();
    for (const item of CHOKEPOINTS) expect(linkedCommand(`/chokepoint ${item.id}`)).toBeTruthy();
    const send = vi.spyOn(globalThis, "fetch");
    render(<DeskTerminal linkedResult={resolveDeskCommand("/chokepoint hormuz", empty)} />);
    expect(screen.getByRole("heading", { name: "Strait of Hormuz" })).toBeTruthy();
    expect(send).not.toHaveBeenCalled();
  });

  it("uses dated weekly stocks with units and distinguishes missing changes from zero", () => {
    const result = resolveDeskCommand("/eia-summary", {
      ...empty,
      weekly: {
        fallback: true,
        report: {
          lines: [{
            name: "Crude", seriesId: "WCESTUS1", sourceUrl: "https://www.eia.gov/",
            weekEnding: "2026-12-18", millionBarrels: 400, thousandBarrels: 400000,
            previousWeekEnding: null, previousMillionBarrels: null, changeMillionBarrels: null,
          }],
          weekEnding: "2026-12-18", fetchedAt: "2026-12-23", flows: [], crudeHistory: [],
          series: [], adjustmentForensics: null, sprReconciliation: null,
        },
      },
    });
    expect(result.artifact?.subtitle).toMatch(/previous successful release/i);
    expect(result.artifact?.csvRows[0]).toEqual({
      series: "Crude", week_ending: "2026-12-18", million_barrels: 400, weekly_change_mb: null,
    });
    expect(result.citations[0].asOf).toEqual("2026-12-18");
  });

  it("withholds a mismatched spread and never invents weekly stocks", () => {
    const prices = [
      { ticker: "BRN", price: 80, last_updated: "2026-12-23", source: "EIA" },
      { ticker: "WTI", price: 70, last_updated: "2026-12-22", source: "EIA" },
    ];
    expect(resolveDeskCommand("/spread brent-wti", { ...empty, prices }).artifact).toBeNull();
    expect(resolveDeskCommand("/eia-summary", empty).artifact).toBeNull();
    expect(resolveDeskCommand("/eia-summary", { ...empty, prices }).artifact?.subtitle).toMatch(/stocks unavailable/i);
    prices[1].last_updated = prices[0].last_updated;
    expect(resolveDeskCommand("/spread brent-wti", { ...empty, prices }).artifact?.csvRows.at(-1)?.value).toBe(10);
  });
});
