import { createClient } from "@/lib/supabase/server";
import type { ClubRole, CreateEventInput, EventDTO, EventVisibility, RecurrenceRule, UpdateEventInput } from "@/lib/types";
import { createEventSchema, updateEventSchema } from "@/lib/validations";

const EVENT_COLUMNS =
  "id,club_id,course_id,name,description,start_date,end_date,recurrence,visibility,capacity,fee,currency,location,required_roles,created_at,updated_at";
const DEFAULT_MAX_INSTANCES = 200;

type EventRow = {
  id: string;
  club_id: string;
  course_id: string | null;
  name: string;
  description: string | null;
  start_date: string;
  end_date: string | null;
  recurrence: unknown;
  visibility: EventVisibility;
  capacity: number | null;
  fee: number;
  currency: string;
  location: string | null;
  required_roles: unknown;
  created_at: string;
  updated_at: string;
};

type MembershipRow = {
  role: ClubRole;
  team_id: string | null;
};

type EventRecurrenceMeta = RecurrenceRule & {
  count?: number;
  parentEventId?: string;
  seriesId?: string;
  instanceIndex?: number;
  teamId?: string;
  cancelledAt?: string;
};

export type EventInputWithTeam = CreateEventInput & { teamId?: string };
export type EventUpdateInputWithTeam = UpdateEventInput & { teamId?: string | null };

export type ListEventsParams = {
  page?: number;
  pageSize?: number;
  courseId?: string;
  start?: string;
  end?: string;
  visibility?: EventVisibility;
  viewerUserId?: string;
};

export type EventListResult = {
  data: EventDTO[];
  meta: { page: number; pageSize: number; total: number; totalPages: number };
};

export type UpdateEventOptions = {
  scope?: "single" | "series";
};

export type DeleteEventOptions = {
  scope?: "single" | "series";
};

export class EventServiceError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "EventServiceError";
  }
}

function assertNoDatabaseError(error: { message?: string } | null, fallbackMessage: string): void {
  if (error) throw new EventServiceError(error.message ?? fallbackMessage, "DATABASE_ERROR", 500);
}

function isMissingRowError(error: { code?: string } | null): boolean {
  return error?.code === "PGRST116";
}

