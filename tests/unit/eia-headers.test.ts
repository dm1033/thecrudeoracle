import { describe, expect, it } from "vitest";
import { EIA_REQUEST_HEADERS, EIA_USER_AGENT, isEiaEdgeBlock } from "@/lib/eia";

describe("EIA request identity", () => {
  it("sends a named User-Agent and JSON Accept header", () => {
    expect(EIA_USER_AGENT).toContain("TheCrudeOracle");
    expect(EIA_REQUEST_HEADERS.Accept).toBe("application/json");
    expect(EIA_REQUEST_HEADERS["User-Agent"]).toBe(EIA_USER_AGENT);
  });

  it("treats an Akamai HTML 403 as an edge block and a JSON key error as a key problem", () => {
    expect(isEiaEdgeBlock(403, "<HTML><HEAD><TITLE>Access Denied</TITLE></HEAD>edgesuite.net")).toBe(true);
    expect(isEiaEdgeBlock(403, JSON.stringify({ error: { code: "API_KEY_INVALID" } }))).toBe(false);
    expect(isEiaEdgeBlock(401, "Access Denied")).toBe(false);
  });
});
