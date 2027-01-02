"use client";

import { useEffect, useState } from "react";
import { artifactCsv, downloadText, downloadWatermarkedPng } from "@/lib/artifact-export";
import { THEME } from "@/lib/theme-tokens";
import { DESK_COMMANDS } from "@/lib/desk-links";
import type { DeskCommandResult, DeskBotArtifact, DeskBotCitation, DeskBotTraceStep } from "@/lib/desk-bot-artifacts";

interface Turn {
  query: string;
  reply: string;
  trace: DeskBotTraceStep[];
  citations: DeskBotCitation[];
  artifact: DeskBotArtifact | null;
  command: string | null;
}

export default function DeskTerminal({ initialCommand = "", compact = false, linkedResult }: {
  initialCommand?: string;
  compact?: boolean;
  linkedResult?: DeskCommandResult | null;
}) {
  const [input, setInput] = useState("");
  const [turns, setTurns] = useState<Turn[]>(() => linkedResult?.command ? [{
    ...linkedResult,
    query: linkedResult.command,
    reply: linkedResult.artifact?.title ?? linkedResult.trace.at(-1)?.detail ?? "No published figures are available.",
  }] : []);
  const [pending, setPending] = useState(false);
  const [openTrace, setOpenTrace] = useState<number | null>(0);
  const [citation, setCitation] = useState<DeskBotCitation | null>(null);

  async function ask(message: string) {
    const query = message.trim();
    if (!query || pending) return;
    setPending(true);
    setInput("");
    try {
      const res = await fetch("/api/crude-oracle-agent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ message: query, history: [] }),
      });
      const body = (await res.json()) as Turn & { reply?: string; error?: string };
      setTurns((current) => [
        ...current,
        {
          query,
          reply: body.reply ?? body.error ?? "No reply.",
          trace: body.trace ?? [],
          citations: body.citations ?? [],
          artifact: body.artifact ?? null,
          command: body.command ?? null,
        },
      ]);
    } catch {
      setTurns((current) => [...current, { query, reply: "The desk did not answer.", trace: [], citations: [], artifact: null, command: null }]);
    } finally {
      setPending(false);
    }
  }

  useEffect(() => {
    if (initialCommand) void ask(initialCommand);
    // The drawer passes a command once when it opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCommand]);

  const pinned = [...turns].reverse().find((turn) => turn.artifact)?.artifact ?? null;

  return (
    <div className={`grid min-h-[70vh] grid-cols-1 ${compact ? "" : "lg:grid-cols-[45%_55%]"}`}>
      <section className="flex min-w-0 flex-col border-border-hairline lg:border-r">
        <div className="flex-1 space-y-4 overflow-auto p-4">
          {turns.length === 0 && <p className="text-sm text-ink-secondary">Slash commands read the published desk. A normal question still uses the Desk Lead. Nothing here is advice.</p>}
          {turns.map((turn, index) => (
            <article key={`${turn.query}-${index}`} className="border border-border-hairline bg-surface-1 p-3">
              <p className="font-mono text-xs text-brass">{turn.query}</p>
              {turn.trace.length > 0 && (
                <button type="button" className="min-h-11 font-mono text-xs text-ink-secondary hover:text-brass" onClick={() => setOpenTrace(openTrace === index ? null : index)}>
                  Execution trace · {turn.trace.length} steps
                </button>
              )}
              {openTrace === index && (
                <ol className="mt-2 space-y-1 font-mono text-[11px] text-ink-secondary">
                  {turn.trace.map((step) => (
                    <li key={step.step}>
                      {step.status.toUpperCase()} · {step.step} — {step.detail}
                    </li>
                  ))}
                </ol>
              )}
              <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-ink-primary [overflow-wrap:anywhere]">{turn.reply}</p>
              <div className="mt-3 flex flex-wrap gap-1">
                {!compact && pinned && turn.artifact === pinned && (
                  <a href="#desk-table" className="inline-flex min-h-11 items-center px-2 text-sm font-semibold text-brass hover:underline lg:hidden">
                    View table ↓
                  </a>
                )}
                {turn.citations.map((item) => (
                  <button key={item.id} type="button" className="border border-border-strong px-2 py-1 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-secondary" onClick={() => setCitation(item)}>
                    {item.badge} {item.seriesId ?? item.id}
                  </button>
                ))}
              </div>
            </article>
          ))}
        </div>
        <form
          className="border-t border-border-hairline p-3"
          onSubmit={(event) => {
            event.preventDefault();
            void ask(input);
          }}
        >
          <div className="mb-2 flex flex-wrap gap-1">
            {DESK_COMMANDS.map((chip) => (
              <button key={chip} type="button" className="min-h-11 border border-border-hairline px-2 font-mono text-xs text-ink-secondary hover:text-brass" onClick={() => void ask(chip)}>
                {chip}
              </button>
            ))}
          </div>
          <input value={input} onChange={(event) => setInput(event.target.value)} aria-label="Desk query" placeholder="Slash command or desk query" className="w-full border border-border-strong bg-canvas px-3 py-2 font-mono text-sm text-ink-primary focus:ring-2 focus:ring-brass" />
        </form>
      </section>
      {!compact && (
        <section id="desk-table" className="min-w-0 bg-surface-1 p-4 [overflow-wrap:anywhere]">
          <p className="eyebrow">Data table</p>
          {!pinned && <p className="mt-3 text-sm text-ink-secondary">A slash command pins a table here. The chart panels on the desk use the same public series.</p>}
          {pinned && (
            <div className="mt-3">
              <h2 className="font-serif text-2xl text-ink-primary">{pinned.title}</h2>
              <p className="mt-1 text-sm text-ink-secondary">{pinned.subtitle}</p>
              <div className="mt-4 max-h-[60vh] overflow-auto">
                <table className="table-dark">
                  <thead>
                    <tr>
                      {pinned.csvColumns.map((column) => (
                        <th key={column}>{column}</th>
                      ))}
                    </tr>
                  </thead>
                  <tbody>
                    {pinned.csvRows.map((row, index) => (
                      <tr key={index}>
                        {pinned.csvColumns.map((column) => (
                          <td key={column} className="num">
                            {row[column] ?? "—"}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <button
                  type="button"
                  className="min-h-11 border border-border-strong px-3 py-2 font-mono text-xs tracking-[0.08em] hover:text-brass"
                  onClick={() => downloadText(`${pinned.id}.csv`, artifactCsv(pinned))}
                >
                  DOWNLOAD CSV
                </button>
                <button
                  type="button"
                  className="min-h-11 border border-border-strong px-3 py-2 font-mono text-xs tracking-[0.08em] hover:text-brass"
                  onClick={() => {
                    const canvas = document.createElement("canvas");
                    canvas.width = 1200;
                    canvas.height = 200;
                    const ctx = canvas.getContext("2d");
                    if (!ctx) return;
                    ctx.fillStyle = THEME.surface1;
                    ctx.fillRect(0, 0, 1200, 200);
                    ctx.fillStyle = THEME.ink;
                    ctx.font = "28px Georgia, serif";
                    ctx.fillText(pinned.title, 24, 64);
                    ctx.font = "16px ui-monospace, monospace";
                    ctx.fillStyle = THEME.inkSecondary;
                    ctx.fillText(pinned.subtitle.slice(0, 120), 24, 100);
                    void downloadWatermarkedPng(canvas, `${pinned.id}.png`, `${pinned.sourceLine} · ${pinned.asOf}`);
                  }}
                >
                  EXPORT PNG
                </button>
              </div>
              <p className="mt-3 font-mono text-[10px] uppercase tracking-[0.08em] text-ink-muted">{pinned.sourceLine} · {pinned.asOf}</p>
            </div>
          )}
          {citation && (
            <div className="mt-6 border border-border-hairline p-3">
              <p className="eyebrow">{citation.badge}</p>
              <p className="mt-2 text-sm text-ink-primary">{citation.source}</p>
              <p className="mt-1 font-mono text-xs text-ink-secondary">
                {citation.seriesId ?? "—"} · {citation.asOf} · {citation.dataType}
                {citation.rawValue ? ` · ${citation.rawValue}` : ""}
              </p>
              {citation.url && (
                <a className="mt-2 inline-block text-sm text-brass" href={citation.url}>
                  Source
                </a>
              )}
            </div>
          )}
        </section>
      )}
    </div>
  );
}
