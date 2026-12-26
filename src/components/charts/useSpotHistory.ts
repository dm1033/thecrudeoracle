"use client";

import { useEffect, useState } from "react";
import type { SpotSpreadPayload } from "@/components/viz/spot-spread-view";
import type { HistoryPoint } from "@/lib/historical-series";

function validSeries(series: HistoryPoint[]) {
  return Array.isArray(series) && series.every((point, i) =>
    typeof point?.date === "string" && /^\d{4}-\d{2}-\d{2}$/.test(point.date) &&
    Number.isFinite(Date.parse(point.date)) && Number.isFinite(point.value) &&
    (!i || point.date > series[i - 1].date)
  );
}

// Share the request and JSON parse across the three dashboard panels. Keep no
// settled promise, so later visits can recover from a failed or outdated read.
let pending: Promise<SpotSpreadPayload> | undefined;

async function load(): Promise<SpotSpreadPayload> {
  const response = await fetch("/api/eia-spot-history");
  if (!response.ok) throw new Error("Spot history unavailable");
  const data: SpotSpreadPayload = await response.json();
  if (![data.brent, data.wti, data.henryHub, data.spread].every(validSeries)) {
    throw new Error("Invalid spot history");
  }
  return data;
}

type State = { status: "loading" | "failed" | "ready"; payload: SpotSpreadPayload | null };

export function useSpotHistory(enabled: boolean): State {
  const [state, setState] = useState<State>({ status: "loading", payload: null });
  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;
    setState({ status: "loading", payload: null });
    pending ??= load().finally(() => { pending = undefined; });
    pending.then(
      (payload) => { if (!cancelled) setState({ status: "ready", payload }); },
      () => { if (!cancelled) setState({ status: "failed", payload: null }); },
    );
    return () => { cancelled = true; };
  }, [enabled]);
  return state;
}
