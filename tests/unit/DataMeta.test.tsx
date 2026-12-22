import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import DataMeta from "@/components/DataMeta";

// Regression: the data-health line used to render the status word three
// times — "Status: Delayed delayed Delayed — last verified …" — because
// the status span, the "delayed" data-type badge and the freshness badge
// all said it. It must read cleanly once, in both states.

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

function hoursAgoIso(hours: number): string {
  return new Date(Date.now() - hours * 3_600_000).toISOString();
}

const base = {
  source: "The GDELT Project, DOC 2.0 API",
  sourceUrl: "https://www.gdeltproject.org/",
  dataType: "delayed",
  staleAfterHours: 24,
  nextRelease: "daily GDELT refresh",
};

describe("DataMeta status wording", () => {
  it("stale data reads 'Status: Delayed — last verified [date]' exactly once", () => {
    const iso = hoursAgoIso(24 * 14);
    const { container } = render(<DataMeta {...base} lastUpdated={iso} />);
    const text = container.textContent ?? "";
    expect(text).toContain(`Status: Delayed — last verified ${iso.slice(0, 10)}`);
    expect(text.match(/delayed/gi)).toHaveLength(1);
    expect(text).not.toMatch(/current/i);
  });

  it("fresh data reads 'Status: Current' with no delayed wording", () => {
    const { container } = render(<DataMeta {...base} lastUpdated={hoursAgoIso(1)} />);
    const text = container.textContent ?? "";
    expect(text).toContain("Status: Current");
    expect(text).not.toMatch(/delayed/i);
  });

  it("still shows a non-delayed data-type badge", () => {
    const { container } = render(
      <DataMeta {...base} dataType="manual" lastUpdated={hoursAgoIso(1)} />,
    );
    expect(container.textContent).toContain("manual");
    expect(container.textContent).toContain("Status: Current");
  });
});
