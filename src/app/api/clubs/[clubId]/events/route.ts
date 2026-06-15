import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { assertUserCanAccessClub, ClubServiceError } from "@/features/clubs/service";
import { createEvent, EventServiceError, getCalendarEvents, listEvents } from "@/features/events/events";
import { auth } from "@/lib/auth/config";
import type { ApiError, ApiResponse, EventDTO, EventVisibility, PaginatedResponse } from "@/lib/types";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ clubId: string }> };

function jsonError(code: string, message: string, status: number, details?: ApiError["error"]["details"]) {
  return NextResponse.json<ApiError>({ error: { code, message, details } }, { status });
}

function handleError(error: unknown) {
  if (error instanceof ZodError) {
    return jsonError("VALIDATION_ERROR", "Invalid event payload", 400, { issues: JSON.stringify(error.issues) });
  }
  if (error instanceof EventServiceError || error instanceof ClubServiceError) {
    return jsonError(error.code, error.message, error.statusCode);
  }
  console.error("Event API error", error);
  return jsonError("INTERNAL_SERVER_ERROR", "Unexpected server error", 500);
}

async function getUserId(): Promise<string | undefined> {
  return (await auth())?.user?.id;
}

async function requireUserId(): Promise<string> {
  const userId = await getUserId();
  if (!userId) throw new EventServiceError("Authentication required", "UNAUTHORIZED", 401);
  return userId;
}

function parsePositiveInteger(value: string | null, fallback: number): number {
  if (value === null) return fallback;
  const parsed = Number(value);
  if (!Number.isInteger(parsed) || parsed < 1) {
    throw new EventServiceError("Pagination values must be positive integers", "VALIDATION_ERROR", 400);
  }
  return parsed;
}

function parseVisibility(value: string | null): EventVisibility | undefined {
  if (value === null) return undefined;
  if (value === "public" || value === "club-only" || value === "team-only") return value;
  throw new EventServiceError("visibility must be public, club-only, or team-only", "VALIDATION_ERROR", 400);
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const userId = await getUserId();
    const { clubId } = await context.params;
    const url = new URL(request.url);
    const start = url.searchParams.get("start") ?? undefined;
    const end = url.searchParams.get("end") ?? undefined;

    if (userId) await assertUserCanAccessClub(clubId, userId);

    if (url.searchParams.get("calendar") === "true") {
      if (!start || !end) throw new EventServiceError("Calendar requests require start and end", "VALIDATION_ERROR", 400);
      const data = await getCalendarEvents(clubId, start, end, userId);
      return NextResponse.json<ApiResponse<EventDTO[]>>({ data });
    }

    const result = await listEvents(clubId, {
      page: parsePositiveInteger(url.searchParams.get("page"), 1),
      pageSize: parsePositiveInteger(url.searchParams.get("pageSize"), 20),
      courseId: url.searchParams.get("courseId") ?? undefined,
      start,
      end,
      visibility: parseVisibility(url.searchParams.get("visibility")),
      viewerUserId: userId,
    });
    return NextResponse.json<PaginatedResponse<EventDTO>>({ data: result.data, meta: result.meta });
  } catch (error) {
    return handleError(error);
  }
}

export async function POST(request: Request, context: RouteContext) {
  try {
    const userId = await requireUserId();
    const { clubId } = await context.params;
    await assertUserCanAccessClub(clubId, userId);
    const events = await createEvent(clubId, await request.json());
    return NextResponse.json<ApiResponse<EventDTO[]>>({ data: events }, { status: 201 });
  } catch (error) {
    return handleError(error);
  }
}
