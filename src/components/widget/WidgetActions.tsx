"use client";

import { useState } from "react";
import { WIDGET_URL } from "@/lib/widget-meta";

export default function WidgetActions() {
  const [copied, setCopied] = useState(false);
  const [shareError, setShareError] = useState<string | null>(null);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(WIDGET_URL);
      setCopied(true);
      setShareError(null);
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      setShareError("Copy failed. Select the link and copy it.");
    }
  }

  async function shareLink() {
    setShareError(null);
    if (typeof navigator.share === "function") {
      try {
        await navigator.share({
          title: "Crude Oracle Desk Widget",
          text: "Delayed public oil-desk numbers from The Crude Oracle.",
          url: WIDGET_URL,
        });
        return;
      } catch (error) {
        if (error instanceof DOMException && error.name === "AbortError") return;
      }
    }
    await copyLink();
  }

  return (
    <section aria-labelledby="pin-widget-h" className="border border-border-hairline bg-surface-1 px-3 py-3">
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => void shareLink()}
          className="min-h-11 flex-1 bg-brass px-3 py-2 font-mono text-xs font-bold uppercase tracking-[0.08em] text-canvas"
        >
          Share
        </button>
        <button
          type="button"
          onClick={() => void copyLink()}
          className="min-h-11 flex-1 border border-border-strong px-3 py-2 font-mono text-xs font-bold uppercase tracking-[0.08em] text-ink-primary"
        >
          {copied ? "Copied" : "Copy link"}
        </button>
      </div>
      {shareError ? <p className="mt-2 text-xs text-warn">{shareError}</p> : null}
      <p className="mt-2 break-all font-mono text-[11px] text-ink-muted">{WIDGET_URL}</p>
      <details className="mt-3">
        <summary
          id="pin-widget-h"
          className="cursor-pointer font-mono text-xs font-semibold uppercase tracking-[0.08em] text-brass"
        >
          Pin to phone home screen
        </summary>
        <ol className="mt-2 list-decimal space-y-2 pl-4 text-xs leading-relaxed text-ink-secondary">
          <li>
            <span className="font-semibold text-ink-primary">iPhone Safari:</span> tap Share, then Add to Home Screen.
          </li>
          <li>
            <span className="font-semibold text-ink-primary">Android Chrome:</span> tap the menu, then Add to Home screen
            or Install app.
          </li>
        </ol>
      </details>
    </section>
  );
}
