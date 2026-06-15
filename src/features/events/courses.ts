import { createClient } from "@/lib/supabase/server";
import type { CourseDTO, CreateCourseInput, JsonArray, JsonValue, UpdateCourseInput } from "@/lib/types";
import { createCourseSchema, updateCourseSchema } from "@/lib/validations";

const COURSE_COLUMNS =
  "id,club_id,name,description,capacity,fee,currency,schedule,instructor_id,custom_questions,is_active,created_at,updated_at";
const DAYS = new Set(["mon", "tue", "wed", "thu", "fri", "sat", "sun"]);
const TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;
const ACTIVE_REGISTRATION_WARNING = "Course has active registrations; updates are currently warning-only until registration enforcement lands.";

type CourseRow = {
  id: string;
  club_id: string;
  name: string;
  description: string | null;
  capacity: number | null;
  fee: number;
  currency: string;
  schedule: unknown;
  instructor_id: string | null;
  custom_questions: unknown;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

export type ListCoursesParams = {
  page?: number;
  pageSize?: number;
  isActive?: boolean;
};

export type CourseListResult = {
  data: CourseDTO[];
  meta: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
};

export type CourseUpdateResult = {
  course: CourseDTO;
  warnings: string[];
};

export type CourseDeleteResult = {
  warnings: string[];
};

export class CourseServiceError extends Error {
  constructor(
    message: string,
    public readonly code: string,
    public readonly statusCode: number,
  ) {
    super(message);
    this.name = "CourseServiceError";
  }
}

function isMissingRowError(error: { code?: string } | null): boolean {
  return error?.code === "PGRST116";
}

function assertNoDatabaseError(error: { message?: string } | null, fallbackMessage: string): void {
  if (error) {
    throw new CourseServiceError(error.message ?? fallbackMessage, "DATABASE_ERROR", 500);
  }
}

function isJsonArray(value: unknown): value is JsonArray {
  return Array.isArray(value);
}

function toCourseDTO(row: CourseRow): CourseDTO {
  return {
    id: row.id,
    clubId: row.club_id,
    name: row.name,
    description: row.description,
    capacity: row.capacity,
    fee: row.fee,
    currency: row.currency,
    schedule: (row.schedule ?? null) as JsonValue | null,
    instructorId: row.instructor_id,
    customQuestions: isJsonArray(row.custom_questions) ? row.custom_questions : [],
    isActive: row.is_active,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

function parseTime(value: string): number {
  const [hours, minutes] = value.split(":").map(Number);
  return hours * 60 + minutes;
}

function validateSchedule(schedule: JsonValue | undefined): void {
  if (schedule === undefined || schedule === null) return;

  if (typeof schedule !== "object" || Array.isArray(schedule)) {
    throw new CourseServiceError("Schedule must be an object with day, startTime, and endTime", "INVALID_SCHEDULE", 400);
  }

  const { day, startTime, endTime } = schedule;
  if (typeof day !== "string" || !DAYS.has(day.toLowerCase())) {
    throw new CourseServiceError("Schedule day must be one of mon, tue, wed, thu, fri, sat, sun", "INVALID_SCHEDULE", 400);
  }

  if (typeof startTime !== "string" || !TIME_PATTERN.test(startTime)) {
    throw new CourseServiceError("Schedule startTime must use HH:MM 24-hour format", "INVALID_SCHEDULE", 400);
  }

  if (typeof endTime !== "string" || !TIME_PATTERN.test(endTime)) {
    throw new CourseServiceError("Schedule endTime must use HH:MM 24-hour format", "INVALID_SCHEDULE", 400);
  }

  if (parseTime(startTime) >= parseTime(endTime)) {
    throw new CourseServiceError("Schedule endTime must be after startTime", "INVALID_SCHEDULE", 400);
  }
}

async function assertInstructorIsClubMember(clubId: string, instructorId: string | undefined): Promise<void> {
  if (!instructorId) return;

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("club_memberships")
    .select("id")
    .eq("club_id", clubId)
    .eq("user_id", instructorId)
    .maybeSingle();

  assertNoDatabaseError(error, "Unable to validate instructor membership");

  if (!data) {
    throw new CourseServiceError("Instructor must be a member of this club", "INVALID_INSTRUCTOR", 400);
  }
}

async function hasActiveRegistrations(courseId: string): Promise<boolean> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("registrations")
    .select("id, events!inner(id)")
    .eq("events.course_id", courseId)
    .in("status", ["registered", "waitlisted", "attended"])
    .limit(1)
    .maybeSingle();

  assertNoDatabaseError(error, "Unable to check active registrations");
  return Boolean(data);
}

async function getRegistrationWarnings(courseId: string): Promise<string[]> {
  return (await hasActiveRegistrations(courseId)) ? [ACTIVE_REGISTRATION_WARNING] : [];
}

export async function createCourse(clubId: string, input: CreateCourseInput): Promise<CourseDTO> {
  const parsed = createCourseSchema.parse(input);
  validateSchedule(parsed.schedule);
  await assertInstructorIsClubMember(clubId, parsed.instructorId);

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("courses")
    .insert({
      club_id: clubId,
      name: parsed.name,
      description: parsed.description ?? null,
      capacity: parsed.capacity ?? null,
      fee: parsed.fee ?? 0,
      schedule: parsed.schedule ?? null,
      instructor_id: parsed.instructorId ?? null,
      custom_questions: parsed.customQuestions ?? [],
    })
    .select(COURSE_COLUMNS)
    .single();

  assertNoDatabaseError(error, "Unable to create course");
  return toCourseDTO(data as CourseRow);
}

export async function getCourse(clubId: string, courseId: string): Promise<CourseDTO | null> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("courses")
    .select(COURSE_COLUMNS)
    .eq("club_id", clubId)
    .eq("id", courseId)
    .maybeSingle();

  assertNoDatabaseError(error, "Unable to load course");
  return data ? toCourseDTO(data as CourseRow) : null;
}

export async function listCourses(clubId: string, params: ListCoursesParams = {}): Promise<CourseListResult> {
  const page = Math.max(1, params.page ?? 1);
  const pageSize = Math.min(100, Math.max(1, params.pageSize ?? 20));
  const from = (page - 1) * pageSize;
  const to = from + pageSize - 1;
  const supabase = await createClient();

  let query = supabase
    .from("courses")
    .select(COURSE_COLUMNS)
    .eq("club_id", clubId)
    .order("created_at", { ascending: false })
    .range(from, to);

  if (params.isActive !== undefined) {
    query = query.eq("is_active", params.isActive);
  }

  const { data, error, count } = await query;
  assertNoDatabaseError(error, "Unable to list courses");

  const total = count ?? 0;
  return {
    data: ((data ?? []) as CourseRow[]).map(toCourseDTO),
    meta: {
      page,
      pageSize,
      total,
      totalPages: Math.ceil(total / pageSize),
    },
  };
}

export async function updateCourse(clubId: string, courseId: string, input: UpdateCourseInput): Promise<CourseUpdateResult> {
  const parsed = updateCourseSchema.parse(input);
  validateSchedule(parsed.schedule);
  await assertInstructorIsClubMember(clubId, parsed.instructorId);

  const updatePayload: Record<string, unknown> = {};
  if (parsed.name !== undefined) updatePayload.name = parsed.name;
  if (parsed.description !== undefined) updatePayload.description = parsed.description;
  if (parsed.capacity !== undefined) updatePayload.capacity = parsed.capacity;
  if (parsed.fee !== undefined) updatePayload.fee = parsed.fee;
  if (parsed.schedule !== undefined) updatePayload.schedule = parsed.schedule;
  if (parsed.instructorId !== undefined) updatePayload.instructor_id = parsed.instructorId;
  if (parsed.customQuestions !== undefined) updatePayload.custom_questions = parsed.customQuestions;
  if (parsed.isActive !== undefined) updatePayload.is_active = parsed.isActive;

  const warnings = await getRegistrationWarnings(courseId);

  if (Object.keys(updatePayload).length === 0) {
    const course = await getCourse(clubId, courseId);
    if (!course) {
      throw new CourseServiceError("Course not found", "NOT_FOUND", 404);
    }
    return { course, warnings };
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("courses")
    .update(updatePayload)
    .eq("club_id", clubId)
    .eq("id", courseId)
    .select(COURSE_COLUMNS)
    .single();

  if (isMissingRowError(error)) {
    throw new CourseServiceError("Course not found", "NOT_FOUND", 404);
  }

  assertNoDatabaseError(error, "Unable to update course");
  return { course: toCourseDTO(data as CourseRow), warnings };
}

export async function deleteCourse(clubId: string, courseId: string): Promise<CourseDeleteResult> {
  const warnings = await getRegistrationWarnings(courseId);
  const supabase = await createClient();
  const { error } = await supabase.from("courses").delete().eq("club_id", clubId).eq("id", courseId);

  assertNoDatabaseError(error, "Unable to delete course");
  return { warnings };
}
