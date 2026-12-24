"use client";

import { useEffect, useState } from "react";
import { nextEiaSpotUpdate } from "@/lib/release-calendar";
import { formatPriceDate, priceIsStale } from "@/lib/price-stamp";

/**
 * The date line is in the first render so it is visible without waiting on
 * the effect. The stale flag and the next EIA date are applied at view time,
 * matching FreshnessBadge, so a cached page still flags a trade date once it
 * is past the weekly spot window.
 */
export default function PriceStamp({
  lastUpdated,
  sourceLabel,
  nextEiaUpdate = null,
}: {
  lastUpdated: string;
  sourceLabel: string;
  /** Server-rendered label, refreshed in the browser so a cached page does not keep last week's day. */
  nextEiaUpdate?: string | null;
}) {
  const [stale, setStale] = useState(false);
  const [nextUpdate, setNextUpdate] = useState(nextEiaUpdate);

  useEffect(() => {
    setStale(priceIsStale(lastUpdated));
    if (sourceLabel === "EIA") setNextUpdate(nextEiaSpotUpdate(new Date()).label);
  }, [lastUpdated, sourceLabel]);

  const date = formatPriceDate(lastUpdated);

  return (
    <div className="mt-3 text-xs leading-relaxed text-steel-200">
      <p>
        Trade date <time dateTime={lastUpdated.slice(0, 10)} className="font-semibold text-white">{date}</time>
        {sourceLabel === "EIA" ? " · EIA daily spot, posted with the petroleum report" : ` · ${sourceLabel}`}
        {sourceLabel === "EIA" && nextUpdate ? ` · Next EIA update: ${nextUpdate}` : ""}
      </p>
      {stale ? (
        <p className="mt-1 font-bold uppercase tracking-wide text-risk" role="status">
          Stale — more than 10 days old
        </p>
      ) : null}
    </div>
  );
}
