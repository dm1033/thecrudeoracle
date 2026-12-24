import { describe, expect, it } from "vitest";
import { getGlobalInventoriesFeed } from "@/lib/global-inventories";
import { formatJodiNumber, jodiSummary, jodiTableRows, JODI_NOT_REPORTED } from "@/lib/jodi-table";

describe("JODI table formatting", () => {
  const feed = getGlobalInventoriesFeed();
  const rows = jodiTableRows(feed);

  it("keeps a reported zero as zero and marks a missing submission N/R", () => {
    expect(formatJodiNumber(0)).toBe("0.00");
    expect(formatJodiNumber(null)).toBe(JODI_NOT_REPORTED);
    const japan = rows.find((row) => row.country === "Japan");
    expect(japan?.production).toBe(0);
    expect(formatJodiNumber(japan?.production ?? null)).toBe("0.00");
  });

  it("shows each economy's own submitted month", () => {
    expect(feed.as_of).toBe("2026-10");
    const india = rows.find((row) => row.country === "India");
    expect(india?.productionPeriod).toBe("2026-03");
    expect(india?.intakePeriod).toBe("2026-03");
    expect(india?.stockPeriod).toBe("2026-03");
  });

  it("leaves China stocks, Singapore, and UAE production unreported", () => {
    const china = rows.find((row) => row.country === "China");
    const singapore = rows.find((row) => row.country === "Singapore");
    const uae = rows.find((row) => row.country === "United Arab Emirates");
    expect(china?.stockChange).toBeNull();
    expect(singapore?.production).toBeNull();
    expect(singapore?.intake).toBeNull();
    expect(singapore?.stockChange).toBeNull();
    expect(uae?.production).toBeNull();
    expect(uae?.intake).toBeNull();
  });

  it("summarises missing submissions without estimating them", () => {
    const summary = jodiSummary(feed);
    expect(summary).toContain("2026-10");
    expect(summary).toContain("China");
    expect(summary).toContain("Singapore");
    expect(summary).toContain("United Arab Emirates");
    expect(summary).toContain("India (2026-03)");
    expect(summary).toContain("not estimated");
    expect(summary).not.toMatch(/forecast|buy|sell/i);
  });
});
