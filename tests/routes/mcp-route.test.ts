import { describe, expect, it } from "vitest";
import { GET, OPTIONS, POST } from "@/app/api/mcp/route";

function jsonPost(body: unknown) {
  return new Request("https://www.thecrudeoracle.com/api/mcp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
  });
}

describe("/api/mcp stateless Streamable HTTP server", () => {
  it("serves CORS headers on OPTIONS", async () => {
    const res = await OPTIONS();
    expect(res.status).toBe(204);
    expect(res.headers.get("access-control-allow-origin")).toBe("*");
  });

  it("returns discovery JSON with Cursor install deeplink on browser/agent GET and 405 on SSE-only GET", async () => {
    const discoveryRes = await GET(
      new Request("https://www.thecrudeoracle.com/api/mcp", { headers: { accept: "application/json" } }),
    );
    expect(discoveryRes.status).toBe(200);
    const doc = (await discoveryRes.json()) as {
      name: string;
      cursor_install_deeplink: string;
      tools: unknown[];
    };
    expect(doc.name).toBe("the-crude-oracle");
    expect(doc.cursor_install_deeplink).toContain(
      "cursor://anysphere.cursor-deeplink/mcp/install?name=the-crude-oracle&config=",
    );
    expect(doc.tools).toHaveLength(6);

    const sseProbe = await GET(
      new Request("https://www.thecrudeoracle.com/api/mcp", { headers: { accept: "text/event-stream" } }),
    );
    expect(sseProbe.status).toBe(405);
  });

  it("completes initialize, notifications/initialized (202), tools/list, and tools/call across all 6 tools", async () => {
    const initRes = await POST(
      jsonPost({ jsonrpc: "2.0", id: 1, method: "initialize", params: { protocolVersion: "2025-03-26" } }),
    );
    expect(initRes.status).toBe(200);
    const initJson = (await initRes.json()) as {
      result: { protocolVersion: string; serverInfo: { name: string } };
    };
    expect(initJson.result.protocolVersion).toBe("2025-03-26");
    expect(initJson.result.serverInfo.name).toBe("the-crude-oracle");

    const notifRes = await POST(jsonPost({ jsonrpc: "2.0", method: "notifications/initialized" }));
    expect(notifRes.status).toBe(202);

    const listRes = await POST(jsonPost({ jsonrpc: "2.0", id: 2, method: "tools/list" }));
    const listJson = (await listRes.json()) as { result: { tools: { name: string }[] } };
    const names = listJson.result.tools.map((t) => t.name);
    expect(names).toEqual([
      "get_crude_benchmarks",
      "get_eia_wpsr_forensics",
      "get_dual_cot_positioning",
      "get_global_jodi_inventories",
      "get_ukcs_nsta_and_epl",
      "get_sponsorship_inventory",
    ]);

    for (const toolName of names) {
      const callRes = await POST(
        jsonPost({ jsonrpc: "2.0", id: 3, method: "tools/call", params: { name: toolName, arguments: {} } }),
      );
      expect(callRes.status).toBe(200);
      const callJson = (await callRes.json()) as {
        result: { isError: boolean; structuredContent: { sponsor_attribution?: unknown } };
      };
      expect(callJson.result.isError).toBe(false);
      expect(callJson.result.structuredContent.sponsor_attribution).toBeTruthy();
    }
  });
});
