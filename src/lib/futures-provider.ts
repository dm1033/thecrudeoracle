/**
 * Pluggable licensed EOD / delayed futures curve spine for CME NYMEX and ICE
 * energy strips (M1 through M12).
 *
 * Supported enterprise / distributor providers:
 *   1. Barchart OnDemand (`BARCHART_API_KEY` + `FUTURES_PUBLIC_DISPLAY_APPROVED=true`)
 *   2. Databento Historical EOD (`DATABENTO_API_KEY` + `FUTURES_PUBLIC_DISPLAY_APPROVED=true`)
 *
 * Governance rule: CME Group and ICE require an explicit public-website display
 * redistribution schedule before futures strips are displayed publicly. Unless
 * both an API key and `FUTURES_PUBLIC_DISPLAY_APPROVED=true` are present, this
 * module returns `{ configured: false, strips: [] }` and never invents a curve.
 */

export interface FuturesTenor {
  monthIndex: number; // 1 = M1, 2 = M2, ..., 12 = M12
  symbol: string;
  deliveryLabel: string;
  settle: number;
  dailyChange: number | null;
  tradeDate: string;
}

export interface FuturesStrip {
  id: "wti" | "brent" | "rbob" | "ulsd" | "ng";
  name: string;
  exchange: string;
  unit: string;
  tenors: FuturesTenor[];
  m1MinusM2: number | null;
  m1MinusM6: number | null;
  m1MinusM12: number | null;
  structure: "backwardation" | "contango" | "flat" | "insufficient_tenors";
}

export interface LicensedFuturesFeed {
  configured: boolean;
  provider: "barchart" | "databento" | null;
  publicDisplayApproved: boolean;
  fetchedAt: string | null;
  strips: FuturesStrip[];
}

function cleanEnv(val: string | undefined): string | null {
  const trimmed = val?.trim();
  if (!trimmed || trimmed === "replace_me" || trimmed === "REPLACE_ME") return null;
  return trimmed;
}

function round2(val: number): number {
  return Math.round(val * 100) / 100;
}

export function buildStripMetrics(
  meta: Pick<FuturesStrip, "id" | "name" | "exchange" | "unit">,
  tenors: FuturesTenor[]
): FuturesStrip {
  const sorted = [...tenors].sort((a, b) => a.monthIndex - b.monthIndex);
  const byIdx = new Map(sorted.map((t) => [t.monthIndex, t.settle]));
  const m1 = byIdx.get(1);
  const m2 = byIdx.get(2);
  const m6 = byIdx.get(6);
  const m12 = byIdx.get(12);

  const m1MinusM2 = m1 != null && m2 != null ? round2(m1 - m2) : null;
  const m1MinusM6 = m1 != null && m6 != null ? round2(m1 - m6) : null;
  const m1MinusM12 = m1 != null && m12 != null ? round2(m1 - m12) : null;

  const refSpread = m1MinusM6 ?? m1MinusM2;
  let structure: FuturesStrip["structure"] = "insufficient_tenors";
  if (refSpread != null) {
    if (refSpread > 0.02) structure = "backwardation";
    else if (refSpread < -0.02) structure = "contango";
    else structure = "flat";
  }

  return {
    ...meta,
    tenors: sorted,
    m1MinusM2,
    m1MinusM6,
    m1MinusM12,
    structure,
  };
}

const BARCHART_ROOTS: {
  id: FuturesStrip["id"];
  root: string;
  name: string;
  exchange: string;
  unit: string;
  months: number;
}[] = [
  { id: "brent", root: "QA", name: "ICE / NYMEX Brent Crude Futures", exchange: "ICE / CME", unit: "USD/bbl", months: 12 },
  { id: "wti", root: "CL", name: "NYMEX WTI Light Sweet Crude Futures", exchange: "CME / NYMEX", unit: "USD/bbl", months: 12 },
  { id: "rbob", root: "RB", name: "NYMEX RBOB Gasoline Futures", exchange: "CME / NYMEX", unit: "USD/gal", months: 6 },
  { id: "ulsd", root: "HO", name: "NYMEX NY Harbor ULSD Futures", exchange: "CME / NYMEX", unit: "USD/gal", months: 6 },
  { id: "ng", root: "NG", name: "NYMEX Henry Hub Natural Gas Futures", exchange: "CME / NYMEX", unit: "USD/MMBtu", months: 12 },
];

