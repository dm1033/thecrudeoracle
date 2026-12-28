import type { ReactNode } from "react";
import Link from "next/link";
import { formatPriceDate, priceIsStale, priceFigureTooOld } from "@/lib/price-stamp";
import type { BarrelPrint, BarrelReading } from "@/lib/barrel-reading";
import type { HistoryPoint } from "@/lib/historical-series";

function money(value: number) {
  return (value < 0 ? "−$" : "$") + Math.abs(value).toFixed(2);
}

function change(value: number) {
  return (value > 0 ? "+" : "") + money(value);
}

function available(point: BarrelPrint | null) {
  return point && Number.isFinite(point.value) && !priceFigureTooOld(point.date) ? point : null;
}

export function marketLead(reading: BarrelReading) {
  const a = available(reading.brent);
  const b = available(reading.wti);
  const matched = a && b && a.date === b.date;
  // Never attach a previous common-day spread to a newer unmatched pair.
  const spread = matched ? Math.round((a.value - b.value) * 100) / 100 : null;
  const day = a?.date ?? b?.date;
  const stale = Boolean(day && priceIsStale(day));
  const previous = a?.change == null ? null : a.value - a.change;
  const pct = a && a.change != null && previous && previous > 0 ? Math.abs(a.change / previous * 100) : null;
  const direction = a?.change == null || !pct ? "" : a.change > 0 ? "rises" : "falls";
  const title = !a ? "Crude oil markets" : stale ? "Last Brent price" : direction ? "Brent " + direction : "Brent crude";
  const figure = !a ? "" : !stale && direction && pct && pct >= 0.005 ? pct.toFixed(2) + "%" : money(a.value);
  const summary = spread == null
    ? (a && b ? "Brent and WTI have different trade dates. The spread is withheld until both prices match a single day." : "Check the latest official releases for prices, inventories and trader positions.")
    : spread === 0 ? "Brent and WTI traded at the same price per barrel."
    : (spread > 0 ? "Brent" : "WTI") + " traded " + money(Math.abs(spread)) + " a barrel above " + (spread > 0 ? "WTI." : "Brent.");
  return { a, b, spread, title, figure, day, matched, summary, stale };
}

function Trend({ points, name }: { points?: HistoryPoint[]; name: string }) {
  if (!points || points.length < 3) return null;
  const rows = points.slice(-22);
  const values = rows.map(p => p.value);
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const first = rows[0], last = rows[rows.length - 1];
  const x = (date: string) => 3 + 90 * (Date.parse(date) - Date.parse(first.date)) / (Date.parse(last.date) - Date.parse(first.date));
  const y = (value: number) => hi === lo ? 17 : 30 - 26 * (value - lo) / (hi - lo);
  const label = name + " · " + formatPriceDate(first.date) + " " + money(first.value) + " to " + formatPriceDate(last.date) + " " + money(last.value);
  return (
    <svg role="img" aria-label={label} className="market-trend" viewBox="0 0 98 34">
      <title>{label}</title>
      <polyline points={rows.map(r => x(r.date).toFixed(1) + "," + y(r.value).toFixed(1)).join(" ")}
        stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" fill="none" />
      <circle cx="3" cy={y(first.value)} r="2" fill="currentColor" />
      <circle cx="93" cy={y(last.value)} r="3" fill="currentColor" />
    </svg>
  );
}

export function Quotes({ lead, series }: {
  lead: ReturnType<typeof marketLead>;
  series: { brent?: HistoryPoint[]; wti?: HistoryPoint[]; spread?: HistoryPoint[] };
}) {
  const { a, b, spread, matched } = lead;
  const previousMatch = a && b && matched && a.previousDate && a.previousDate === b.previousDate;
  const move = a && b && previousMatch && a.change != null && b.change != null ? Math.round((a.change - b.change) * 100) / 100 : null;
  return (
    <dl className="market-quotes">
      {[
        { label: "Brent", point: a, history: series.brent },
        { label: "WTI", point: b, history: series.wti },
        { label: "Spread", point: spread != null && a ? { value: spread, date:a.date, change:move } : null, history:series.spread },
      ].map(({label,point,history}) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd className="num">{point ? money(point.value) : "—"}</dd>
          <dd className="market-change">
            {point?.change != null ? <span className={point.change > 0 ? "text-bull" : point.change < 0 ? "text-bear" : ""}>{change(point.change)}</span>
              : label === "Spread" && point ? "Brent − WTI" : "Unavailable"}
            {!matched && point && <span>{formatPriceDate(point.date)}</span>}
            {point && history?.at(-1)?.date === point.date && <Trend points={history} name={label} />}
          </dd>
        </div>
      ))}
    </dl>
  );
}

export function MarketHero({ children }: { children: ReactNode }) {
  return (
    <header className="market-hero">
      <picture>
        <source media="(max-width: 740px)" srcSet="/images/platform-dusk-sm.webp" />
        <img src="/images/platform-dusk.webp" className="lead-photo" width="1774" height="887" fetchPriority="high" alt="" />
      </picture>
      <div className="container-site">
        <div className="lead-text">
          {children}
          <div className="lead-actions">
            <Link prefetch={false} href="/crude-oil-prices" className="btn-primary">Explore prices <span aria-hidden="true">→</span></Link>
            <Link prefetch={false} href="/daily" className="btn-ghost">Read the daily note <svg aria-hidden="true" width="15" height="15" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5"><path d="M3 13 13 3M3 3h10v10"/></svg></Link>
          </div>
        </div>
      </div>
    </header>
  );
}
