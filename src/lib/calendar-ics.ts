import { calendarReleases, type ReleaseEvent } from "@/lib/release-calendar";
import { SITE } from "@/lib/site";

const HORIZON_DAYS = 90;

function icsText(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/\n/g, "\\n").replace(/,/g, "\\,").replace(/;/g, "\\;");
}

function icsStamp(iso: string): string {
  return new Date(iso).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function eventBlock(event: ReleaseEvent, stamp: string): string {
  const start = icsStamp(event.at);
  const end = icsStamp(new Date(new Date(event.at).getTime() + 30 * 60_000).toISOString());
  const uid = `${event.id}-${event.at}@thecrudeoracle.com`;
  const description = `${event.detail} Times follow the publisher clock, including holiday shifts. Delayed public schedule. Not financial advice.`;
  return [
    "BEGIN:VEVENT",
    `UID:${uid}`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${start}`,
    `DTEND:${end}`,
    `SUMMARY:${icsText(event.title)}`,
    `DESCRIPTION:${icsText(description)}`,
    `URL:${event.href}`,
    "END:VEVENT",
  ].join("\r\n");
}

/** iCalendar of the same EIA, CFTC and Baker Hughes rows as /calendar. */
export function renderReleaseCalendarIcs(now: Date = new Date(), horizonDays = HORIZON_DAYS): string {
  const stamp = icsStamp(now.toISOString());
  const events = calendarReleases(now, horizonDays).map((event) => eventBlock(event, stamp));
  return [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//The Crude Oracle//Release Calendar//EN",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    `X-WR-CALNAME:${icsText(`${SITE.name} release calendar`)}`,
    `X-WR-CALDESC:${icsText("EIA WPSR, CFTC COT and Baker Hughes release times. Delayed public schedules. Not financial advice.")}`,
    ...events,
    "END:VCALENDAR",
    "",
  ].join("\r\n");
}
