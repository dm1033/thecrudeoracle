import { unstable_cache } from "next/cache";
import {
  DEFAULT_MAX_RETRIES,
  DEFAULT_TIMEOUT_MS,
  EIA_DATA_REVALIDATE_SECONDS,
  EIA_SERIES,
  getDailySpotSeriesBatch,
  getHenryHubSpot,
  readEiaApiKey,
  recentEiaWindow,
  redactApiKey,
  type DailySpotFetch,
} from "@/lib/eia";

const MEMORY_TTL_MS = EIA_DATA_REVALIDATE_SECONDS * 1000;

export interface SharedDailySpots {
  brent: DailySpotFetch | null;
  wti: DailySpotFetch | null;
  hub: DailySpotFetch | null;
  brentError: string | null;
  wtiError: string | null;
  hubError: string | null;
  fetchedAt: string;
}

interface MemoryEntry {
  at: number;
  value: SharedDailySpots;
}

let memory: MemoryEntry | null = null;
let pending: Promise<SharedDailySpots> | null = null;

function errorText(reason: unknown): string {
  return redactApiKey(reason instanceof Error ? reason.message : String(reason));
}

async function loadSharedDailySpots(): Promise<SharedDailySpots> {
  if (!readEiaApiKey()) throw new Error("EIA API key is not set");
  const window = recentEiaWindow("daily");
  const opts = { ...window, timeoutMs: DEFAULT_TIMEOUT_MS, maxRetries: DEFAULT_MAX_RETRIES, cache: "no-store" as const };
  const [crudeSettled, hubSettled] = await Promise.allSettled([
    getDailySpotSeriesBatch([EIA_SERIES.BRENT_SPOT, EIA_SERIES.WTI_SPOT], opts),
    getHenryHubSpot(opts),
  ]);

  let brent: DailySpotFetch | null = null;
  let wti: DailySpotFetch | null = null;
  let brentError: string | null = null;
  let wtiError: string | null = null;
  if (crudeSettled.status === "fulfilled") {
    brent = crudeSettled.value.get(EIA_SERIES.BRENT_SPOT.seriesId) ?? null;
    wti = crudeSettled.value.get(EIA_SERIES.WTI_SPOT.seriesId) ?? null;
    if (!brent) brentError = `EIA response for ${EIA_SERIES.BRENT_SPOT.seriesId} contained zero observation rows`;
    if (!wti) wtiError = `EIA response for ${EIA_SERIES.WTI_SPOT.seriesId} contained zero observation rows`;
  } else {
    const detail = errorText(crudeSettled.reason);
    brentError = detail;
    wtiError = detail;
  }

  const hub = hubSettled.status === "fulfilled" ? hubSettled.value : null;
  const hubError = hubSettled.status === "rejected" ? errorText(hubSettled.reason) : hub ? null : "Henry Hub spot was not available";

  if (!brent && !wti) {
    throw new Error(brentError || wtiError || "EIA Brent or WTI spot was not available");
  }

  return {
    brent,
    wti,
    hub,
    brentError,
    wtiError,
    hubError,
    fetchedAt: new Date().toISOString(),
  };
}

const loadCachedDailySpots = unstable_cache(loadSharedDailySpots, ["eia-daily-spots-v1"], {
  revalidate: EIA_DATA_REVALIDATE_SECONDS,
  tags: ["eia-spot", "eia-brent-wti", "daily-note"],
});

async function refresh(): Promise<SharedDailySpots> {
  if (!pending) {
    pending = (async () => {
      try {
        return await loadCachedDailySpots();
      } catch (err) {
        if (err instanceof Error && err.message.includes("incrementalCache missing")) return loadSharedDailySpots();
        throw err;
      }
    })()
      .then((value) => {
        memory = { at: Date.now(), value };
        return value;
      })
      .finally(() => {
        pending = null;
      });
  }
  return pending;
}

/**
 * One Brent/WTI read and one Henry Hub read, shared by the price board and
 * the daily note. A warm snapshot is reused for the spot revalidate window.
 */
export async function getSharedDailySpots(): Promise<SharedDailySpots> {
  if (memory && Date.now() - memory.at < MEMORY_TTL_MS) return memory.value;
  if (memory) {
    void refresh().catch(() => {});
    return memory.value;
  }
  return refresh();
}

/** Drops the in-process spot snapshot. Used by tests. */
export function resetSharedDailySpotsCache(): void {
  memory = null;
  pending = null;
}

/** Test helper: the next read should treat the in-process snapshot as stale. */
export function expireSharedDailySpotsCache(): void {
  if (memory) memory.at = 0;
}
