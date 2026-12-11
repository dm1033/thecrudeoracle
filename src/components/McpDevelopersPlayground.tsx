"use client";

import { track } from "@vercel/analytics";
import { useState } from "react";

interface ToolPreset {
  name: string;
  label: string;
  agency: string;
  defaultArgs: string;
  samplePrompt: string;
}

const TOOL_PRESETS: readonly ToolPreset[] = [
  {
    name: "get_crude_benchmarks",
    label: "get_crude_benchmarks",
    agency: "US EIA Spot (RBRTE, RWTC, RNGWHHD)",
    defaultArgs: JSON.stringify({ tickers: ["BRN", "WTI", "HH"], history_days: 5 }, null, 2),
    samplePrompt:
      "Using the-crude-oracle MCP, pull latest EIA Brent, WTI, Henry Hub marks and the 5-day Brent-WTI spread trend.",
  },
  {
    name: "get_eia_wpsr_forensics",
    label: "get_eia_wpsr_forensics",
    agency: "EIA WPSR, SPR & WCRNTUS2",
    defaultArgs: JSON.stringify({ history_weeks: 6, include_series_history: false }, null, 2),
    samplePrompt:
      "Reconcile this week's US commercial crude + SPR change and inspect the 4-week rolling WCRNTUS2 adjustment factor.",
  },
  {
    name: "get_dual_cot_positioning",
    label: "get_dual_cot_positioning",
    agency: "CFTC & ICE Futures Europe COT",
    defaultArgs: JSON.stringify({ crowding_only: false, history_weeks: 4 }, null, 2),
    samplePrompt:
      "Compare 52-week managed-money COT Z-scores and crowding regimes across NYMEX WTI, ICE Brent, and ICE Gasoil.",
  },
  {
    name: "get_global_jodi_inventories",
    label: "get_global_jodi_inventories",
    agency: "JODI-Oil 11-Economy Stocks",
    defaultArgs: JSON.stringify({ region: "Asia" }, null, 2),
    samplePrompt:
      "Pull JODI-Oil closing crude and product stock deltas and refinery intake across Asian economies.",
  },
  {
    name: "get_ukcs_nsta_and_epl",
    label: "get_ukcs_nsta_and_epl",
    agency: "UK NSTA PPRS & 78% EPL Model",
    defaultArgs: JSON.stringify(
      { top_limit: 5, production_kboed: 45, liquids_share: 0.6, capex_usd_m: 180, decom_usd_m: 40, epl_rate: 0.38 },
      null,
      2,
    ),
    samplePrompt:
      "List top 5 UKCS operators with LSE/NYSE tickers and model post-tax FCF for a 45 kboe/d producer under the 78% EPL.",
  },
  {
    name: "get_sponsorship_inventory",
    label: "get_sponsorship_inventory",
    agency: "B2B Sponsorship & Instant Checkout",
    defaultArgs: JSON.stringify({ available_only: false }, null, 2),
    samplePrompt:
      "Check open category-exclusive B2B sponsorship placements and instant Stripe booking links on The Crude Oracle.",
  },
];

