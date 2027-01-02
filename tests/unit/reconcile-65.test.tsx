/** @vitest-environment jsdom */
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { renderToStaticMarkup } from "react-dom/server";
import TerminalChrome from "@/components/shell/TerminalChrome";
import SiteFooter from "@/components/SiteFooter";
import { BrentWtiChart, HenryHubChart } from "@/components/charts/Charts";
import DualCotChart from "@/components/charts/DualCotChart";
import NstaProductionChart from "@/components/charts/NstaProductionChart";
import SeasonalChart from "@/components/viz/SeasonalChart";
import SpotSpreadTerminal from "@/components/viz/SpotSpreadTerminal";
import { DeferredSpotChart, DeferredSeasonalChart } from "@/components/viz/DeferredCharts";
import { buildSeasonalSeries, latestSeasonalPrint } from "@/lib/eia-seasonal";
import { getGlobalPositioningFeed } from "@/lib/cot-positioning";
import { getNstaUkcsFeed } from "@/lib/nsta-ukcs";
import { buildTickerTape } from "@/lib/ticker-tape";
import { matchesOperator, operatorFiscalHref, parseUkcsFiscalSearchParams } from "@/lib/ukcs-fiscal-query";
import UkcsFiscalCalculator from "@/components/tools/UkcsFiscalCalculator";