function isObject(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function toRecurrence(value: unknown): RecurrenceRule | null {
  if (!isObject(value) || typeof value.pattern !== "string") return null;
  return value as unknown as RecurrenceRule;
}

function toRequiredRoles(value: unknown): ClubRole[] | null {
  return Array.isArray(value) ? (value as ClubRole[]) : null;
}

function toEventDTO(row: EventRow): EventDTO {
  return {
    id: row.id,
    clubId: row.club_id,
    courseId: row.course_id,
    name: row.name,
    description: row.description,
    startDate: row.start_date,
    endDate: row.end_date,
    recurrence: toRecurrence(row.recurrence),
    visibility: row.visibility,
    capacity: row.capacity,
    fee: row.fee,
    currency: row.currency,
    location: row.location,
    requiredRoles: toRequiredRoles(row.required_roles),
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function recurrenceMeta(rowOrDto: EventRow | EventDTO): EventRecurrenceMeta | null {
  const recurrence = "start_date" in rowOrDto ? rowOrDto.recurrence : rowOrDto.recurrence;
  return isObject(recurrence) ? (recurrence as unknown as EventRecurrenceMeta) : null;
}

function addInterval(date: Date, pattern: RecurrenceRule["pattern"]): Date {
  const next = new Date(date);
  if (pattern === "daily") next.setUTCDate(next.getUTCDate() + 1);
  if (pattern === "weekly") next.setUTCDate(next.getUTCDate() + 7);
  if (pattern === "biweekly") next.setUTCDate(next.getUTCDate() + 14);
  if (pattern === "monthly") next.setUTCMonth(next.getUTCMonth() + 1);
  return next;
}

function assertValidDateRange(startDate: string, endDate?: string | null): void {
  const start = Date.parse(startDate);
  if (Number.isNaN(start)) throw new EventServiceError("startDate must be a valid date", "VALIDATION_ERROR", 400);
  if (endDate !== undefined && endDate !== null) {
    const end = Date.parse(endDate);
    if (Number.isNaN(end)) throw new EventServiceError("endDate must be a valid date", "VALIDATION_ERROR", 400);
    if (end < start) throw new EventServiceError("endDate must be after startDate", "VALIDATION_ERROR", 400);
  }
}

function buildRecurrence(parsed: CreateEventInput | UpdateEventInput, teamId?: string | null): EventRecurrenceMeta | null {
  const recurrence = parsed.recurrence ?? null;
  if (!recurrence || recurrence.pattern === "none") {
    return teamId ? { pattern: "none", teamId } : null;
  }
  return { ...recurrence, teamId: teamId ?? undefined };
}

function generateInstanceStarts(startDate: string, recurrence: EventRecurrenceMeta | null): string[] {
  if (!recurrence || recurrence.pattern === "none") return [new Date(startDate).toISOString()];
  const count = Math.min(Math.max(1, recurrence.count ?? DEFAULT_MAX_INSTANCES), DEFAULT_MAX_INSTANCES);
  const until = recurrence.until ? Date.parse(recurrence.until) : undefined;
  const starts: string[] = [];
  let current = new Date(startDate);

  while (starts.length < count) {
    if (until !== undefined && current.getTime() > until) break;
    starts.push(current.toISOString());
    current = addInterval(current, recurrence.pattern);
  }

  return starts.length > 0 ? starts : [new Date(startDate).toISOString()];
}

function shiftEndDate(start: string, originalStart: string, originalEnd?: string | null): string | null {
  if (!originalEnd) return null;
  return new Date(new Date(start).getTime() + (new Date(originalEnd).getTime() - new Date(originalStart).getTime())).toISOString();
}

async function assertCourseBelongsToClub(clubId: string, courseId: string | undefined | null): Promise<void> {
  if (!courseId) return;
  const supabase = await createClient();
  const { data, error } = await supabase.from("courses").select("id").eq("club_id", clubId).eq("id", courseId).maybeSingle();
  assertNoDatabaseError(error, "Unable to validate course");
  if (!data) throw new EventServiceError("Course must belong to this club", "INVALID_COURSE", 400);
}

async function getMembership(clubId: string, userId?: string): Promise<MembershipRow | null> {
  if (!userId) return null;
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("club_memberships")
    .select("role,team_id")
    .eq("club_id", clubId)
    .eq("user_id", userId)
    .maybeSingle();
  assertNoDatabaseError(error, "Unable to validate club membership");
  return data as MembershipRow | null;
}

function canViewEvent(event: EventDTO, membership: MembershipRow | null): boolean {
  if (event.visibility === "public") return true;
  if (!membership) return false;
  if (event.requiredRoles?.length && !event.requiredRoles.includes(membership.role)) return false;
  if (event.visibility === "team-only") {
    const teamId = (event.recurrence as EventRecurrenceMeta | null)?.teamId;
    return Boolean(teamId && membership.team_id === teamId);
  }
  return true;
}

function basePayload(clubId: string, parsed: CreateEventInput | UpdateEventInput, recurrence: EventRecurrenceMeta | null) {
  const payload: Record<string, unknown> = {};
  if ("name" in parsed && parsed.name !== undefined) payload.name = parsed.name;
  if ("courseId" in parsed && parsed.courseId !== undefined) payload.course_id = parsed.courseId;
  if ("description" in parsed && parsed.description !== undefined) payload.description = parsed.description;
  if ("startDate" in parsed && parsed.startDate !== undefined) payload.start_date = parsed.startDate;
  if ("endDate" in parsed && parsed.endDate !== undefined) payload.end_date = parsed.endDate;
  if ("visibility" in parsed && parsed.visibility !== undefined) payload.visibility = parsed.visibility;
  if ("capacity" in parsed && parsed.capacity !== undefined) payload.capacity = parsed.capacity;
  if ("fee" in parsed && parsed.fee !== undefined) payload.fee = parsed.fee;
  if ("currency" in parsed && parsed.currency !== undefined) payload.currency = parsed.currency;
  if ("location" in parsed && parsed.location !== undefined) payload.location = parsed.location;
  if ("requiredRoles" in parsed && parsed.requiredRoles !== undefined) payload.required_roles = parsed.requiredRoles;
  payload.recurrence = recurrence;
  if ("name" in parsed && parsed.name !== undefined) payload.club_id = clubId;
  return payload;
}

export async function createEvent(clubId: string, input: EventInputWithTeam): Promise<EventDTO[]> {
  const parsed = createEventSchema.parse(input);
  const teamId = input.teamId;
  assertValidDateRange(parsed.startDate, parsed.endDate);
  await assertCourseBelongsToClub(clubId, parsed.courseId);

  if (parsed.visibility === "team-only" && !teamId) {
    throw new EventServiceError("teamId is required for team-only events", "VALIDATION_ERROR", 400);
  }

  const recurrence = buildRecurrence(parsed, teamId);
  const starts = generateInstanceStarts(parsed.startDate, recurrence);
  const supabase = await createClient();
  const parentPayload = {
    ...basePayload(clubId, parsed, recurrence),
    start_date: starts[0],
    end_date: shiftEndDate(starts[0], parsed.startDate, parsed.endDate),
  };
  const { data: parent, error: parentError } = await supabase.from("events").insert(parentPayload).select(EVENT_COLUMNS).single();
  assertNoDatabaseError(parentError, "Unable to create event");

  const parentRow = parent as EventRow;
  if (starts.length > 1) {
    const childRows = starts.slice(1).map((start, index) => ({
      ...parentPayload,
      start_date: start,
      end_date: shiftEndDate(start, parsed.startDate, parsed.endDate),
      recurrence: { pattern: "none", parentEventId: parentRow.id, seriesId: parentRow.id, instanceIndex: index + 1, teamId } satisfies EventRecurrenceMeta,
    }));
    const { error } = await supabase.from("events").insert(childRows);
    assertNoDatabaseError(error, "Unable to create recurring event instances");
    await supabase.from("events").update({ recurrence: { ...recurrence, seriesId: parentRow.id } }).eq("id", parentRow.id);
  }

  const { data, error } = await supabase
    .from("events")
    .select(EVENT_COLUMNS)
    .eq("club_id", clubId)
    .or(`id.eq.${parentRow.id},recurrence->>parentEventId.eq.${parentRow.id}`)
    .order("start_date", { ascending: true });
  assertNoDatabaseError(error, "Unable to load created events");
  return ((data ?? []) as EventRow[]).map(toEventDTO);
}

export async function getEvent(clubId: string, eventId: string, viewerUserId?: string): Promise<EventDTO | null> {
  const event = await getRawEvent(clubId, eventId);
  if (!event) return null;
  return canViewEvent(event, await getMembership(clubId, viewerUserId)) ? event : null;
}

async function getRawEvent(clubId: string, eventId: string): Promise<EventDTO | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.from("events").select(EVENT_COLUMNS).eq("club_id", clubId).eq("id", eventId).maybeSingle();
  assertNoDatabaseError(error, "Unable to load event");
  return data ? toEventDTO(data as EventRow) : null;
}

export async function listEvents(clubId: string, params: ListEventsParams = {}): Promise<EventListResult> {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));
  const supabase = await createClient();
  let query = supabase.from("events").select(EVENT_COLUMNS).eq("club_id", clubId).order("start_date", { ascending: true });
  if (params.courseId) query = query.eq("course_id", params.courseId);
  if (params.visibility) query = query.eq("visibility", params.visibility);
  if (params.start) query = query.gte("start_date", params.start);
  if (params.end) query = query.lte("start_date", params.end);

  const { data, error } = await query;
  assertNoDatabaseError(error, "Unable to list events");
  const membership = await getMembership(clubId, params.viewerUserId);
  const visible = ((data ?? []) as EventRow[]).map(toEventDTO).filter((event) => {
    const meta = event.recurrence as EventRecurrenceMeta | null;
    return !meta?.cancelledAt && canViewEvent(event, membership);
  });
  const from = (page - 1) * pageSize;
  const pageData = visible.slice(from, from + pageSize);
  return { data: pageData, meta: { page, pageSize, total: visible.length, totalPages: Math.ceil(visible.length / pageSize) } };
}

