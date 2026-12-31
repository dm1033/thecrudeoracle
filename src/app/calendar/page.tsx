import type { Metadata } from "next";
import Link from "next/link";
import ReleaseLinks from "@/components/ReleaseLinks";
import PageHeader from "@/components/PageHeader";
import DisclaimerBlock from "@/components/DisclaimerBlock";
import { calendarReleases } from "@/lib/release-calendar";
import { pageMeta } from "@/lib/seo";
import { readSteoSnapshot } from "@/lib/steo";

export const revalidate = 7200;

export const metadata: Metadata = pageMeta(
  "Oil market EIA and CFTC release calendar",
  "Upcoming EIA Weekly Petroleum Status Report, CFTC COT and Baker Hughes rig-count times. STEO is monthly. Delayed public schedules.",
  "/calendar",
);

export default function CalendarPage() {
  const releases = calendarReleases(new Date());
  const steo = readSteoSnapshot();
  return (
    <>
      <PageHeader
        eyebrow="Schedules"
        title="Release calendar"
        intro="Check the next publication time in London and New York. Open a chart to see the latest published figures or follow the source to verify the schedule."
      />
      <div className="container-site space-y-10 py-10">
        <section aria-labelledby="upcoming-h">
          <h2 id="upcoming-h" className="h2">
            Next five weeks
          </h2>
          <p className="mt-2 flex flex-wrap gap-x-4 gap-y-2 text-sm">
            <a href="/calendar.ics" className="font-semibold text-gold-400 hover:text-gold-300" download>
              Download calendar (.ics)
            </a>
            <a href="webcal://www.thecrudeoracle.com/calendar.ics" className="font-semibold text-gold-400 hover:text-gold-300">
              Subscribe (webcal)
            </a>
          </p>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-secondary">
            The US Energy Information Administration (EIA) reports stocks and flows. The Commodity Futures Trading
            Commission (CFTC) reports trader positions. Baker Hughes publishes rig counts on its own site.
          </p>
          <details className="mt-2 max-w-3xl text-sm leading-relaxed text-ink-secondary">
            <summary className="cursor-pointer py-2 font-semibold text-brass">Reporting days and holiday changes</summary>
            <p>
              The Weekly Petroleum Status Report is Wednesday 10:30 a.m. US Eastern, or Thursday when a US federal holiday
              falls on the Monday or the Wednesday of that week. From mid-December 2026 the CFTC Commitments of Traders
              report is Wednesday and Friday at 3:30 p.m. US Eastern: the Wednesday report is the previous Monday, and
              the Friday report is the previous Wednesday. CFTC&apos;s published schedule moves some reports for a
              federal holiday. The Baker Hughes rig count is usually Friday 1:00 p.m. US Eastern (noon Central), and on
              the earlier day Baker Hughes has posted for a holiday week. Where Baker Hughes has not posted that day, the
              row says it may shift. Rig counts are a link only. This site does not republish them.
            </p>
          </details>
          <ol className="mt-5 divide-y divide-border-hairline border-y border-border-strong">
            {releases.map((release) => (
              <li key={`${release.id}-${release.at}`} className="grid gap-x-6 py-4 md:grid-cols-[minmax(0,1fr)_auto] md:items-center xl:grid-cols-[minmax(0,1fr)_16rem_17rem]">
                <div className="min-w-0">
                  <h3 className="font-semibold text-ink-primary">{release.title}</h3>
                  <p className="mt-1 max-w-xl text-xs leading-relaxed text-ink-secondary">{release.detail}</p>
                </div>
                <div className="num mt-3 text-sm md:mt-0">
                  <p className="text-brass">{release.whenUk}</p>
                  {release.whenEt !== release.whenUk && <p className="text-xs text-ink-secondary">{release.whenEt}</p>}
                </div>
                <ReleaseLinks id={release.id} href={release.href} />
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="steo-h" className="card max-w-3xl">
          <h2 id="steo-h" className="text-base font-semibold text-white">
            EIA Short-Term Energy Outlook
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-steel-400">
            STEO is published once a month. This page does not assign it a clock time, because EIA sets that date on
            its own calendar and a guessed Tuesday would be a figure this site does not have.
            {steo ? (
              <>
                {" "}
                The snapshot on this site is the STEO released {steo.releaseDate}
                {steo.nextReleaseDate ? `, and EIA lists the next release as ${steo.nextReleaseDate}` : ""}.
              </>
            ) : null}{" "}
            The world balance on{" "}
            <Link href="/tools/balance-engine" className="text-gold-400 underline hover:text-gold-300">
              the balance page
            </Link>{" "}
            moves when that outlook is read.
          </p>
          <p className="mt-3 text-sm">
            <a
              href="https://www.eia.gov/outlooks/steo/"
              className="font-semibold text-gold-400 hover:text-gold-300"
              target="_blank"
              rel="noopener noreferrer"
            >
              EIA Short-Term Energy Outlook ↗
            </a>
            <Link href="/desk-bot?cmd=%2Fbalance-global" rel="nofollow" prefetch={false} className="ml-4 inline-flex min-h-11 items-center text-brass">
              Desk Bot balance
            </Link>
          </p>
        </section>

        <p className="max-w-3xl text-sm text-steel-400">
          Weekly stocks, once published, are on the{" "}
          <Link href="/eia-weekly" className="font-semibold text-gold-400 hover:text-gold-300">
            EIA weekly page
          </Link>
          . Positioning is on the{" "}
          <Link href="/tools/positioning" className="font-semibold text-gold-400 hover:text-gold-300">
            positioning page
          </Link>
          .
        </p>

        <p className="text-sm font-medium text-steel-200">Not financial advice.</p>
        <DisclaimerBlock />
      </div>
    </>
  );
}
