"use client";

import { useState } from "react";
import Link from "next/link";
import { DESK_LIMIT, DESK_OPTIONS, useDeskPins } from "@/lib/desk-pins";

function Bookmark({ filled }: { filled: boolean }) {
  return (
    <svg aria-hidden="true" width="16" height="16" viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round">
      <path d="M5 4a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v17l-7-5-7 5z" />
    </svg>
  );
}

export function PinTool({ href }: { href: string }) {
  const { pins, toggle, temporary } = useDeskPins();
  const item = DESK_OPTIONS.find((option) => option.href === href);
  if (!item) return null;
  const pinned = pins.includes(item);
  if (!pinned && pins.length === DESK_LIMIT) {
    return <Link href="/dashboard#my-desk" className="inline-flex min-h-11 items-center text-xs text-brass">Manage six pins →</Link>;
  }
  return (
    <button
      type="button"
      aria-pressed={pinned}
      aria-label={`Pin ${item.label} to My Desk`}
      className="inline-flex min-h-11 items-center gap-1.5 px-1 text-xs font-semibold text-ink-secondary hover:text-brass aria-pressed:text-brass"
      onClick={() => toggle(href)}
    >
      <Bookmark filled={pinned} />
      {pinned ? temporary ? "Pinned for now" : "Pinned" : "Pin"}
    </button>
  );
}

const action = "inline-grid size-11 place-items-center text-lg text-ink-secondary hover:bg-surface-2 hover:text-brass disabled:opacity-30";

export default function MyDesk() {
  const [editing, setEditing] = useState(false);
  const { pins, temporary, toggle, move, reset } = useDeskPins();
  const full = pins.length === DESK_LIMIT;
  return (
    <section id="my-desk" aria-labelledby="desk-pins-title" className="section-anchor no-print">
      <div className="flex items-center justify-between gap-3">
        <h2 id="desk-pins-title" className="h2">My Desk</h2>
        <button
          type="button"
          className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-brass hover:underline"
          onClick={() => setEditing(!editing)}
          aria-expanded={editing}
          aria-controls="desk-pins"
        >
          <Bookmark filled={editing} />
          {editing ? "Done" : "Edit pins"}
        </button>
      </div>
      <div id="desk-pins">
        {pins.length ? (
          <ol className={editing ? "divide-y divide-border-hairline border-y border-border-hairline" : "flex flex-wrap gap-2"}>
            {pins.map((pin, index) => (
              <li key={pin.href} className={editing ? "flex items-center justify-between gap-1" : ""}>
                <Link
                  href={pin.href}
                  prefetch={false}
                  className={`inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-ink-primary hover:text-brass ${editing ? "" : "rounded border border-border-strong bg-surface-1 px-3 hover:border-brass"}`}
                >
                  <span className="num text-xs text-brass" aria-hidden="true">0{index + 1}</span>
                  {pin.label}
                </Link>
                {editing && (
                  <div className="flex shrink-0">
                    <button type="button" className={action} aria-label={`Move ${pin.label} up`} disabled={!index} onClick={() => move(index, -1)}>↑</button>
                    <button type="button" className={action} aria-label={`Move ${pin.label} down`} disabled={index === pins.length - 1} onClick={() => move(index, 1)}>↓</button>
                    <button type="button" className={action} aria-label={`Remove ${pin.label}`} onClick={() => toggle(pin.href)}>×</button>
                  </div>
                )}
              </li>
            ))}
          </ol>
        ) : <p className="text-sm text-ink-secondary">Use Edit pins or choose a favourite from <Link href="/tools" className="text-brass underline">Tools</Link>.</p>}
        {editing && (
          <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1">
            <select
              aria-label="Add a pin"
              className="min-h-11 max-w-full rounded border border-border-strong bg-surface-1 px-3 text-sm text-ink-primary disabled:opacity-70"
              disabled={full}
              value=""
              onChange={(event) => toggle(event.target.value)}
            >
              <option value="" disabled>{full ? "Remove a pin to add another" : "Add a tool or series"}</option>
              {DESK_OPTIONS.filter((option) => !pins.includes(option)).map((option) => (
                <option key={option.href} value={option.href}>{option.label}</option>
              ))}
            </select>
            <span role="status" className="num text-xs">{pins.length} / {DESK_LIMIT} pinned</span>
            <button type="button" className="min-h-11 text-sm font-semibold text-brass hover:underline" onClick={reset}>Restore defaults</button>
          </div>
        )}
        <p className="mt-2 text-xs leading-relaxed text-ink-secondary">
          {temporary ? "Storage unavailable. Pins will last until you reload." : "Pins are saved in this browser and appear in Search."}
        </p>
      </div>
    </section>
  );
}
