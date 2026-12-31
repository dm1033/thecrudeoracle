import { describe, expect, it } from "vitest";
import { renderReleaseCalendarIcs } from "@/lib/calendar-ics";

describe("release calendar ics", () => {
  it("publishes EIA, CFTC and Baker Hughes events from the same holiday-aware calendar", () => {
    const ics = renderReleaseCalendarIcs(new Date("2026-12-30T12:00:00Z"), 21);
    expect(ics.startsWith("BEGIN:VCALENDAR")).toBe(true);
    expect(ics).toContain("VERSION:2.0");
    expect(ics).toContain("SUMMARY:EIA Weekly Petroleum Status Report");
    expect(ics).toContain("SUMMARY:CFTC Commitments of Traders");
    expect(ics).toContain("SUMMARY:Baker Hughes");
    expect(ics).toContain("Not financial advice");
    expect(ics).toContain("END:VCALENDAR");
    expect(ics).not.toMatch(/rig count \d/i);
  });
});
