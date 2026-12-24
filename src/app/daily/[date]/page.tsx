import type { Metadata } from "next";
import { notFound } from "next/navigation";
import DailyNoteView, { DailyNoteUnavailable } from "@/components/DailyNoteView";
import { loadDailyNote } from "@/lib/daily-feed";
import { formatLongDate, isNoteDate } from "@/lib/daily-note";
import { dailyArchiveDescription } from "@/lib/meta-copy";
import { upcomingReleases } from "@/lib/release-calendar";
import { pageMeta } from "@/lib/seo";

export const revalidate = 7200;
export const dynamicParams = true;

export function generateStaticParams(): { date: string }[] {
  return [];
}

async function routeDate(params: { date: string } | Promise<{ date: string }>): Promise<string> {
  const resolved = await Promise.resolve(params);
  return resolved.date;
}

export async function generateMetadata({
  params,
}: {
  params: { date: string } | Promise<{ date: string }>;
}): Promise<Metadata> {
  const date = await routeDate(params);
  const path = isNoteDate(date) ? `/daily/${date}` : "/daily";
  const title = isNoteDate(date) ? `Daily morning note, ${formatLongDate(date)}` : "Daily morning note";
  if (!isNoteDate(date)) {
    return pageMeta(title, dailyArchiveDescription(date, null), path, { dynamicImage: true, noIndex: true });
  }
  const result = await loadDailyNote(date);
  const note = result.status === "ready" ? result.note : null;
  return pageMeta(title, dailyArchiveDescription(date, note), path, {
    dynamicImage: true,
    noIndex: result.status !== "ready",
  });
}

export default async function DailyArchivePage({ params }: { params: { date: string } }) {
  if (!isNoteDate(params.date)) notFound();
  const result = await loadDailyNote(params.date);
  if (result.status === "unavailable") return <DailyNoteUnavailable date={params.date} feedDown />;
  if (result.status === "missing") return <DailyNoteUnavailable date={params.date} latestDate={result.latestDate} />;
  return (
    <DailyNoteView
      note={result.note}
      fetchedAt={result.fetchedAt}
      fallback={result.fallback}
      archiveDates={result.archiveDates}
      releases={upcomingReleases(new Date(`${result.note.date}T12:00:00Z`))}
      canonicalPath={`/daily/${result.note.date}`}
      releasesLabel="Releases from this trade date"
    />
  );
}
