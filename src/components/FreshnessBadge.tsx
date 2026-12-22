"use client";

import { useEffect, useState } from "react";

import { isDelayed } from "@/lib/freshness";

/**
 * Automatic stale-data marking. The badge is rendered on first paint (so it
 * is visible without JavaScript and to crawlers), then re-checked in the
 * browser at view time so a value past its freshness window is flagged even
 * if the site has not been redeployed. Delayed values stay visible — never
 * hidden, never replaced — they are just honestly labelled.
 */
export default function FreshnessBadge({
  lastUpdated,
  staleAfterHours = 96,
  statusLabel = false,
}: {
  lastUpdated: string;
  staleAfterHours?: number;
  /**
   * Render the whole "Status: …" line from this component, so the status
   * word appears exactly once and flips at view time with the badge.
   * Without it, only the delayed badge is rendered (nothing when current).
   */
  statusLabel?: boolean;
}) {
  const [delayed, setDelayed] = useState(() => isDelayed(lastUpdated, staleAfterHours));

  useEffect(() => {
    setDelayed(isDelayed(lastUpdated, staleAfterHours));
  }, [lastUpdated, staleAfterHours]);

  if (!delayed) return statusLabel ? <span>Status: Current</span> : null;

  const verifiedDate = lastUpdated.slice(0, 10);
  const badge = (
    <span
      className="inline-block rounded bg-amber-500/15 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-amber-300"
      title={`This value is older than its stated update cadence. Last verified ${verifiedDate} — verify with the primary source before relying on it.`}
    >
      Delayed — last verified {verifiedDate}
    </span>
  );
  return statusLabel ? (
    <span>
      Status: {badge}
    </span>
  ) : (
    badge
  );
}