const route = vi.hoisted(() => ({ path: "/" }));
vi.mock("next/navigation", () => ({ usePathname: () => route.path, useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@/components/charts/EChart", () => ({ default: () => <div data-testid="plot" /> }));
vi.mock("next/dynamic", () => ({ default: () => () => <div data-testid="dynamic-chart" /> }));

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  route.path = "/";
  history.replaceState(null, "", "/");
});

const point = { date: "2026-12-22", value: 72 };
const daily = [{ date: "2026-12-21", value: 71 }, point];
const spot = { brent: daily, wti: daily, henryHub: daily, spread: [] };
const suite = { series: [buildSeasonalSeries("test", "Test stock", daily)], fetchedAt: point.date };

describe("PR 65 on the phone widget release", () => {
  it("keeps both navigation routes and removes site chrome and footer on the widget", () => {
    const shell = () => <><TerminalChrome tape={[]}><main>Contents</main></TerminalChrome><SiteFooter /></>;
    const page = render(shell());
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    for (const name of ["Main navigation", "Mobile"]) {
      const nav = within(screen.getByRole("navigation", { name }));
      expect(nav.getByRole("link", { name: "Desk" }).getAttribute("href")).toBe("/dashboard");
      expect(nav.getByRole("link", { name: "Phone Widget" }).getAttribute("href")).toBe("/widget");
    }
    expect(document.querySelector('footer a[href="/widget"]')).toBeTruthy();
    route.path = "/widget";
    page.rerender(shell());
    expect(page.container.innerHTML).toBe("<main>Contents</main>");
  });

  it("keeps a single tracked Advertise action in each header and closes the mobile menu", () => {
    render(<TerminalChrome tape={[]}><main>Contents</main></TerminalChrome>);
    const expected = "/advertise?utm_source=thecrudeoracle&utm_medium=sponsor_slot&utm_campaign=founding_pilot&utm_content=header";
    const desktop = screen.getByRole("link", { name: /advertise/i });
    expect(desktop.getAttribute("href")).toBe(expected);
    fireEvent.click(screen.getByRole("button", { name: "Menu" }));
    const menu = screen.getByRole("navigation", { name: "Mobile" });
    const link = within(menu).getByRole("link", { name: "Advertise" });
    expect(link.getAttribute("href")).toBe(expected);
    link.addEventListener("click", e => e.preventDefault());
    fireEvent.click(link);
    expect(menu.hidden).toBe(true);
  });

  it("does not compute a ticker spread across different dates", () => {
    const a = { price: 70, daily_change: 1, last_updated: point.date };
    const tape = buildTickerTape({ brent: a, wti: { ...a, last_updated: "2026-12-21" }, stocks: null, cot: null, henry: null });
    expect(tape.find((cell) => cell.label === "BRN-WTI")).toMatchObject({ value: "unavailable", asOf: null });
  });

  it("retains the gross warning but never passes off edited production as the current NSTA print", async () => {
    const operators = getNstaUkcsFeed().top_operators;
    const params = new URL(operatorFiscalHref(operators[0]), location.origin).searchParams;
    const initial = parseUkcsFiscalSearchParams(params);
    expect(matchesOperator(initial, operators)).toBe(true);
    history.replaceState(null, "", "/tools/ukcs-fiscal?utm_source=desk#inputs");
    render(<UkcsFiscalCalculator initial={initial} verifiedOperator />);
    expect(screen.getByRole("status").textContent).toContain("Pre-filled");
    const field = screen.getByLabelText("Net Production (kboe/d)");
    fireEvent.change(field, { target: { value: "42.61" } });
    expect(screen.getByRole("status").textContent).toContain("unverified");
    const updated = new URL(location.href);
    expect(updated.hash).toBe("#inputs");
    expect(updated.searchParams.get("utm_source")).toBe("desk");
    expect(matchesOperator(parseUkcsFiscalSearchParams(updated.searchParams), operators)).toBe(false);
    fireEvent.click(screen.getByText("Copy scenario link"));
    const manual = await screen.findByLabelText("Copy link manually") as HTMLInputElement;
    expect(new URL(manual.value).searchParams.get("kboed")).toBe("42.61");
    expect(manual.value).not.toContain("utm_source");
    fireEvent.change(field, { target: { value: "999" } });
    expect((screen.getByText("Copy scenario link") as HTMLButtonElement).disabled).toBe(true);
  });

  it("rejects ambiguous or non-decimal scenario values", () => {
    const args = new URLSearchParams("brent=80&brent=99&gas=0x33&kboed=1e2");
    expect(parseUkcsFiscalSearchParams(args).applied).toBe(false);
  });
});

describe("Deferred payload boundaries", () => {
  it("renders latest figures without history in SSR and keeps mobile charts opt-in", () => {
    const fetcher = vi.fn();
    vi.stubGlobal("fetch", fetcher);
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    const page = <><DeferredSpotChart data={spot} /><DeferredSeasonalChart suite={suite} /></>;
    const html = renderToStaticMarkup(page);
    expect(html).toContain(point.date);
    expect(html).not.toContain(daily[0].date);
    render(page);
    expect(screen.queryByTestId("dynamic-chart")).toBeNull();
    fireEvent.click(screen.getAllByText("Show the chart")[0]);
    expect(screen.getAllByTestId("dynamic-chart")).toHaveLength(1);
    expect(fetcher).not.toHaveBeenCalled();
  });

  it("opens a shared replay on mobile without loading the seasonal chart", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: false, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    history.replaceState(null, "", "/?spotDate=2026-12-21#spot-replay");
    render(<><DeferredSpotChart data={spot} /><DeferredSeasonalChart suite={suite} /></>);
    expect(screen.getAllByTestId("dynamic-chart")).toHaveLength(1);
    expect(screen.getAllByText("Show the chart")).toHaveLength(1);
  });

  it("shares one read across the terminal, oil and gas panels and retries on a later mount", async () => {
    const fetcher = vi.fn().mockResolvedValueOnce(new Response("", { status: 503 })).mockResolvedValueOnce(Response.json(spot));
    vi.stubGlobal("fetch", fetcher);
    const panels = <><SpotSpreadTerminal /><BrentWtiChart /><HenryHubChart /></>;
    const first = render(panels);
    await waitFor(() => expect(screen.getAllByText(/no stand-in series/i)).toHaveLength(3));
    expect(fetcher).toHaveBeenCalledTimes(1);
    first.unmount();
    render(panels);
    await waitFor(() => expect(screen.getAllByTestId("plot")).toHaveLength(2));
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher).toHaveBeenLastCalledWith("/api/eia-spot-history");
  });

  it("rejects invalid chart points without drawing zeroes", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ ...spot, brent: [{ ...point, value: null }] })));
    render(<BrentWtiChart />);
    expect(await screen.findByText(/no stand-in series/i)).toBeTruthy();
    expect(screen.queryByTestId("plot")).toBeNull();
  });

  it("distinguishes a missing seasonal print from a real zero", () => {
    const one = (value?: number) => ({ ...suite, series: [buildSeasonalSeries("x", "Test", value == null ? [] : [{ ...point, value }])] });
    expect(latestSeasonalPrint(one())).toBeNull();
    expect(latestSeasonalPrint(one(0))?.value).toBe(0);
  });

  it("renders no synthetic seasonal range on incomplete JSON", async () => {
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(Response.json({ series: [{}] })));
    render(<SeasonalChart />);
    expect(await screen.findByText(/band is not loaded/i)).toBeTruthy();
  });

  it("does not relabel a different NSTA month or revised COT history with the page snapshot", async () => {
    const nsta = getNstaUkcsFeed();
    const cot = getGlobalPositioningFeed();
    const fetcher = vi.fn().mockResolvedValueOnce(Response.json(nsta)).mockResolvedValueOnce(Response.json(cot));
    vi.stubGlobal("fetch", fetcher);
    render(<><NstaProductionChart asOf="1900-01" sourceName="NSTA" />
      <DualCotChart seed={cot.contracts.map(c => ({ ...c, managed_money_net: c.managed_money_net + 1 }))} /></>);
    expect(await screen.findByText(/NSTA history matching/i)).toBeTruthy();
    expect(await screen.findByText(/COT history is not loaded/i)).toBeTruthy();
    expect(screen.queryByTestId("plot")).toBeNull();
  });
});
