import { describe, expect, it } from "vitest";
import { buildTickerTape, TICKER_DELAYED_BADGE } from "@/lib/ticker-tape";

describe("sticky ticker tape formatting", () => {
  it("labels prices in dollars, changes in percent, stocks in mb, and COT in lots", () => {
    const cells = buildTickerTape({
      brent: { price: 72.15, daily_change: 1.25, last_updated: "2026-12-22T00:00:00Z" },
      wti: { price: 68.4, daily_change: -0.8, last_updated: "2026-12-22T00:00:00Z" },
      henry: { price: 3.41, daily_change: 0.5, last_updated: "2026-12-22T00:00:00Z" },
      stocks: { millionBarrels: 412.3, changeMillionBarrels: -1.2, weekEnding: "2026-12-19" },
      cot: { net: 214532, netChange: 8120, reportDate: "2026-12-21" },
    });

    const byLabel = Object.fromEntries(cells.map((cell) => [cell.label, cell]));
    expect(byLabel.BRN.value).toBe("$72.15");
    expect(byLabel.BRN.delta).toBe("+1.25%");
    expect(byLabel.WTI.delta).toBe("-0.80%");
    expect(byLabel["BRN-WTI"].value).toBe("$3.75");
    expect(byLabel["US CRUDE STKS"].value).toBe("412.3 mb");
    expect(byLabel["US CRUDE STKS"].delta).toBe("-1.2 mb");
    expect(byLabel["WTI MM NET"].value).toBe("214,532 lots");
    expect(byLabel["WTI MM NET"].delta).toBe("+8,120 lots");
    expect(byLabel["WTI MM NET"].asOf).toBe("21 Dec 2026");
    expect(TICKER_DELAYED_BADGE).toBe("DELAYED OFFICIAL DATA");
  });

  it("does not invent a COT date when the report is missing", () => {
    const cells = buildTickerTape({
      brent: null,
      wti: null,
      henry: null,
      stocks: null,
      cot: null,
    });
    const cot = cells.find((cell) => cell.label === "WTI MM NET");
    expect(cot?.value).toBe("unavailable");
    expect(cot?.asOf).toBeNull();
  });
});
