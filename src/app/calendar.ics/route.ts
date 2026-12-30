import { renderReleaseCalendarIcs } from "@/lib/calendar-ics";

/** Same window as /calendar. Holiday shifts come from calendarReleases. */
export const revalidate = 7200;

export async function GET() {
  const body = renderReleaseCalendarIcs(new Date());
  return new Response(body, {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Content-Disposition": 'attachment; filename="the-crude-oracle-releases.ics"',
      "Cache-Control": "public, max-age=0, s-maxage=7200, stale-while-revalidate=86400",
    },
  });
}
