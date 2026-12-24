import { describe, expect, it } from "vitest";
import {
  crowdingSpreadAllowed,
  iceContractIsStale,
  iceRowIsStale,
  nymexCotDate,
  type GlobalCotContract,
  type GlobalPositioningFeed,
} from "@/lib/cot-positioning";

function contract(partial: Partial<GlobalCotContract> & Pick<GlobalCotContract, "id" | "exchange" | "report_date">): GlobalCotContract {
  return {
    code: partial.id,
    instrument: partial.id,
    benchmark_group: "Crude Oil",
    source_name: "COT",
    source_url: "https://example.org/",
    previous_report_date: null,
    open_interest: null,
    managed_money_long: 1,
    managed_money_short: 1,
    managed_money_net: 0,
    net_change: 0,
    prod_merc_long: null,
    prod_merc_short: null,
    prod_merc_net: null,
    mm_net_pct_open_interest: null,
    long_short_ratio: null,
    percentile_52w: 50,
    zscore_52w: 0,
    crowding_regime: "neutral",
    weeks_in_sample: 52,
    range_52w_low: 0,
    range_52w_high: 1,
    history: [],
    ...partial,
  };
}

describe("ICE COT cycle guards", () => {
  it("treats an ICE row as stale when it is more than one weekly cycle behind NYMEX", () => {
    expect(iceRowIsStale("2026-11-03", "2026-12-16")).toBe(true);
    expect(iceRowIsStale("2026-12-15", "2026-12-16")).toBe(false);
    expect(iceRowIsStale("2026-12-15", "2026-12-21")).toBe(false);
    expect(crowdingSpreadAllowed("2026-11-03", "2026-12-16")).toBe(false);
    expect(crowdingSpreadAllowed("2026-12-15", "2026-12-16")).toBe(false);
    expect(crowdingSpreadAllowed("2026-12-15", "2026-12-21")).toBe(false);
    expect(crowdingSpreadAllowed("2026-12-21", "2026-12-21")).toBe(true);
  });

  it("marks ICE contracts stale against the NYMEX WTI report date", () => {
    const feed = {
      schema_version: "1",
      fetched_utc: "2026-12-20T00:00:00Z",
      as_of: "2026-12-16",
      methodology: "test",
      contracts: [
        contract({ id: "cftc-wti", exchange: "CME / NYMEX", report_date: "2026-12-16" }),
        contract({ id: "ice-brent", exchange: "ICE Futures Europe", report_date: "2026-11-03" }),
      ],
    } as GlobalPositioningFeed;
    const nymex = nymexCotDate(feed);
    expect(nymex).toBe("2026-12-16");
    expect(iceContractIsStale(feed.contracts[1], nymex)).toBe(true);
    expect(iceContractIsStale(feed.contracts[0], nymex)).toBe(false);
  });
});
