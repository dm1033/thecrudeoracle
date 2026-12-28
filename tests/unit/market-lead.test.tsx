import { afterEach, describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { marketLead, Quotes } from "@/components/MarketLead";
import type { BarrelReading } from "@/lib/barrel-reading";

function reading(): BarrelReading {
  return {
    brent: { label: "Brent", series: "RBRTE", date: "2026-12-22", value: 93.05, change: 1.04, previousDate: "2026-12-21" },
    wti: { label: "WTI", series: "RWTC", date: "2026-12-22", value: 86.64, change: 2.17, previousDate: "2026-12-21" },
    spread: 6.41, spreadDate: "2026-12-22", decisionDate: null, referenceBrent: null, referenceDate: null, call: null, votes: [], record: null,
  };
}

afterEach(() => vi.useRealTimers());
describe("market lead", () => {
  it("uses the daily percentage and matched spread move on the same reference day", () => {
    vi.useFakeTimers().setSystemTime(new Date("2026-12-25"));
    const lead = marketLead(reading());
    expect(lead).toMatchObject({ title: "Brent rises", figure: "1.13%", spread: 6.41 });
    const html = renderToStaticMarkup(<Quotes lead={lead} series={{}} />);
    expect(html).toContain("−$1.13");
    expect(html).not.toContain("polyline");
  });

  it("does not reuse an earlier spread on mismatched days or invent a missing change", () => {
    vi.useFakeTimers().setSystemTime(new Date("2026-12-25"));
    const data = reading();
    data.brent!.date = "2026-12-23";
    data.brent!.change = null;
    const lead = marketLead(data);
    expect(lead.spread).toBeNull();
    expect(lead.title).toBe("Brent crude");
    expect(lead.summary).toContain("withheld");
  });

  it("flags stale prices, suppresses expired prices and preserves a zero spread", () => {
    const data = reading();
    data.wti!.value = data.brent!.value;
    vi.useFakeTimers().setSystemTime(new Date("2027-01-06"));
    expect(marketLead(data)).toMatchObject({ spread: 0, stale: true });
    vi.setSystemTime(new Date("2027-02-01"));
    expect(marketLead(data)).toMatchObject({ a: null, b: null, spread: null, figure: "" });
  });
});
