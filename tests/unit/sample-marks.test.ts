import { describe, expect, it } from "vitest";
import portfolio from "../../data/virtual-portfolio.json";
import watchlist from "../../data/investment-watchlist.json";
import companyIntel from "../../data/company-intelligence.json";
import { isSampleInstrument, PAPER_FUND_PUBLISHED } from "@/lib/sample-marks";

describe("sample marks", () => {
  it("flags SMPL tickers and (sample) or (placeholder) labels", () => {
    expect(isSampleInstrument(["SMPL-A"])).toBe(true);
    expect(isSampleInstrument(["SMPL-J", "Integrated Major"])).toBe(true);
    expect(isSampleInstrument(["CRUD-ETC", "Brent Crude ETC (sample)"])).toBe(true);
    expect(isSampleInstrument(["£XX bn (placeholder)"])).toBe(true);
    expect(isSampleInstrument(["BRN Sep-26", "ICE Brent futures"])).toBe(false);
    expect(isSampleInstrument([undefined, ""])).toBe(false);
  });

  it("withholds the paper fund while any book line is still a sample", () => {
    const lines = [...portfolio.positions, ...portfolio.closed_trades];
    const sampleLines = lines.filter((line) => isSampleInstrument([line.ticker, line.asset]));
    const cleanLines = lines.filter((line) => !isSampleInstrument([line.ticker, line.asset]));
    expect(sampleLines.length).toBeGreaterThan(0);
    expect(cleanLines.length).toBeGreaterThan(0);
    expect(PAPER_FUND_PUBLISHED).toBe(false);
  });

  it("verifies all 25 watchlist companies and 12 company intelligence dossiers contain zero sample or placeholder instruments", () => {
    expect(watchlist.companies.length).toBe(25);
    expect(
      watchlist.companies.every(
        (company) =>
          !isSampleInstrument([
            company.ticker,
            company.company,
            company.market_cap,
            company.dividend_yield,
            company.investment_theme,
          ]),
      ),
    ).toBe(true);

    expect(companyIntel.companies.length).toBe(12);
    expect(
      companyIntel.companies.every(
        (company) =>
          !isSampleInstrument([
            company.ticker,
            company.company,
            company.description,
            company.production_exposure,
            company.latest_update,
          ]),
      ),
    ).toBe(true);
  });
});
