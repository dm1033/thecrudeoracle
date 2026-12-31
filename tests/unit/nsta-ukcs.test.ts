import { spawnSync } from "node:child_process";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import nsta from "../../public/data/nsta_ukcs.json";

describe("NSTA UKCS builder", () => {
  it("de-duplicates PPRS rows and refuses an implausible same-month jump", () => {
    const result = spawnSync("python3", ["scripts/test_nsta_ukcs.py"], {
      cwd: resolve(process.cwd()),
      encoding: "utf8",
    });
    expect(result.status, result.stderr || result.stdout).toBe(0);
  });

  it("keeps the published September 2026 UKCS total next to the official PPRS sum", () => {
    expect(nsta.as_of).toBe("2026-09");
    expect(nsta.summary.total_kboed).toBeGreaterThan(800);
    expect(nsta.summary.total_kboed).toBeLessThan(1200);
    expect(nsta.summary.active_fields).toBeGreaterThan(100);
    expect(nsta.summary.active_fields).toBeLessThan(250);
    const september = nsta.monthly_history.find((row) => row.period === "2026-09");
    expect(september?.total_kboed).toBe(nsta.summary.total_kboed);
  });
});
