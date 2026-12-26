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
}: {
  data?: SpotSpreadPayload | null;
  showHenry?: boolean;
  deepHistory?: boolean;
}) {
  const supplied = data && (data.brent.length || data.wti.length) ? data : null;
  const fetched = useSpotHistory(!supplied);
  const history = supplied ?? fetched.payload;
  if (!supplied && fetched.status === "loading") {
    return <p className="p-4 text-sm text-ink-secondary">Loading delayed EIA spot history.</p>;
  }
  if (!history || history.brent.length + history.wti.length < 2) {
    return (
      <p className="p-4 text-sm text-ink-secondary">
        EIA daily history is not loaded. No stand-in series is drawn. EIA spot figures temporarily unavailable.
      </p>
    );
  }
  return <View data={history} showHenry={showHenry} deepHistory={Boolean(supplied && deepHistory)} />;
}
