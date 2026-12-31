import { describe, expect, it, vi } from "vitest";
import * as monitor from "@/lib/oracle-intelligence";
import * as positioning from "@/lib/cot-positioning";
import { expectedCotReportDate, expectedWpsrWeekEnding, lastPassedReleases, nextMarketRelease, upcomingReleases } from "@/lib/release-calendar";
import { releaseStripItems, storedReleaseDates } from "@/lib/release-status";

describe("release calendar lookback", () => {
  it("leads with the holiday Monday COT release before Wednesday stocks", () => {
    const next = nextMarketRelease(new Date("2026-12-31T01:00:00Z"));
    expect(next.id).toBe("cftc-cot");
    expect(next.whenUk).toContain("4 Jan 2027, 20:30 UK");
    expect(nextMarketRelease(new Date("2027-01-04T20:32:00Z")).id).toBe("eia-wpsr");
  });

  it("maps a Wednesday WPSR to the previous Friday and a Thursday holiday release six days back", () => {
    expect(expectedWpsrWeekEnding("2026-12-23")).toBe("2026-12-18");
    expect(expectedWpsrWeekEnding("2026-11-12")).toBe("2026-11-06");
  });

  it("maps the old Friday COT release to Tuesday and the twice-weekly cycle to Monday and Wednesday", () => {
    expect(expectedCotReportDate("2026-12-11")).toBe("2026-12-08");
    expect(expectedCotReportDate("2026-11-30")).toBe("2026-11-24");
    expect(expectedCotReportDate("2026-12-16")).toBe("2026-12-14");
    expect(expectedCotReportDate("2026-12-18")).toBe("2026-12-16");
    expect(expectedCotReportDate("2026-12-23")).toBe("2026-12-21");
    expect(expectedCotReportDate("2026-12-30")).toBe("2026-12-28");
    expect(expectedCotReportDate("2027-01-04")).toBe("2026-12-30");
  });
});

describe("release status strip", () => {
  it("lists the Christmas-week EIA, Baker Hughes and CFTC releases in UK time", () => {
    const now = new Date("2026-12-24T12:00:00Z");
    const upcoming = upcomingReleases(now);
    expect(upcoming[0].whenUk).toContain("30 Dec 2026");
    expect(upcoming[1].whenUk).toContain("30 Dec 2026");
    expect(upcoming[2].whenUk).toContain("30 Dec 2026");
    const items = releaseStripItems(now, { eiaWeekEnding: "2026-12-18", cotReportDate: "2026-12-21" });
    expect(items.map((item) => item.id)).toEqual(["eia-wpsr", "baker-hughes", "cftc-cot"]);
    expect(items[1].state).toBe("link-only");
    expect(items[0].state).toBe("current");
    expect(items[2].state).toBe("current");
  });

  it("does not call a just-released print late inside the six-hour grace window", () => {
    const justAfter = new Date("2026-12-23T16:00:00Z");
    const items = releaseStripItems(justAfter, { eiaWeekEnding: "2026-12-11", cotReportDate: "2026-12-15" });
    expect(items.find((item) => item.id === "eia-wpsr")?.state).not.toBe("awaiting");
  });

  it("marks EIA awaiting only after grace when the stored week is older than the expected Friday", () => {
    const later = new Date("2026-12-24T12:00:00Z");
    const items = releaseStripItems(later, { eiaWeekEnding: "2026-12-11", cotReportDate: "2026-12-21" });
    const eia = items.find((item) => item.id === "eia-wpsr");
    expect(eia?.state).toBe("awaiting");
    expect(eia?.detail).toContain("Awaiting update");
    expect(eia?.detail).toContain("2026-12-18");
  });

  it("does not treat a stale ICE Brent date as a late CFTC print", () => {
    const feed = positioning.getGlobalPositioningFeed();
    vi.spyOn(positioning, "getGlobalPositioningFeed").mockReturnValueOnce({
      ...feed, as_of: "2026-12-11",
      contracts: feed.contracts.map(row => ({
        ...row, report_date: row.id === "cftc-wti" ? "2026-12-21" : "2026-12-11",
      })),
    });
    vi.spyOn(monitor, "getMonitorFeed").mockReturnValueOnce(monitor.parseMonitorFeed({
      modules: { inventories: {
        status: "ok", as_of: "2026-12-23", source_name: "EIA",
        values: { us_commercial_crude: { week_ending: "2026-12-18" } },
      } },
    }));
    const stored = storedReleaseDates();
    expect(stored.cotReportDate).toBe("2026-12-21");
    expect(stored.eiaWeekEnding).toBe("2026-12-18");
    const items = releaseStripItems(new Date("2026-12-24T12:00:00Z"), stored);
    expect(items.find((item) => item.id === "cftc-cot")?.state).toBe("current");
  });

  it("never marks Baker Hughes awaiting, because the site stores no rig counts", () => {
    const items = releaseStripItems(new Date("2026-12-24T12:00:00Z"), {
      eiaWeekEnding: "2026-01-01",
      cotReportDate: "2026-01-01",
    });
    expect(items.find((item) => item.id === "baker-hughes")?.state).toBe("link-only");
  });

  it("finds the previous holiday-week releases", () => {
    const passed = lastPassedReleases(new Date("2026-12-24T12:00:00Z"));
    expect(passed[0].whenEt).toContain("23 Dec 2026");
    expect(passed[1].whenEt).toContain("23 Dec 2026");
    expect(passed[2].whenEt).toContain("23 Dec 2026");
  });
});
