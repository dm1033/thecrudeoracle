import Link from "next/link";
import type { ReleaseEvent } from "@/lib/release-calendar";

const destinations = {
  "eia-wpsr": { chart: "/eia-weekly#seasonal-h", title: "Stock history", command: "/eia-summary" },
  "cftc-cot": { chart: "/tools/positioning#position-history", title: "Positions", command: "/cot-global" },
  "baker-hughes": null,
};

export default function ReleaseLinks({ id, href }: Pick<ReleaseEvent, "id" | "href">) {
  const item = destinations[id];
  return (
    <div className="flex flex-wrap items-center gap-x-4 text-xs font-semibold text-brass">
      {item && (
        <>
          <Link className="inline-flex min-h-11 items-center hover:underline" href={item.chart} prefetch={false}>{item.title} →</Link>
          <Link className="inline-flex min-h-11 items-center hover:underline" href={`/desk-bot?cmd=${encodeURIComponent(item.command)}`} prefetch={false} rel="nofollow">Desk Bot</Link>
        </>
      )}
      <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center text-ink-secondary hover:underline">
        Source <span className="ml-1" aria-hidden="true">↗︎</span>
      </a>
    </div>
  );
}
