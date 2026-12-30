import { describe, expect, it } from "vitest";
import { cardReleaseStatus } from "@/lib/card-freshness";

describe("cardReleaseStatus", () => {
  it("treats the 18 Dec 2026 WPSR week as the latest official print before the 30 Dec release", () => {
    const status = cardReleaseStatus("eia-wpsr", "2026-12-18", new Date("2026-12-30T12:00:00Z"));
    expect(status.periodLabel).toBe("Week ending 18 Dec 2026");
    expect(status.nextRelease).toBe("Wed 30 Dec 2026, 15:30 UK");
    expect(status.latestOfficial).toBe(true);
    expect(status.missedRelease).toBe(false);
  });

  it("marks a weekly stock print delayed only after the next WPSR window plus the buffer", () => {
    const status = cardReleaseStatus("eia-wpsr", "2026-12-18", new Date("2026-12-30T22:00:00Z"));
    expect(status.missedRelease).toBe(true);
    expect(status.latestOfficial).toBe(false);
  });

  it("names the FRED print date and the next weekday without calling a one-day lag delayed", () => {
    const status = cardReleaseStatus("fred-daily", "2026-12-28", new Date("2026-12-30T12:00:00Z"));
    expect(status.periodLabel).toBe("28 Dec 2026");
    expect(status.nextRelease).toBe("31 Dec 2026");
    expect(status.latestOfficial).toBe(true);
  });
});
