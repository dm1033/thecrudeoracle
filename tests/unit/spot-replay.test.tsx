import { describe, expect, it, afterEach, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { buildReplay, readView, viewUrl } from "@/lib/spot-replay";
import { buildAttributedCsv } from "@/components/charts/ChartExportBar";
import { DeferredSpotChart } from "@/components/viz/DeferredCharts";
import SpotSpreadView from "@/components/viz/spot-spread-view";

vi.mock("next/dynamic", () => ({ default: () => () => <div>Interactive view</div> }));
vi.mock("@/components/viz/replay-plot", () => ({
  default: ({ date }: { date: string }) => <span data-testid="marked">{date}</span>,
}));

const view = readView(new URLSearchParams(), true);
const daily = (value: number, day: number) => ({ date: "2026-12-" + day, value });
const data = {
  brent: [daily(81.13, 10), daily(76, 11), daily(78.92, 14), daily(82, 15)],
  wti: [daily(82.23, 10), daily(77.79, 14), daily(82, 15)],
  henryHub: [daily(3.02, 11), daily(3.23, 14)],
  spread: [],
};

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
  history.replaceState(null, "", "/");
});

describe("spot replay", () => {
  it("keeps a Save-Data desktop opt-in even when the display is wide", () => {
    vi.stubGlobal("matchMedia", () => ({ matches: true, addEventListener: vi.fn(), removeEventListener: vi.fn() }));
    vi.stubGlobal("navigator", { connection: { saveData: true } });
    const schedule = vi.fn();
    vi.stubGlobal("requestIdleCallback", schedule);
    render(<DeferredSpotChart data={data} />);
    expect(schedule).not.toHaveBeenCalled();
    expect(screen.queryByText("Interactive view")).toBeNull();
    fireEvent.click(screen.getByText("Show the chart"));
    expect(screen.getByText("Interactive view")).toBeTruthy();
  });

  it("preserves gaps, including zero spread and a change over an unmatched date", () => {
    const { plotted, steps } = buildReplay(data, view);
    expect(plotted[1]).toMatchObject({ left: 76, right: null, spread: null });
    expect(steps.map(r => r.spread)).toEqual([-1.10, 1.13, 0]);
    expect(steps.map(r => r.change)).toEqual([null, 2.23, -1.13]);
    expect(buildReplay({ ...data, wti: [] }, view).steps).toEqual([]);
    expect(buildReplay({ ...data, brent: [daily(82, 15)] }, view).steps[0].change).toBeNull();
  });

  it("keeps the actual spread in USD when indexed and separates gas units", () => {
    const plot = buildReplay(data, { ...view, mode: "index" });
    expect(plot.plotted[0]).toMatchObject({ left: 100, right: 100, spread: -1.10 });
    const gas = buildReplay(data, { ...view, series: "gas" });
    expect(gas.plotted.map(r => r.left)).toEqual([3.02, 3.23]);
    expect(gas.columns[1].label).toContain("MMBtu");
    expect(gas.columns).toHaveLength(2);
    const csv = buildAttributedCsv({ title: plot.title, sourceLine: plot.source, asOf: plot.end!, columns: [...plot.columns], rows: plot.plotted });
    expect(csv).toContain("EIA RBRTE & RWTC");
    expect(csv).toContain("Index 100 on 2026-12-10");
    expect(csv).toContain("Brent minus WTI (USD/bbl)");
    expect(csv).toContain("2026-12-11,93.68,,\r\n");
  });

  it("anchors the shared range and drops unrelated parameters only on shared links", () => {
    const href = "https://www.thecrudeoracle.com/dashboard?from=test#section";
    const state = { ...view, mode: "index" as const, end: "2026-12-14", date: "2026-12-10" };
    expect(viewUrl(href, state)).toContain("from=test");
    const shared = new URL(viewUrl(href, state, true));
    expect(shared.hash).toBe("#spot-replay");
    expect(shared.searchParams.has("from")).toBe(false);
    const restored = readView(shared.searchParams, true);
    expect(restored).toEqual(state);
    expect(buildReplay(data, restored).steps).toHaveLength(2);
    expect(readView(new URLSearchParams("spotMode=hacked&spotDate=2026-02-31&spotSeries=gas&spotRange=1W&spotRange=MAX"), false)).toEqual(view);
  });

  it("synchronises the selected date, graph, fallback link and browser navigation", async () => {
    history.replaceState(null, "", "/?spotRange=1W&spotDate=2026-12-10");
    render(<SpotSpreadView data={data} />);
    expect(screen.getByTestId("marked").textContent).toBe("2026-12-10");
    fireEvent.click(screen.getByLabelText("Next observation"));
    expect(screen.getByTestId("marked").textContent).toBe("2026-12-14");
    expect(screen.getByText("+2.23")).toBeTruthy();
    fireEvent.click(screen.getByText("Share this view"));
    expect((await screen.findByLabelText("Copy chart link manually") as HTMLInputElement).value).toContain("spotDate=2026-12-14");
    history.replaceState(null, "", "/?spotSeries=gas");
    fireEvent.popState(window);
    expect(screen.getByLabelText("Gas trade date")).toBeTruthy();
    expect(screen.queryByText("Spread change")).toBeNull();
  });
});
