import Link from "next/link";
import { formatLongDate } from "@/lib/daily-note";
import { recordSentence, type BarrelReading } from "@/lib/barrel-reading";

function money(value: number): string {
  return `$${value.toFixed(2)}`;
}

export default function BarrelReading({ reading }: { reading: BarrelReading }) {
  return (
    <details className="p-4 border-t border-border-hairline">
      <summary className="min-h-11 py-2 font-semibold text-ink-primary">
        Current barrel price and the desk reading
      </summary>
      <p className="text-sm leading-relaxed text-ink-secondary">
        The weekly reading uses delayed EIA prices and stock history. It is not a price target and not a recommendation to buy, sell or hold.
      </p>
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
    </details>
  );
}
