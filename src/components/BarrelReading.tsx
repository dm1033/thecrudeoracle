import Link from "next/link";
import { formatLongDate } from "@/lib/daily-note";
import { recordSentence, type BarrelPrint, type BarrelReading } from "@/lib/barrel-reading";

function money(value: number): string {
  return `$${value.toFixed(2)}`;
}

function changeLabel(print: BarrelPrint): string | null {
  if (print.change == null) return null;
  const signed = `${print.change >= 0 ? "+" : "−"}${money(Math.abs(print.change))}`;
  return print.previousDate ? `${signed} from ${formatLongDate(print.previousDate)}` : `${signed} on the day`;
}

function PrintCard({ print }: { print: BarrelPrint }) {
  const change = changeLabel(print);
  return (
    <div className="card p-4">
      <p className="font-mono text-xs uppercase tracking-[0.08em] text-ink-muted">
        {print.label} · EIA {print.series}
      </p>
      <p className="num mt-1 text-3xl font-bold text-ink-primary">{money(print.value)}</p>
      <p className="mt-1 font-mono text-xs text-ink-secondary">per barrel · {formatLongDate(print.date)}</p>
      {change ? <p className="mt-1 font-mono text-xs text-brass">{change}</p> : null}
    </div>
  );
}

export default function BarrelReading({ reading }: { reading: BarrelReading }) {
  return (
    <section aria-labelledby="barrel-reading-h" className="container-site border-b border-border-hairline py-7">
      <p className="eyebrow">Delayed EIA spot · rules-based reading</p>
      <h2 id="barrel-reading-h" className="mt-2 font-serif text-2xl text-ink-primary sm:text-3xl">
        Current barrel price and the desk reading
      </h2>
      <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-secondary">
        The prices below are the latest official EIA spot prints on this site, with their trade dates. The reading
        uses the same delayed price and stock history. It is a dated research reading for people weighing the
        market. It is not a price target and not a recommendation to buy, sell or hold.
      </p>

      <div className="mt-5 grid gap-3 sm:grid-cols-2">
        {reading.brent ? <PrintCard print={reading.brent} /> : null}
        {reading.wti ? <PrintCard print={reading.wti} /> : null}
      </div>
      {reading.spread != null && reading.spreadDate ? (
        <p className="mt-3 font-mono text-xs text-ink-secondary">
          Brent–WTI spread {reading.spread >= 0 ? "+" : "−"}
          {money(Math.abs(reading.spread))}/bbl on {formatLongDate(reading.spreadDate)}.
        </p>
      ) : null}

      <div className="card mt-5 p-4">
        <p className="font-mono text-xs uppercase tracking-[0.08em] text-brass">Next weekly Brent reading</p>
        {reading.call && reading.decisionDate ? (
          <>
            <p className="mt-1 text-2xl font-bold capitalize text-ink-primary">{reading.call}</p>
            <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
              Dated to the EIA stock week ending {formatLongDate(reading.decisionDate)}
              {reading.referenceBrent != null && reading.referenceDate
                ? `, against Brent ${money(reading.referenceBrent)} on ${formatLongDate(reading.referenceDate)}`
                : ""}
              . The call is the majority of the votes below. A later spot print can already differ from that
              reference price.
            </p>
            <ul className="mt-3 space-y-2">
              {reading.votes.map((vote) => (
                <li key={vote.id} className="text-sm text-ink-secondary">
                  <span className="font-mono text-xs uppercase tracking-[0.06em] text-ink-muted">
                    {vote.vote > 0 ? "Higher" : vote.vote < 0 ? "Lower" : "Flat"}
                  </span>{" "}
                  {vote.label}. {vote.detail}
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p className="mt-2 text-sm text-ink-secondary">
            The reading is withheld until the EIA spot history and weekly stocks both load. No figure is filled in.
          </p>
        )}
      </div>

      <div className="card mt-3 p-4">
        <p className="font-mono text-xs uppercase tracking-[0.08em] text-brass">How often this reading was right</p>
        <p className="mt-2 text-sm leading-relaxed text-ink-secondary">
          {reading.record
            ? recordSentence(reading.record)
            : "The record is withheld until the same history used for the reading has loaded."}{" "}
          Each scored week used only prints dated on or before that stock week, then checked the Brent print on or
          before the next stock week. Weeks with no Brent move, or with a tied vote, are left out. Past results are
          not a reliable guide to the next week.
        </p>
        <p className="mt-2 text-sm text-ink-secondary">
          The rule is written on the{" "}
          <Link href="/methodology" className="text-gold-400 underline">
            methodology page
          </Link>
          .
        </p>
      </div>
    </section>
  );
}