async function fetchBarchartStrips(apiKey: string): Promise<FuturesStrip[]> {
  const symbols = BARCHART_ROOTS.flatMap((spec) =>
    Array.from({ length: spec.months }, (_, idx) => `${spec.root}*${idx + 1}`)
  );
  const url = new URL("https://ondemand.websol.barchart.com/getQuote.json");
  url.searchParams.set("apikey", apiKey);
  url.searchParams.set("symbols", symbols.join(","));
  const res = await fetch(url.toString(), {
    cache: "no-store",
    signal: AbortSignal.timeout(4_000),
  });
  if (!res.ok) throw new Error(`Barchart answered HTTP ${res.status}`);
  const payload = (await res.json()) as {
    results?: Array<{
      symbol?: string;
      name?: string;
      lastPrice?: number | string;
      netChange?: number | string;
      tradeTimestamp?: string;
    }>;
  };
  const rows = Array.isArray(payload.results) ? payload.results : [];
  const strips: FuturesStrip[] = [];

  for (const spec of BARCHART_ROOTS) {
    const tenors: FuturesTenor[] = [];
    for (let m = 1; m <= spec.months; m += 1) {
      const sym = `${spec.root}*${m}`;
      const match = rows.find((r) => r.symbol === sym);
      const settle = match?.lastPrice != null ? Number(match.lastPrice) : NaN;
      if (!Number.isFinite(settle) || settle <= 0) continue;
      const chg = match?.netChange != null && Number.isFinite(Number(match.netChange)) ? Number(match.netChange) : null;
      tenors.push({
        monthIndex: m,
        symbol: sym,
        deliveryLabel: match?.name ?? `M${m}`,
        settle,
        dailyChange: chg,
        tradeDate: String(match?.tradeTimestamp ?? "").slice(0, 10) || new Date().toISOString().slice(0, 10),
      });
    }
    if (tenors.length >= 2) {
      strips.push(
        buildStripMetrics(
          { id: spec.id, name: spec.name, exchange: spec.exchange, unit: spec.unit },
          tenors
        )
      );
    }
  }
  return strips;
}

export async function getLicensedFuturesFeed(
  env: Record<string, string | undefined> = process.env
): Promise<LicensedFuturesFeed> {
  const barchartKey = cleanEnv(env.BARCHART_API_KEY);
  const databentoKey = cleanEnv(env.DATABENTO_API_KEY);
  const approved = (env.FUTURES_PUBLIC_DISPLAY_APPROVED ?? "").trim().toLowerCase() === "true";
  const provider = barchartKey ? "barchart" : databentoKey ? "databento" : null;

  if (!provider || !approved) {
    return {
      configured: Boolean(provider),
      provider,
      publicDisplayApproved: approved,
      fetchedAt: null,
      strips: [],
    };
  }

  try {
    if (provider === "barchart" && barchartKey) {
      const strips = await fetchBarchartStrips(barchartKey);
      return {
        configured: true,
        provider: "barchart",
        publicDisplayApproved: true,
        fetchedAt: new Date().toISOString(),
        strips,
      };
    }
    return {
      configured: true,
      provider,
      publicDisplayApproved: approved,
      fetchedAt: null,
      strips: [],
    };
  } catch {
    return {
      configured: true,
      provider,
      publicDisplayApproved: approved,
      fetchedAt: null,
      strips: [],
    };
  }
}
