"use client";

import dynamic from "next/dynamic";
import { useSpotHistory } from "@/components/charts/useSpotHistory";
import type { SpotSpreadPayload } from "./spot-spread-view";

const View = dynamic(() => import("./spot-spread-view"), {
  ssr: false,
  loading: () => <div className="h-[460px] bg-surface-1" />,
});

export default function SpotSpreadTerminal({
  data,
  showHenry = true,
  deepHistory = false,
  steoRelease,
  embedded = false,
  fallback,
}: {
  data?: SpotSpreadPayload | null;
  showHenry?: boolean;
  deepHistory?: boolean;
  steoRelease?: string;
  embedded?: boolean;
  fallback?: React.ReactNode;
}) {
  const supplied = data && (data.brent.length || data.wti.length || (showHenry && data.henryHub.length)) ? data : null;
  const fetched = useSpotHistory(!supplied);
  const history = supplied ?? fetched.payload;
  const hasHistory = history && (history.brent.length || history.wti.length || (showHenry && history.henryHub.length));
  return (
    <div id={embedded ? undefined : "spot-replay"} className="section-anchor">
      {!supplied && fetched.status === "loading" ? (
        <p className="p-4 text-sm text-ink-secondary">Loading delayed EIA spot history.</p>
      ) : history && hasHistory ? (
        <View data={history} steoRelease={steoRelease} showHenry={showHenry} deepHistory={Boolean(supplied && deepHistory)} />
      ) : fallback ? (
        <>{fallback}<p className="p-4 text-sm">Full EIA history is unavailable. Replay and exports will return when the series loads.</p></>
      ) : (
        <p className="p-4 text-sm text-ink-secondary">
          EIA daily history is not loaded. No stand-in series is drawn. EIA spot figures temporarily unavailable.
        </p>
      )}
    </div>
  );
}
