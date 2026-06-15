import ical, { ICalCalendarMethod } from "ical-generator";

import { getClub, ClubServiceError } from "@/features/clubs/service";
import { createClient } from "@/lib/supabase/server";
import type { RecurrencePattern, RecurrenceRule } from "@/lib/types";

type CalendarEventRow = {
  id: string;
  club_id: string;
  name: string;
  description: string | null;
  start_date: string;
  end_date: string | null;
  recurrence: unknown;
  location: string | null;
  updated_at: string;
};

type RecurrenceMeta = RecurrenceRule & {
  count?: number;
  parentEventId?: string;
  seriesId?: string;
  instanceIndex?: number;
  cancelledAt?: string;
};

const EVENT_COLUMNS = "id,club_id,name,description,start_date,end_date,recurrence,location,updated_at";
const FEED_WINDOW_MONTHS = 12;
const DEFAULT_INSTANCE_DURATION_MS = 60 * 60 * 1000;

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toRecurrence(value: unknown): RecurrenceMeta | null {
  if (!isObject(value) || typeof value.pattern !== "string") return null;
  return value as unknown as RecurrenceMeta;
}

function recurrenceFrequency(pattern: RecurrencePattern): string | null {
  if (pattern === "daily") return "DAILY";
  if (pattern === "weekly" || pattern === "biweekly") return "WEEKLY";
  if (pattern === "monthly") return "MONTHLY";
  return null;
}

function weekdayToken(value: string): string | null {
  const normalized = value.trim().toLowerCase();
  if (normalized === "mon" || normalized === "monday") return "MO";
  if (normalized === "tue" || normalized === "tuesday") return "TU";
  if (normalized === "wed" || normalized === "wednesday") return "WE";
  if (normalized === "thu" || normalized === "thursday") return "TH";
  if (normalized === "fri" || normalized === "friday") return "FR";
  if (normalized === "sat" || normalized === "saturday") return "SA";
  if (normalized === "sun" || normalized === "sunday") return "SU";
  return null;
}

function formatUntil(value: Date): string {
  return value.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
}

function buildRepeatRule(recurrence: RecurrenceMeta, windowEnd: Date, startDate: Date): string | undefined {
  const freq = recurrenceFrequency(recurrence.pattern);
  if (!freq) return undefined;

  const parts = [`FREQ=${freq}`];
  const interval = recurrence.interval ?? (recurrence.pattern === "biweekly" ? 2 : 1);
  if (interval > 1) parts.push(`INTERVAL=${interval}`);

  if (recurrence.count && recurrence.count > 0) {
    parts.push(`COUNT=${recurrence.count}`);
  } else if (recurrence.until) {
    const until = new Date(recurrence.until);
    if (!Number.isNaN(until.getTime())) parts.push(`UNTIL=${formatUntil(until)}`);
  } else {
    parts.push(`UNTIL=${formatUntil(windowEnd)}`);
  }

  if ((recurrence.pattern === "weekly" || recurrence.pattern === "biweekly") && Array.isArray(recurrence.daysOfWeek) && recurrence.daysOfWeek.length > 0) {
    const days = recurrence.daysOfWeek.map(weekdayToken).filter((day): day is string => Boolean(day));
    if (days.length > 0) parts.push(`BYDAY=${days.join(",")}`);
  }

  if ((recurrence.pattern === "weekly" || recurrence.pattern === "biweekly") && (!recurrence.daysOfWeek || recurrence.daysOfWeek.length === 0)) {
    const weekday = ["SU", "MO", "TU", "WE", "TH", "FR", "SA"][startDate.getUTCDay()];
    parts.push(`BYDAY=${weekday}`);
  }

  return parts.join(";");
}

function buildEventDescription(event: CalendarEventRow): string | undefined {
  if (!event.description) return undefined;
  return event.description;
}

function toDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function eventIsCancelled(recurrence: RecurrenceMeta | null): boolean {
  return Boolean(recurrence?.cancelledAt);
}

function eventIsSeriesRoot(recurrence: RecurrenceMeta | null): boolean {
  return Boolean(recurrence && recurrence.pattern !== "none" && !recurrence.parentEventId);
}

async function loadFeedEvents(clubId: string, start: Date, end: Date): Promise<CalendarEventRow[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("events")
    .select(EVENT_COLUMNS)
    .eq("club_id", clubId)
    .gte("start_date", start.toISOString())
    .lte("start_date", end.toISOString())
    .order("start_date", { ascending: true });

  if (error) {
    throw new Error(error.message || "Unable to load calendar events");
  }

  return (data ?? []) as CalendarEventRow[];
}

function eventUid(event: CalendarEventRow, clubSubdomain: string): string {
  return `${event.id}@${clubSubdomain}`;
}

function addEventToCalendar(calendar: ReturnType<typeof ical>, event: CalendarEventRow, clubSubdomain: string, windowEnd: Date): void {
  const recurrence = toRecurrence(event.recurrence);
  if (eventIsCancelled(recurrence)) return;

  const start = new Date(event.start_date);
  if (Number.isNaN(start.getTime())) return;

  const end = toDate(event.end_date) ?? new Date(start.getTime() + DEFAULT_INSTANCE_DURATION_MS);
  const payload: Parameters<typeof calendar.createEvent>[0] = {
    id: eventUid(event, clubSubdomain),
    start,
    end,
    summary: event.name,
    description: buildEventDescription(event),
    location: event.location ?? undefined,
    created: toDate(event.updated_at) ?? undefined,
    lastModified: toDate(event.updated_at) ?? undefined,
  };

  if (eventIsSeriesRoot(recurrence)) {
    const repeating = buildRepeatRule(recurrence!, windowEnd, start);
    if (repeating) payload.repeating = repeating;
  }

  calendar.createEvent(payload);
}

export async function generateICalFeed(clubId: string): Promise<Response> {
  const club = await getClub(clubId);
  if (!club) {
    throw new ClubServiceError("Club not found", "NOT_FOUND", 404);
  }

  const start = new Date();
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + FEED_WINDOW_MONTHS);

  const events = await loadFeedEvents(clubId, start, end);
  const calendar = ical({
    name: club.name,
    description: `${club.name} calendar feed`,
    prodId: {
      company: "sports-club-platform",
      product: "calendar-feed",
      language: "EN",
    },
    method: ICalCalendarMethod.PUBLISH,
    timezone: "UTC",
  });

  const rootsInWindow = new Set(
    events
      .filter((event) => {
        const recurrence = toRecurrence(event.recurrence);
        return Boolean(recurrence && recurrence.pattern !== "none" && !recurrence.parentEventId && !eventIsCancelled(recurrence));
      })
      .map((event) => event.id),
  );

  for (const event of events) {
    const recurrence = toRecurrence(event.recurrence);
    if (eventIsCancelled(recurrence)) continue;

    if (recurrence?.parentEventId && rootsInWindow.has(recurrence.parentEventId)) {
      continue;
    }

    addEventToCalendar(calendar, event, club.subdomain, end);
  }

  return new Response(calendar.toString(), {
    headers: {
      "Content-Type": "text/calendar; charset=utf-8",
      "Cache-Control": "public, max-age=0, s-maxage=3600, stale-while-revalidate=86400",
      "Content-Disposition": `inline; filename=club-${club.subdomain}.ics`,
    },
  });
}
