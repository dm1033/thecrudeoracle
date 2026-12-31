import { getMarketSnapshot } from "@/lib/market-snapshot";
import { formatPriceDate } from "@/lib/price-stamp";
import type { HistoryPoint } from "@/lib/historical-series";

/** Small server-rendered figure. Only path coordinates cross the client boundary. */
function Lines({ plots }: { plots: { name: string; points: HistoryPoint[]; colour: string }[] }) {
  const all = plots.flatMap(p => p.points);
  if (all.length < 2) return null;
  const values = all.map(p => p.value);
  const dates = all.map(p => Date.parse(p.date));
  const lo = Math.min(...values), hi = Math.max(...values);
  const start = Math.min(...dates), end = Math.max(...dates);
  if (!Number.isFinite(start + end + lo + hi) || start >= end) return null;
  const x = (d: string) => 5 + 490 * (Date.parse(d) - start) / (end - start);
  const y = (value: number) => hi === lo ? 80 : 147 - 134 * (value - lo) / (hi - lo);
  return (
    <figure className="compact-figure">
      <figcaption>
        {plots.map(({name, points, colour}) => <div key={name} style={{color:colour}}>
          <strong>{name}</strong> <span className="num">{points[0].value.toFixed(2)} → {points[points.length - 1].value.toFixed(2)}</span>
        </div>)}
      </figcaption>
      <svg viewBox="0 0 500 160" aria-hidden="true">
        {[13, 80, 147].map(i => <path key={i} d={"M0," + i + "h500"} stroke="var(--color-border-strong)" strokeDasharray="4 5"/>)}
        {plots.map(({points, colour, name}, i) => {
          const last = points[points.length - 1];
          return <g key={name}>
            <polyline points={points.map(r => x(r.date).toFixed(1) + "," + y(r.value).toFixed(1)).join(" ")}
              stroke={colour} strokeWidth="2.5" strokeLinejoin="round" strokeDasharray={i ? "6 3" : undefined} fill="none" />
            <circle cx={x(last.date)} cy={y(last.value)} r="4.5" fill={colour} />
          </g>;
        })}
      </svg>
      <div className="flex justify-between font-mono text-xs">
        {[start,end].map(d => <span key={d}>{formatPriceDate(new Date(d).toISOString())}</span>)}
      </div>
    </figure>
  );
}

export function PricePreview({ brent, wti, a, b }: {
  brent: HistoryPoint[]; wti: HistoryPoint[]; a: HistoryPoint | null; b: HistoryPoint | null;
}) {
  const paired = new Map(wti.map(p => [p.date,p.value]));
  const oil = brent.filter(p => paired.has(p.date)).slice(-44);
  if (oil.length > 2) {
    return (
      <div className="p-4">
        <p className="text-xs mb-3">EIA daily spots · USD per barrel · Shared trading days</p>
        <Lines plots={[
          { name:"Brent", colour:"var(--color-brent)", points:oil },
          { name:"WTI", colour:"var(--color-wti)", points:oil.map(p => ({date:p.date, value:paired.get(p.date)!})) },
        ]} />
      </div>
    );
  }
  if (!a || !b || a.date !== b.date || Math.min(a.value,b.value) < 0 || Math.max(a.value,b.value) <= 0) {
    return (
      <div className="p-4 text-sm">
        <p>No matching daily prices to chart. Check the individual EIA series.</p>
        <div className="mt-2 flex flex-wrap gap-x-6 font-semibold text-brass">
          <a className="inline-flex min-h-11 items-center hover:underline" href="https://www.eia.gov/dnav/pet/hist/RBRTED.htm">Brent · RBRTE ↗</a>
          <a className="inline-flex min-h-11 items-center hover:underline" href="https://www.eia.gov/dnav/pet/hist/RWTCD.htm">WTI · RWTC ↗</a>
        </div>
      </div>
    );
  }
  return (
    <div className="p-4">
      <p className="text-xs">EIA spot comparison · USD per barrel · {formatPriceDate(a.date)}</p>
      {[a,b].map((p,i) => <div key={i} className="mt-4 flex items-center gap-3 text-sm">
        <span className="w-12 font-semibold">{i ? "WTI" : "Brent"}</span>
        <div className="flex-1 bg-surface-3 rounded">
          <div className={i ? "h-2 rounded bg-wti" : "h-2 rounded bg-brent"} style={{width: p.value / Math.max(a.value,b.value) * 100 + "%"}} />
        </div>
        <span className="num text-ink-primary">${p.value.toFixed(2)}</span>
      </div>)}
    </div>
  );
}

export function WeeklyPreview() {
  const rows = getMarketSnapshot().eia.rows.slice(0,52).reverse();
  if (rows.length < 2) return <p className="p-4 text-sm">US inventory history is unavailable.</p>;
  return (
    <div className="p-5">
      <p className="mb-4 text-sm">EIA weekly commercial crude stocks · Million barrels, excluding the strategic reserve</p>
      <Lines plots={[{ name:"US stocks", points:rows.map(r => ({date:r.weekEnding, value:r.millionBarrels})), colour:"var(--color-brent)" }]} />
      <p className="mt-4 text-xs">Stored EIA observations. Five-year comparison unavailable.</p>
    </div>
  );
}
