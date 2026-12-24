import Link from "next/link";
import { releaseStripItems } from "@/lib/release-status";

const STATE_LABEL: Record<string, string> = {
  upcoming: "Upcoming",
  awaiting: "Awaiting update",
  current: "Stored print current",
  "link-only": "Link only",
};

export default function ReleaseStatusStrip({
  eiaWeekEnding,
  cotReportDate,
  now = new Date(),
}: {
  eiaWeekEnding: string | null;
  cotReportDate: string | null;
  now?: Date;
}) {
  const items = releaseStripItems(now, { eiaWeekEnding, cotReportDate });
  return (
    <section aria-labelledby="release-strip-h" className="border border-border-hairline bg-surface-1">
      <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-border-hairline px-4 py-3">
        <h2 id="release-strip-h" className="font-sans text-xs font-semibold uppercase tracking-[0.08em] text-ink-secondary">
          Next official releases · UK time
        </h2>
        <Link href="/calendar" className="text-xs font-semibold text-brass underline">
          Full calendar →
        </Link>
      </div>
      <ul className="grid gap-px bg-border-hairline sm:grid-cols-3">
        {items.map((item) => (
          <li key={item.id} className="bg-surface-1 px-4 py-3">
            <p className="text-xs font-semibold uppercase tracking-[0.08em] text-ink-muted">{item.title}</p>
            <p className="num mt-1 text-sm text-ink-primary">{item.whenUk}</p>
            <p className={`mt-1 text-xs ${item.state === "awaiting" ? "text-warn" : "text-ink-secondary"}`}>
              {STATE_LABEL[item.state]}
            </p>
            {item.state === "awaiting" ? <p className="mt-1 text-xs leading-relaxed text-ink-secondary">{item.detail}</p> : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
