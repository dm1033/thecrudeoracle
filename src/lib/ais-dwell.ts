/**
 * Hulls TankerMap marks as anchored, moored or drifting, and under 1 knot.
 * Counts inside fixed boxes. Not a volume, a cargo grade, or an STS event.
 */

import { CHOKEPOINTS } from "@/lib/chokepoints";
import {
  fetchTankerMapJson,
  isDwellHull,
  tankerClassFor,
  TANKERMAP_LIVE_URL,
  type TankerClass,
} from "@/lib/moving-tankers";

export interface DwellBox {
  id: string;
  name: string;
  minLat: number;
  maxLat: number;
  minLon: number;
  maxLon: number;
  note: string;
}

export interface DwellCount {
  id: string;
  name: string;
  note: string;
  hulls: number;
  byClass: Record<TankerClass, number>;
  newestObservation: string | null;
}

export interface AisDwellFeed {
  status: "ok" | "unavailable";
  boxes: DwellCount[];
  rule: string;
  source: string;
  sourceUrl: string;
  retrievedAt: string;
}

const RULE =
  "Tanker-class hulls under 1 knot that TankerMap marks anchored, moored or drifting. A count of hulls in a fixed box, not floating-storage volume.";

function ringBounds(id: string): Pick<DwellBox, "minLat" | "maxLat" | "minLon" | "maxLon"> | null {
  const point = CHOKEPOINTS.find((item) => item.id === id);
  if (!point) return null;
  const lons = point.ring.map((pair) => pair[0]);
  const lats = point.ring.map((pair) => pair[1]);
  return {
    minLon: Math.min(...lons),
    maxLon: Math.max(...lons),
    minLat: Math.min(...lats),
    maxLat: Math.max(...lats),
  };
}

const usgc = ringBounds("usgc");

/** Fixed boxes. The US Gulf box is the map's existing reference area. */
export const DWELL_BOXES: readonly DwellBox[] = [
  {
    id: "fujairah",
    name: "Fujairah",
    minLat: 25.05,
    maxLat: 25.3,
    minLon: 56.28,
    maxLon: 56.55,
    note: "Fixed box around the Fujairah approaches. Not a port-authority boundary.",
  },
  {
    id: "singapore",
    name: "Singapore",
    minLat: 1.12,
    maxLat: 1.32,
    minLon: 103.65,
    maxLon: 104.05,
    note: "Fixed box around the Singapore port approaches. Not a port-authority boundary.",
  },
  {
    id: "rotterdam",
    name: "Rotterdam",
    minLat: 51.88,
    maxLat: 52.02,
    minLon: 3.95,
    maxLon: 4.25,
    note: "Fixed box around the Rotterdam approaches. Not a port-authority boundary.",
  },
  {
    id: "us-gulf",
    name: "US Gulf Coast",
    minLat: usgc?.minLat ?? 26,
    maxLat: usgc?.maxLat ?? 29.2,
    minLon: usgc?.minLon ?? -93.4,
    maxLon: usgc?.maxLon ?? -87,
    note: "The same US Gulf Coast reference box as the seaborne map. Not a port-call feed.",
  },
];

function emptyClasses(): Record<TankerClass, number> {
  return { crude: 0, products: 0, chemical: 0, lng: 0 };
}

function text(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

function imoOf(value: unknown): string | null {
  const raw = typeof value === "number" && Number.isInteger(value) ? String(value) : text(value);
  return raw && /^\d{7}$/.test(raw) ? raw : null;
}

function inside(box: DwellBox, lat: number, lon: number): boolean {
  return lat >= box.minLat && lat <= box.maxLat && lon >= box.minLon && lon <= box.maxLon;
}

export function parseAisDwell(payload: unknown, retrievedAt: string): AisDwellFeed {
  const blank = (status: AisDwellFeed["status"]): AisDwellFeed => ({
    status,
    boxes:
      status === "ok"
        ? DWELL_BOXES.map((box) => ({
            id: box.id,
            name: box.name,
            note: box.note,
            hulls: 0,
            byClass: emptyClasses(),
            newestObservation: null,
          }))
        : [],
    rule: RULE,
    source: "TankerMap",
    sourceUrl: TANKERMAP_LIVE_URL,
    retrievedAt,
  });
  if (!Array.isArray(payload)) return blank("unavailable");

  const seen = new Map<string, Set<string>>();
  const counts = DWELL_BOXES.map((box) => ({
    id: box.id,
    name: box.name,
    note: box.note,
    hulls: 0,
    byClass: emptyClasses(),
    newestObservation: null as string | null,
  }));
  const byId = new Map(counts.map((row) => [row.id, row]));

  for (const row of payload) {
    if (!row || typeof row !== "object") continue;
    const record = row as Record<string, unknown>;
    const imo = imoOf(record.imo);
    const tankerClass = tankerClassFor(text(record.vessel_type));
    const observedAt = text(record.observed_at);
    const lat = typeof record.latitude === "number" ? record.latitude : null;
    const lon = typeof record.longitude === "number" ? record.longitude : null;
    const speed = typeof record.speed_knots === "number" ? record.speed_knots : null;
    if (!imo || !tankerClass || !observedAt || lat == null || lon == null || speed == null) continue;
    if (!isDwellHull(speed, text(record.nav_status))) continue;
    for (const box of DWELL_BOXES) {
      if (!inside(box, lat, lon)) continue;
      const target = byId.get(box.id);
      if (!target) continue;
      if (!target.newestObservation || observedAt > target.newestObservation) target.newestObservation = observedAt;
      const boxSeen = seen.get(box.id) ?? new Set<string>();
      if (boxSeen.has(imo)) continue;
      boxSeen.add(imo);
      seen.set(box.id, boxSeen);
      target.hulls += 1;
      target.byClass[tankerClass] += 1;
    }
  }

  return {
    status: "ok",
    boxes: counts,
    rule: RULE,
    source: "TankerMap",
    sourceUrl: TANKERMAP_LIVE_URL,
    retrievedAt,
  };
}

export async function loadAisDwell(): Promise<AisDwellFeed> {
  const retrievedAt = new Date().toISOString();
  const payload = await fetchTankerMapJson();
  if (payload == null) return parseAisDwell(null, retrievedAt);
  return parseAisDwell(payload, retrievedAt);
}
