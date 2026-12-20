"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import VesselWatch from "@/components/VesselWatch";
import type { VesselWatchView } from "@/lib/tankermap";

function VesselWatchQuery({ initial }: { initial: VesselWatchView }) {
  const params = useSearchParams();
  const vessel = params.get("vessel");
  const [view, setView] = useState(initial);

  useEffect(() => {
    if (!vessel) {
      setView(initial);
      return;
    }
    let cancelled = false;
    fetch(`/api/vessel-watch?vessel=${encodeURIComponent(vessel)}`)
      .then((response) => (response.ok ? response.json() : null))
      .then((payload: VesselWatchView | null) => {
        if (!cancelled && payload) setView(payload);
      })
      .catch(() => {
        if (!cancelled) setView(initial);
      });
    return () => {
      cancelled = true;
    };
  }, [vessel, initial]);

  return <VesselWatch view={view} />;
}

export default function VesselWatchFromQuery({ initial }: { initial: VesselWatchView }) {
  return (
    <Suspense fallback={<VesselWatch view={initial} />}>
      <VesselWatchQuery initial={initial} />
    </Suspense>
  );
}