export async function getCalendarEvents(clubId: string, start: string, end: string, viewerUserId?: string): Promise<EventDTO[]> {
  return (await listEvents(clubId, { start, end, page: 1, pageSize: 100, viewerUserId })).data;
}

async function resolveSeriesRoot(clubId: string, eventId: string): Promise<EventDTO> {
  const event = await getRawEvent(clubId, eventId);
  if (!event) throw new EventServiceError("Event not found", "NOT_FOUND", 404);
  const meta = recurrenceMeta(event);
  if (!meta?.parentEventId) return event;
  const parent = await getRawEvent(clubId, meta.parentEventId);
  if (!parent) throw new EventServiceError("Event series not found", "NOT_FOUND", 404);
  return parent;
}

export async function updateEvent(
  clubId: string,
  eventId: string,
  input: EventUpdateInputWithTeam,
  options: UpdateEventOptions = {},
): Promise<EventDTO[]> {
  const parsed = updateEventSchema.parse(input);
  await assertCourseBelongsToClub(clubId, parsed.courseId);
  const existing = await resolveSeriesRoot(clubId, eventId);
  const teamId = input.teamId === undefined ? (existing.recurrence as EventRecurrenceMeta | null)?.teamId : input.teamId;
  const startDate = parsed.startDate ?? existing.startDate;
  const endDate = parsed.endDate !== undefined ? parsed.endDate : existing.endDate;
  assertValidDateRange(startDate, endDate);

  const recurrence = parsed.recurrence === undefined ? (existing.recurrence as EventRecurrenceMeta | null) : buildRecurrence(parsed, teamId);
  const payload = basePayload(clubId, parsed, recurrence);
  if (Object.keys(payload).length === 1 && payload.recurrence === recurrence) payload.recurrence = recurrence;

  const supabase = await createClient();
  if (options.scope !== "series") {
    const { data, error } = await supabase.from("events").update(payload).eq("club_id", clubId).eq("id", eventId).select(EVENT_COLUMNS).single();
    if (isMissingRowError(error)) throw new EventServiceError("Event not found", "NOT_FOUND", 404);
    assertNoDatabaseError(error, "Unable to update event");
    return [toEventDTO(data as EventRow)];
  }

  const { error: parentError } = await supabase.from("events").update(payload).eq("club_id", clubId).eq("id", existing.id);
  assertNoDatabaseError(parentError, "Unable to update event series");
  const { error: childError } = await supabase
    .from("events")
    .update(payload)
    .eq("club_id", clubId)
    .eq("recurrence->>parentEventId", existing.id)
    .gte("start_date", new Date().toISOString());
  assertNoDatabaseError(childError, "Unable to update future event instances");

  const { data, error } = await supabase
    .from("events")
    .select(EVENT_COLUMNS)
    .eq("club_id", clubId)
    .or(`id.eq.${existing.id},recurrence->>parentEventId.eq.${existing.id}`)
    .order("start_date", { ascending: true });
  assertNoDatabaseError(error, "Unable to load updated series");
  return ((data ?? []) as EventRow[]).map(toEventDTO);
}

