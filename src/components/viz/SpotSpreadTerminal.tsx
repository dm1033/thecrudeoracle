"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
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
  const [history, setHistory] = useState<SpotSpreadPayload | null>(data ?? null);
  const [status, setStatus] = useState<"idle" | "loading" | "ready" | "failed">(
    data && (data.brent.length > 0 || data.wti.length > 0) ? "ready" : "loading",
  );

  useEffect(() => {
    if (data && (data.brent.length > 0 || data.wti.length > 0)) {
      setHistory(data);
      setStatus("ready");
      return;
    }
    let cancelled = false;
    setStatus("loading");
    fetch("/api/eia-spot-history")
      .then(async (response) => {
        if (!response.ok) throw new Error("history unavailable");
        return (await response.json()) as SpotSpreadPayload;
      })
      .then((payload) => {
        if (cancelled) return;
        if (!payload?.brent?.length && !payload?.wti?.length) {
          setStatus("failed");
          return;
        }
        setHistory(payload);
        setStatus("ready");
      })
      .catch(() => {
        if (!cancelled) setStatus("failed");
      });
    return () => {
      cancelled = true;
    };
  }, [data]);

  if (status === "loading") {
    return <p className="p-4 text-sm text-ink-secondary">Loading delayed EIA spot history.</p>;
  }
  if (status === "failed" || !history) {
    return (
      <p className="p-4 text-sm text-ink-secondary">
        EIA daily history is not loaded. No stand-in series is drawn. EIA spot figures temporarily unavailable.
      </p>
    );
  }
  return <View data={history} showHenry={showHenry} deepHistory={deepHistory} />;
}