export default function McpDevelopersPlayground({
  endpoint,
  deeplink,
  mcpConfigJson,
}: {
  endpoint: string;
  deeplink: string;
  mcpConfigJson: string;
}) {
  const [selectedTool, setSelectedTool] = useState<string>(TOOL_PRESETS[0].name);
  const [argsText, setArgsText] = useState<string>(TOOL_PRESETS[0].defaultArgs);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [latencyMs, setLatencyMs] = useState<number | null>(null);
  const [responseText, setResponseText] = useState<string>("");
  const [errorText, setErrorText] = useState<string>("");

  const activePreset = TOOL_PRESETS.find((t) => t.name === selectedTool) ?? TOOL_PRESETS[0];

  function copyText(key: string, value: string) {
    void navigator.clipboard?.writeText(value);
    setCopiedKey(key);
    track("mcp_copy_snippet", { key });
    window.setTimeout(() => {
      setCopiedKey((prev) => (prev === key ? null : prev));
    }, 2000);
  }

  function handleSelectTool(nextName: string) {
    setSelectedTool(nextName);
    const preset = TOOL_PRESETS.find((t) => t.name === nextName);
    if (preset) setArgsText(preset.defaultArgs);
    setErrorText("");
  }

  async function runLiveCall() {
    setErrorText("");
    let parsedArgs: Record<string, unknown> = {};
    try {
      const candidate: unknown = argsText.trim() ? JSON.parse(argsText) : {};
      if (!candidate || typeof candidate !== "object" || Array.isArray(candidate)) {
        setErrorText("Arguments must be a JSON object.");
        return;
      }
      parsedArgs = candidate as Record<string, unknown>;
    } catch {
      setErrorText("Invalid JSON in tool arguments.");
      return;
    }

    setLoading(true);
    const started = performance.now();
    track("mcp_playground_call", { tool: selectedTool });
    try {
      const res = await fetch("/api/mcp", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify({
          jsonrpc: "2.0",
          id: 1,
          method: "tools/call",
          params: {
            name: selectedTool,
            arguments: parsedArgs,
          },
        }),
      });
      const json: unknown = await res.json();
      setLatencyMs(Math.round(performance.now() - started));
      setResponseText(JSON.stringify(json, null, 2));
    } catch (err) {
      setErrorText(err instanceof Error ? err.message : "Failed to reach /api/mcp.");
    } finally {
      setLoading(false);
    }
  }

  const curlSnippet = `curl -sS -X POST ${endpoint} \\
  -H "Content-Type: application/json" \\
  -d '${JSON.stringify({
    jsonrpc: "2.0",
    id: 1,
    method: "tools/call",
    params: {
      name: selectedTool,
      arguments: (() => {
        try {
          return JSON.parse(argsText) as unknown;
        } catch {
          return {};
        }
      })(),
    },
  })}'`;

  return (
    <div className="space-y-8">
      {/* 1. One-Click Cursor Deep Link & .cursor/mcp.json */}
      <section className="grid gap-6 lg:grid-cols-12" aria-labelledby="cursor-connect-h">
        <div className="card flex flex-col justify-between border-brass/50 p-6 lg:col-span-5">
          <div>
            <p className="eyebrow">1-Click Cursor IDE Deep Link</p>
            <h2 id="cursor-connect-h" className="h2 mt-2">
              Install in Cursor
            </h2>
            <p className="mt-2 text-sm leading-relaxed text-steel-400">
              Registers <code className="font-mono text-xs text-gold-400">the-crude-oracle</code> over stateless MCP Streamable HTTP. Zero API keys, zero local binaries, 100% open-access.
            </p>
            <div className="mt-5 flex flex-wrap gap-3">
              <a
                href={deeplink}
                onClick={() => track("cursor_mcp_deeplink_click")}
                className="btn-primary"
              >
                Add to Cursor →
              </a>
              <a
                href={`${endpoint}?format=discovery`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-secondary"
              >
                Inspect Discovery JSON
              </a>
            </div>
          </div>
          <div className="mt-6 border-t border-ink-700 pt-4">
            <p className="font-mono text-[11px] uppercase tracking-wider text-steel-500">
              Streamable HTTP Endpoint
            </p>
            <p className="mt-1 break-all font-mono text-xs text-gold-400">{endpoint}</p>
          </div>
        </div>

        <div className="card p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="eyebrow">Manual Workspace Config</p>
              <h3 className="mt-1 text-base font-semibold text-white">
                Copy <code className="font-mono text-sm text-gold-400">.cursor/mcp.json</code>
              </h3>
            </div>
            <button
              type="button"
              onClick={() => copyText("mcp-json", mcpConfigJson)}
              className="btn-secondary px-3 py-1.5 text-xs"
            >
              {copiedKey === "mcp-json" ? "Copied .cursor/mcp.json ✓" : "Copy .cursor/mcp.json"}
            </button>
          </div>
          <pre className="mt-3 overflow-x-auto rounded border border-ink-700 bg-ink-950 p-4 font-mono text-xs leading-relaxed text-steel-300">
            <code>{mcpConfigJson}</code>
          </pre>
          <p className="mt-3 text-xs text-steel-500">
            Save at <code className="font-mono text-steel-300">.cursor/mcp.json</code> in your project root (or <code className="font-mono text-steel-300">~/.cursor/mcp.json</code> globally) to query EIA, CFTC, ICE, JODI, and UK NSTA feeds inside Cursor Agent &amp; Composer.
          </p>
        </div>
      </section>

      {/* 2. Live Browser MCP JSON-RPC 2.0 Tester */}
      <section className="card border-ink-700 p-6" aria-labelledby="mcp-tester-h">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <div>
            <p className="eyebrow">Interactive JSON-RPC 2.0 Sandbox</p>
            <h2 id="mcp-tester-h" className="h2 mt-1">
              Test MCP Tools in Browser
            </h2>
          </div>
          {latencyMs !== null ? (
            <span className="font-mono text-xs text-gain">HTTP 200 · {latencyMs} ms</span>
          ) : null}
        </div>

        <div className="mt-4 grid gap-6 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-5">
            <div>
              <label htmlFor="mcp-tool-select" className="block text-xs font-semibold uppercase tracking-wide text-steel-500">
                Select MCP Tool (6 Institutional Feeds)
              </label>
              <select
                id="mcp-tool-select"
                value={selectedTool}
                onChange={(e) => handleSelectTool(e.target.value)}
                className="mt-1 w-full rounded border border-ink-600 bg-ink-900 px-3 py-2 font-mono text-xs text-white focus:border-gold-500 focus:outline-none"
              >
                {TOOL_PRESETS.map((tool) => (
                  <option key={tool.name} value={tool.name}>
                    {tool.label} — {tool.agency}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="mcp-tool-args" className="block text-xs font-semibold uppercase tracking-wide text-steel-500">
                JSON-RPC Arguments
              </label>
              <textarea
                id="mcp-tool-args"
                rows={6}
                value={argsText}
                onChange={(e) => setArgsText(e.target.value)}
                className="mt-1 w-full rounded border border-ink-600 bg-ink-950 p-3 font-mono text-xs text-steel-300 focus:border-gold-500 focus:outline-none"
              />
            </div>

            {errorText ? (
              <p role="alert" className="rounded border border-loss/50 bg-loss/10 p-2.5 text-xs text-loss">
                {errorText}
              </p>
            ) : null}

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => void runLiveCall()}
                disabled={loading}
                className="btn-primary"
              >
                {loading ? "Calling /api/mcp…" : "Run tools/call →"}
              </button>
              <button
                type="button"
                onClick={() => copyText("curl", curlSnippet)}
                className="btn-secondary px-3 py-2 text-xs"
              >
                {copiedKey === "curl" ? "Copied cURL ✓" : "Copy cURL"}
              </button>
            </div>

            <div className="rounded border border-ink-700 bg-ink-950 p-3">
              <div className="flex items-center justify-between gap-2">
                <span className="font-mono text-[10px] uppercase tracking-wider text-brass">
                  Sample Cursor Agent Prompt
                </span>
                <button
                  type="button"
                  onClick={() => copyText("prompt", activePreset.samplePrompt)}
                  className="font-mono text-[11px] text-gold-400 underline"
                >
                  {copiedKey === "prompt" ? "Copied" : "Copy prompt"}
                </button>
              </div>
              <p className="mt-1.5 text-xs leading-relaxed text-steel-300">{activePreset.samplePrompt}</p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <p className="text-xs font-semibold uppercase tracking-wide text-steel-500">
              JSON-RPC 2.0 Response
            </p>
            <pre className="mt-1 max-h-[420px] min-h-[280px] overflow-auto rounded border border-ink-700 bg-ink-950 p-4 font-mono text-xs leading-relaxed text-steel-300">
              <code>
                {responseText ||
                  "// Click 'Run tools/call →' to execute a stateless MCP JSON-RPC 2.0 request against /api/mcp."}
              </code>
            </pre>
          </div>
        </div>
      </section>
    </div>
  );
}