export async function deleteEvent(clubId: string, eventId: string, options: DeleteEventOptions = {}): Promise<void> {
  const existing = await resolveSeriesRoot(clubId, eventId);
  const supabase = await createClient();
  const cancelledAt = new Date().toISOString();
  if (options.scope === "series") {
    const parentRecurrence = { ...((existing.recurrence as EventRecurrenceMeta | null) ?? { pattern: "none" }), cancelledAt };
    assertNoDatabaseError((await supabase.from("events").update({ recurrence: parentRecurrence }).eq("club_id", clubId).eq("id", existing.id)).error, "Unable to delete event series");
    assertNoDatabaseError(
      (await supabase
        .from("events")
        .update({ recurrence: { pattern: "none", parentEventId: existing.id, seriesId: existing.id, cancelledAt } })
        .eq("club_id", clubId)
        .eq("recurrence->>parentEventId", existing.id)).error,
      "Unable to delete event series instances",
    );
    return;
  }
  const event = await getRawEvent(clubId, eventId);
  if (!event) throw new EventServiceError("Event not found", "NOT_FOUND", 404);
  const { error } = await supabase
    .from("events")
    .update({ recurrence: { ...((event.recurrence as EventRecurrenceMeta | null) ?? { pattern: "none" }), cancelledAt } })
    .eq("club_id", clubId)
    .eq("id", eventId);
  assertNoDatabaseError(error, "Unable to delete event");
}
