import { NextResponse } from "next/server";
import { ZodError } from "zod";

import { assertUserCanAccessClub, ClubServiceError } from "@/features/clubs/service";
import { deleteEvent, EventServiceError, getEvent, updateEvent } from "@/features/events/events";
import { auth } from "@/lib/auth/config";
import type { ApiError, ApiResponse, EventDTO } from "@/lib/types";

export const dynamic = "force-dynamic";

type RouteContext = { params: Promise<{ clubId: string; eventId: string }> };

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

async function requireScopedParams(context: RouteContext) {
  const userId = await getUserId();
  if (!userId) throw new EventServiceError("Authentication required", "UNAUTHORIZED", 401);
  const params = await context.params;
  await assertUserCanAccessClub(params.clubId, userId);
  return params;
}

function parseScope(request: Request): "single" | "series" {
  const value = new URL(request.url).searchParams.get("scope");
  if (value === null || value === "single") return "single";
  if (value === "series") return "series";
  throw new EventServiceError("scope must be single or series", "VALIDATION_ERROR", 400);
}

export async function GET(_request: Request, context: RouteContext) {
  try {
    const userId = await getUserId();
    const { clubId, eventId } = await context.params;
    if (userId) await assertUserCanAccessClub(clubId, userId);
    const event = await getEvent(clubId, eventId, userId);
    if (!event) return jsonError("NOT_FOUND", "Event not found", 404);
    return NextResponse.json<ApiResponse<EventDTO>>({ data: event });
  } catch (error) {
    return handleError(error);
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  try {
    const { clubId, eventId } = await requireScopedParams(context);
    const events = await updateEvent(clubId, eventId, await request.json(), { scope: parseScope(request) });
    return NextResponse.json<ApiResponse<EventDTO[]>>({ data: events });
  } catch (error) {
    return handleError(error);
  }
}

export async function PUT(request: Request, context: RouteContext) {
  return PATCH(request, context);
}

export async function DELETE(request: Request, context: RouteContext) {
  try {
    const { clubId, eventId } = await requireScopedParams(context);
    await deleteEvent(clubId, eventId, { scope: parseScope(request) });
    return new Response(null, { status: 204 });
  } catch (error) {
    return handleError(error);
  }
}
